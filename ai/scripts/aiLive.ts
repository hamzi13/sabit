import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BaseError,
  ContractFunctionRevertedError,
  bytesToHex,
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  isAddress,
  parseEventLogs,
  type Address,
  type Hash,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import {
  formatPktDate,
  nextTradingDay,
  pktCloseIso,
  resolveTodayDeadlineDate,
  toPktParts,
} from '../src/core/calendar.js';
import { parsePriceCsv } from '../src/core/csv.js';
import { createSabitAiModel, type ModelCall } from '../src/core/model.js';
import type { Direction } from '../src/core/parseRules.js';
import { computeCommitHash, directionId, targetPctToBps } from '../src/server/commitment.js';
import { SABIT_ABI } from '../src/server/sabitAbi.js';

const AI_TIPSTER_NAME = 'Sabit AI';

interface CliOptions {
  command: 'plan' | 'seal' | 'reveal';
  csvPath: string;
  deadlineMinutes?: number;
  secretsFile?: string;
}

interface PlannedCall extends ModelCall {
  asOfDate: string;
  deadlineIso: string;
  deadlineUnix: bigint;
  deadlinePktDate: string;
}

interface SavedCallSecret {
  version: 1;
  chainId: number;
  contractAddress: Address;
  tipsterAddress: Address;
  callId: string;
  stock: string;
  direction: Direction;
  targetPct: number;
  targetBps: number;
  salt: Hash;
  commitHash: Hash;
  deadline: string;
  deadlineUnix: number;
  revealDeadline: string;
  revealDeadlineUnix: number;
  reason: string;
  txHash: Hash;
  sealedAt: string;
  revealed?: boolean;
  revealTxHash?: Hash;
}

interface SecretsFilePayload {
  version: 1;
  updatedAt: string;
  calls: SavedCallSecret[];
}

interface ChainCall {
  tipster: Address;
  stock: string;
  commitHash: Hash;
  sealedAt: bigint;
  deadline: bigint;
  revealDeadline: bigint;
  revealed: boolean;
  direction: number;
  targetBps: number;
}

interface EnvConfig {
  rpcUrl: string;
  sabitAddress: Address;
  chainId: number;
  privateKey: Hash;
}

function parseCliArgs(argv: string[]): CliOptions {
  const cmd = argv[0];
  if (cmd !== 'plan' && cmd !== 'seal' && cmd !== 'reveal') {
    throw new Error(
      'Usage: tsx scripts/aiLive.ts <plan|seal|reveal> [--csv data/psx.csv] [--deadline-minutes N] [--secrets-file path]',
    );
  }

  let csvPath = 'data/psx.csv';
  let deadlineMinutes: number | undefined;
  let secretsFile: string | undefined;

  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--csv' && argv[i + 1]) {
      csvPath = argv[++i]!;
    } else if (arg === '--deadline-minutes' && argv[i + 1]) {
      const parsed = Number(argv[++i]!);
      if (!Number.isFinite(parsed) || parsed < 1) {
        throw new Error('--deadline-minutes must be a number >= 1 (contract min is 60 seconds).');
      }
      deadlineMinutes = parsed;
    } else if (arg === '--secrets-file' && argv[i + 1]) {
      secretsFile = argv[++i]!;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  return { command: cmd, csvPath, deadlineMinutes, secretsFile };
}

function loadEnvConfig(): EnvConfig {
  const rpcUrl = process.env.SABIT_RPC_URL?.trim();
  const addressRaw = process.env.SABIT_ADDRESS?.trim();
  const chainIdRaw = process.env.SABIT_CHAIN_ID?.trim();
  const keyRaw = process.env.AI_PRIVATE_KEY?.trim();

  const missing: string[] = [];
  if (!rpcUrl) missing.push('SABIT_RPC_URL');
  if (!addressRaw) missing.push('SABIT_ADDRESS');
  if (!chainIdRaw) missing.push('SABIT_CHAIN_ID');
  if (!keyRaw) missing.push('AI_PRIVATE_KEY');

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. Set them in the process environment (never in tracked files).`,
    );
  }

  if (!isAddress(addressRaw!)) {
    throw new Error(`SABIT_ADDRESS is not a valid EVM address: "${addressRaw}".`);
  }

  const chainId = Number(chainIdRaw);
  if (!Number.isInteger(chainId) || chainId <= 0) {
    throw new Error(`SABIT_CHAIN_ID must be a positive integer (got "${chainIdRaw}").`);
  }

  const normalizedKey = (keyRaw!.startsWith('0x') ? keyRaw! : `0x${keyRaw!}`) as Hash;
  if (!/^0x[0-9a-fA-F]{64}$/.test(normalizedKey)) {
    // Never include the key value in error messages!
    throw new Error('AI_PRIVATE_KEY must be a 32-byte hex private key (64 hex chars, optional 0x prefix).');
  }

  return {
    rpcUrl: rpcUrl!,
    sabitAddress: addressRaw as Address,
    chainId,
    privateKey: normalizedKey,
  };
}

function formatPktIso(date: Date): string {
  const p = toPktParts(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.dateStr}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}+05:00`;
}

function computeDeadline(
  asOfDate: string,
  now: Date,
  deadlineMinutes?: number,
): { deadlineIso: string; deadlineUnix: bigint; deadlinePktDate: string } {
  if (deadlineMinutes !== undefined) {
    const dt = new Date(now.getTime() + Math.round(deadlineMinutes * 60 * 1000));
    const unix = BigInt(Math.floor(dt.getTime() / 1000));
    return {
      deadlineIso: formatPktIso(dt),
      deadlineUnix: unix,
      deadlinePktDate: formatPktDate(dt),
    };
  }

  // Next PSX trading day close (15:30 PKT) after the latest data date.
  // If that timestamp is already in the past (e.g. stale CSV), roll forward from `now`.
  let targetDate = nextTradingDay(asOfDate);
  let iso = pktCloseIso(targetDate);
  if (Date.parse(iso) < now.getTime() + 60_000) {
    targetDate = resolveTodayDeadlineDate(now);
    iso = pktCloseIso(targetDate);
  }
  const unix = BigInt(Math.floor(Date.parse(iso) / 1000));
  return {
    deadlineIso: iso,
    deadlineUnix: unix,
    deadlinePktDate: targetDate,
  };
}

function buildPlan(csvPath: string, deadlineMinutes?: number, now = new Date()): {
  asOfDate: string;
  symbols: string[];
  calls: PlannedCall[];
  skipped: string[];
  deadlinePktDate: string;
  deadlineIso: string;
} {
  const fullCsvPath = resolve(process.cwd(), csvPath);
  if (!existsSync(fullCsvPath)) {
    throw new Error(`Price CSV not found at ${fullCsvPath}. Run "npm run fetch:psx" first.`);
  }
  const rows = parsePriceCsv(readFileSync(fullCsvPath, 'utf8'));
  if (rows.length === 0) {
    throw new Error(`Price CSV at ${fullCsvPath} contains no rows.`);
  }

  const symbols = Array.from(new Set(rows.map((r) => r.symbol))).sort();
  const dates = Array.from(new Set(rows.map((r) => r.date))).sort();
  const asOfDate = dates[dates.length - 1]!;
  const deadline = computeDeadline(asOfDate, now, deadlineMinutes);

  const model = createSabitAiModel();
  const calls: PlannedCall[] = [];
  const skipped: string[] = [];

  for (const sym of symbols) {
    const prediction = model.predict(sym, asOfDate, rows);
    if (!prediction) {
      skipped.push(sym);
      continue;
    }
    calls.push({
      ...prediction,
      asOfDate,
      deadlineIso: deadline.deadlineIso,
      deadlineUnix: deadline.deadlineUnix,
      deadlinePktDate: deadline.deadlinePktDate,
    });
  }

  return {
    asOfDate,
    symbols,
    calls,
    skipped,
    deadlinePktDate: deadline.deadlinePktDate,
    deadlineIso: deadline.deadlineIso,
  };
}

function printPlan(plan: ReturnType<typeof buildPlan>, deadlineMinutes?: number): void {
  console.log('');
  console.log(`Sabit AI Live Call Plan (as of ${plan.asOfDate})`);
  if (deadlineMinutes !== undefined) {
    console.log(`DEV OVERRIDE: --deadline-minutes ${deadlineMinutes} -> deadline ${plan.deadlineIso}`);
  } else {
    console.log(`Next PSX trading day deadline: ${plan.deadlineIso}`);
  }
  console.log(`Scanned ${plan.symbols.length} tickers: ${plan.calls.length} call(s) planned, ${plan.skipped.length} weak/skipped.`);
  console.log('');

  if (plan.calls.length === 0) {
    console.log('No strong signals on the latest trading day — nothing to seal.');
  } else {
    const header = `${'Stock'.padEnd(8)} ${'Dir'.padEnd(5)} ${'Target'.padStart(7)}  ${'Deadline (PKT)'.padEnd(26)} Reason`;
    console.log(header);
    console.log('-'.repeat(Math.max(header.length, 84)));
    for (const c of plan.calls) {
      console.log(
        `${c.stock.padEnd(8)} ${c.direction.padEnd(5)} ${(c.targetPct.toFixed(1) + '%').padStart(7)}  ${c.deadlineIso.padEnd(26)} ${c.reason}`,
      );
    }
  }

  if (plan.skipped.length > 0) {
    console.log('');
    console.log(`Skipped (weak/conflicting signal): ${plan.skipped.join(', ')}`);
  }
  console.log('');
}

function extractRevertErrorName(error: unknown): string | null {
  if (!(error instanceof BaseError)) return null;
  const reverted = error.walk((cause) => cause instanceof ContractFunctionRevertedError);
  if (reverted instanceof ContractFunctionRevertedError) {
    return reverted.data?.errorName ?? reverted.reason ?? null;
  }
  return null;
}

function createClients(config: EnvConfig) {
  const account = privateKeyToAccount(config.privateKey);
  const chain = defineChain({
    id: config.chainId,
    name: `Sabit Chain ${config.chainId}`,
    nativeCurrency: { name: 'AVAX', symbol: 'AVAX', decimals: 18 },
    rpcUrls: { default: { http: [config.rpcUrl] } },
  });

  const transport = http(config.rpcUrl);
  const publicClient = createPublicClient({ chain, transport });
  const walletClient = createWalletClient({ account, chain, transport });
  return { account, publicClient, walletClient };
}

async function verifyChainAndContract(
  publicClient: ReturnType<typeof createPublicClient>,
  expectedChainId: number,
  contractAddress: Address,
): Promise<void> {
  const actualChainId = await publicClient.getChainId();
  if (actualChainId !== expectedChainId) {
    throw new Error(
      `Chain ID mismatch: RPC returned ${actualChainId}, expected SABIT_CHAIN_ID=${expectedChainId}.`,
    );
  }
  const bytecode = await publicClient.getBytecode({ address: contractAddress });
  if (!bytecode || bytecode === '0x') {
    throw new Error(`No contract bytecode found at SABIT_ADDRESS=${contractAddress} on chain ${actualChainId}.`);
  }
}

function getSecretsFilePath(deadlinePktDate: string, overridePath?: string): string {
  if (overridePath) return resolve(process.cwd(), overridePath);
  const dir = resolve(process.cwd(), 'secrets');
  mkdirSync(dir, { recursive: true });
  return resolve(dir, `ai-calls-${deadlinePktDate}.json`);
}

function loadSecretsPayload(filePath: string): SecretsFilePayload {
  if (!existsSync(filePath)) {
    return { version: 1, updatedAt: new Date().toISOString(), calls: [] };
  }
  const raw = JSON.parse(readFileSync(filePath, 'utf8')) as Partial<SecretsFilePayload>;
  return {
    version: 1,
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
    calls: Array.isArray(raw.calls) ? (raw.calls as SavedCallSecret[]) : [],
  };
}

function upsertSecret(filePath: string, entry: SavedCallSecret): void {
  const dir = resolve(filePath, '..');
  mkdirSync(dir, { recursive: true });
  const payload = loadSecretsPayload(filePath);
  const idx = payload.calls.findIndex(
    (c) =>
      c.callId === entry.callId &&
      c.contractAddress.toLowerCase() === entry.contractAddress.toLowerCase() &&
      c.chainId === entry.chainId,
  );
  if (idx >= 0) {
    payload.calls[idx] = entry;
  } else {
    payload.calls.push(entry);
  }
  payload.updatedAt = new Date().toISOString();
  writeFileSync(filePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
}

async function runSeal(options: CliOptions): Promise<void> {
  const config = loadEnvConfig();
  const { account, publicClient, walletClient } = createClients(config);

  console.log(`AI tipster wallet: ${account.address}`);
  console.log(`Contract: ${config.sabitAddress} (chain ${config.chainId})`);

  await verifyChainAndContract(publicClient, config.chainId, config.sabitAddress);

  // Use on-chain block timestamp as reference when --deadline-minutes is set
  // so local Hardhat time advancement stays consistent with block.timestamp.
  const latestBlock = await publicClient.getBlock();
  const refNow =
    options.deadlineMinutes !== undefined
      ? new Date(Number(latestBlock.timestamp) * 1000)
      : new Date();

  const plan = buildPlan(options.csvPath, options.deadlineMinutes, refNow);
  printPlan(plan, options.deadlineMinutes);

  if (plan.calls.length === 0) {
    return;
  }

  // Ensure wallet is registered as "Sabit AI" with isAI = true
  const [existingName, existingIsAi, registered] = (await publicClient.readContract({
    address: config.sabitAddress,
    abi: SABIT_ABI,
    functionName: 'tipsters',
    args: [account.address],
  })) as readonly [string, boolean, boolean];

  if (!registered) {
    console.log(`Registering ${account.address} as "${AI_TIPSTER_NAME}" (isAI=true)...`);
    const { request } = await publicClient.simulateContract({
      address: config.sabitAddress,
      abi: SABIT_ABI,
      functionName: 'register',
      args: [AI_TIPSTER_NAME, true],
      account,
    });
    const txHash = await walletClient.writeContract(request);
    const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
    if (receipt.status !== 'success') {
      throw new Error(`Registration transaction reverted (tx: ${txHash}).`);
    }
    console.log(`  Registered "${AI_TIPSTER_NAME}" (tx: ${txHash})`);
  } else {
    console.log(`Already registered as "${existingName}" (isAI=${existingIsAi}).`);
  }

  const secretsPath = getSecretsFilePath(plan.deadlinePktDate, options.secretsFile);
  let sealedCount = 0;
  let skippedCount = 0;

  for (const call of plan.calls) {
    const salt = bytesToHex(randomBytes(32));
    const targetBps = targetPctToBps(call.targetPct);
    const hash = computeCommitHash(call.stock, call.direction, targetBps, salt, account.address);

    try {
      const { request } = await publicClient.simulateContract({
        address: config.sabitAddress,
        abi: SABIT_ABI,
        functionName: 'sealCall',
        args: [call.stock, hash, call.deadlineUnix],
        account,
      });

      const txHash = await walletClient.writeContract(request);
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
      if (receipt.status !== 'success') {
        throw new Error(`sealCall reverted on-chain for ${call.stock} (tx: ${txHash}).`);
      }

      const [sealedLog] = parseEventLogs({
        abi: SABIT_ABI,
        eventName: 'CallSealed',
        logs: receipt.logs.filter(
          (log) => log.address.toLowerCase() === config.sabitAddress.toLowerCase(),
        ),
      });

      if (!sealedLog) {
        throw new Error(`Missing CallSealed event in receipt for ${call.stock} (tx: ${txHash}).`);
      }

      const { callId, deadline, revealDeadline } = sealedLog.args as {
        callId: bigint;
        deadline: bigint;
        revealDeadline: bigint;
      };

      const secretEntry: SavedCallSecret = {
        version: 1,
        chainId: config.chainId,
        contractAddress: config.sabitAddress,
        tipsterAddress: account.address,
        callId: callId.toString(),
        stock: call.stock,
        direction: call.direction,
        targetPct: call.targetPct,
        targetBps,
        salt,
        commitHash: hash,
        deadline: formatPktIso(new Date(Number(deadline) * 1000)),
        deadlineUnix: Number(deadline),
        revealDeadline: formatPktIso(new Date(Number(revealDeadline) * 1000)),
        revealDeadlineUnix: Number(revealDeadline),
        reason: call.reason,
        txHash,
        sealedAt: new Date().toISOString(),
        revealed: false,
      };

      upsertSecret(secretsPath, secretEntry);
      sealedCount += 1;
      console.log(
        `  SEALED   #${callId.toString().padEnd(3)} ${call.stock.padEnd(7)} ${call.direction.padEnd(4)} ${call.targetPct.toFixed(1)}%  hash=${hash.slice(0, 12)}...  tx=${txHash}`,
      );
    } catch (err) {
      const errorName = extractRevertErrorName(err);
      if (errorName === 'SlotTaken') {
        skippedCount += 1;
        console.log(`  SKIPPED  ${call.stock.padEnd(7)} (slot already used for this deadline day)`);
        continue;
      }
      throw new Error(
        `Failed to seal ${call.stock}: ${errorName ?? (err instanceof Error ? err.message : String(err))}`,
      );
    }
  }

  console.log('');
  console.log(`Done: ${sealedCount} sealed, ${skippedCount} skipped.`);
  if (sealedCount > 0) {
    console.log(`Secrets saved to: ${secretsPath}`);
  }
}

function collectSecretsFiles(overridePath?: string): string[] {
  if (overridePath) {
    const full = resolve(process.cwd(), overridePath);
    if (!existsSync(full)) {
      throw new Error(`Secrets file not found: ${full}`);
    }
    return [full];
  }

  const dir = resolve(process.cwd(), 'secrets');
  if (!existsSync(dir)) {
    return [];
  }

  return readdirSync(dir)
    .filter((f) => /^ai-calls-.*\.json$/.test(f))
    .sort()
    .map((f) => resolve(dir, f));
}

async function runReveal(options: CliOptions): Promise<void> {
  const config = loadEnvConfig();
  const { account, publicClient, walletClient } = createClients(config);

  console.log(`AI tipster wallet: ${account.address}`);
  console.log(`Contract: ${config.sabitAddress} (chain ${config.chainId})`);

  await verifyChainAndContract(publicClient, config.chainId, config.sabitAddress);

  const files = collectSecretsFiles(options.secretsFile);
  if (files.length === 0) {
    console.log('No saved secret files found in ai/secrets/. Nothing to reveal.');
    return;
  }

  const latestBlock = await publicClient.getBlock();
  const chainNow = latestBlock.timestamp;
  console.log(`Chain time: ${formatPktIso(new Date(Number(chainNow) * 1000))}`);
  console.log('');

  let matchedCount = 0;
  let revealedNow = 0;
  let alreadyRevealed = 0;
  let tooEarly = 0;
  let expired = 0;
  let failed = 0;

  for (const filePath of files) {
    const payload = loadSecretsPayload(filePath);
    let fileModified = false;

    for (const secret of payload.calls) {
      if (
        secret.chainId !== config.chainId ||
        secret.contractAddress.toLowerCase() !== config.sabitAddress.toLowerCase() ||
        secret.tipsterAddress.toLowerCase() !== account.address.toLowerCase()
      ) {
        continue;
      }
      matchedCount += 1;

      const callId = BigInt(secret.callId);
      const onChain = (await publicClient.readContract({
        address: config.sabitAddress,
        abi: SABIT_ABI,
        functionName: 'getCall',
        args: [callId],
      })) as ChainCall;

      if (onChain.revealed) {
        alreadyRevealed += 1;
        if (!secret.revealed) {
          secret.revealed = true;
          fileModified = true;
        }
        console.log(`  ALREADY  #${secret.callId.padEnd(3)} ${secret.stock.padEnd(7)} already revealed on-chain.`);
        continue;
      }

      if (chainNow < onChain.deadline) {
        tooEarly += 1;
        const opensAt = formatPktIso(new Date(Number(onChain.deadline) * 1000));
        console.log(`  WAITING  #${secret.callId.padEnd(3)} ${secret.stock.padEnd(7)} reveal window opens at ${opensAt}`);
        continue;
      }

      if (chainNow > onChain.revealDeadline) {
        expired += 1;
        const closedAt = formatPktIso(new Date(Number(onChain.revealDeadline) * 1000));
        console.log(`  EXPIRED  #${secret.callId.padEnd(3)} ${secret.stock.padEnd(7)} reveal window closed at ${closedAt}`);
        continue;
      }

      try {
        const { request } = await publicClient.simulateContract({
          address: config.sabitAddress,
          abi: SABIT_ABI,
          functionName: 'revealCall',
          args: [callId, directionId(secret.direction), secret.targetBps, secret.salt],
          account,
        });

        const txHash = await walletClient.writeContract(request);
        const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
        if (receipt.status !== 'success') {
          throw new Error(`revealCall reverted on-chain (tx: ${txHash})`);
        }

        secret.revealed = true;
        secret.revealTxHash = txHash;
        fileModified = true;
        revealedNow += 1;
        console.log(
          `  REVEALED #${secret.callId.padEnd(3)} ${secret.stock.padEnd(7)} ${secret.direction.padEnd(4)} ${secret.targetPct.toFixed(1)}%  tx=${txHash}`,
        );
      } catch (err) {
        failed += 1;
        const errorName = extractRevertErrorName(err);
        console.error(
          `  FAILED   #${secret.callId.padEnd(3)} ${secret.stock.padEnd(7)} ${errorName ?? (err instanceof Error ? err.message : String(err))}`,
        );
      }
    }

    if (fileModified) {
      payload.updatedAt = new Date().toISOString();
      writeFileSync(filePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
    }
  }

  console.log('');
  if (matchedCount === 0) {
    console.log('No saved secrets matched this chain/contract/wallet.');
  } else {
    console.log(
      `Summary: ${revealedNow} revealed, ${alreadyRevealed} already revealed, ${tooEarly} waiting, ${expired} expired, ${failed} failed.`,
    );
  }
  if (failed > 0) {
    process.exitCode = 1;
  }
}

async function main(): Promise<void> {
  const options = parseCliArgs(process.argv.slice(2));
  if (options.command === 'plan') {
    const plan = buildPlan(options.csvPath, options.deadlineMinutes);
    printPlan(plan, options.deadlineMinutes);
    return;
  }
  if (options.command === 'seal') {
    await runSeal(options);
    return;
  }
  await runReveal(options);
}

main().catch((err) => {
  console.error('ERROR:', err instanceof Error ? err.message : err);
  process.exit(1);
});
