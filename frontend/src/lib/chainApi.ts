import {
  BaseError, bytesToHex, ContractFunctionRevertedError, isAddress,
  parseEventLogs, UserRejectedRequestError, type Abi, type Address, type Hash,
} from 'viem'
import { getAccount, getWalletClient } from 'wagmi/actions'
import type { CallBackup, PublicCall, SealInput, SealReceipt, Tipster, TipsterFilter, WalletCall } from '../types'
import sabitAbi from './abi/Sabit.json'
import { callRuleMessages, isValidStock, isValidTipsterName, MAX_DEADLINE_AHEAD_MS, normalizeStock } from './callRules'
import { chainClient, chainId, getSabitAddress, isLocalChain, wagmiConfig } from './chain'
import { commitHash, directionId } from './commitment'
import { computeTrust } from './trust'

const abi: Abi = sabitAbi as Abi
const blockTag = isLocalChain ? 'pending' : 'latest'
const errorMessages: Record<string, string> = {
  ...callRuleMessages,
  SlotTaken: 'You already have a call on this stock for that day',
  TooEarly: 'Reveal opens after the deadline',
  WindowClosed: 'Reveal window closed — this call counts as a loss',
  HashMismatch: "Secret doesn't match this call",
  NotRegistered: 'Register a tipster name first',
  NotTipster: 'Connect the wallet that sealed this call.',
  AlreadyRevealed: 'This call is already revealed.',
  BadInput: 'Check the call details. The deadline must be at least 60 seconds away when the seal is recorded.',
}

interface ChainCall {
  tipster: Address
  stock: string
  commitHash: Hash
  sealedAt: bigint
  deadline: bigint
  revealDeadline: bigint
  revealed: boolean
  direction: number
  targetBps: number
}

type SavedSecret = Omit<CallBackup, 'callId'> & { callId?: string }

function contract() {
  return { address: getSabitAddress(), abi }
}

function read<T>(functionName: string, args: readonly unknown[] = []): Promise<T> {
  return chainClient.readContract({ ...contract(), functionName, args, blockTag }) as Promise<T>
}

function assertConnected(tipster: string): Address {
  const { address, chainId: walletChainId } = getAccount(wagmiConfig)
  if (!address || address.toLowerCase() !== tipster.toLowerCase()) {
    throw new Error('Connect the wallet for this call and try again.')
  }
  if (walletChainId !== chainId) throw new Error('Switch your wallet to Avalanche Fuji to send transactions.')
  return address
}

async function write(functionName: string, args: readonly unknown[], tipster: string, beforeSend?: () => void) {
  const account = assertConnected(tipster)
  const target = contract()
  try {
    const { request } = await chainClient.simulateContract({ ...target, functionName, args, account, blockTag })
    assertConnected(tipster)
    const wallet = await getWalletClient(wagmiConfig, { account, chainId })
    beforeSend?.()
    const hash = await wallet.writeContract(request)
    let replaced = false
    const receipt = await chainClient.waitForTransactionReceipt({
      hash,
      onReplaced: ({ reason }) => { replaced = reason !== 'repriced' },
    })
    if (replaced) throw new Error('Transaction was replaced in your wallet. Check your calls before trying again.')
    if (receipt.status === 'reverted') throw new Error('Transaction reverted. Refresh your calls and try again.')
    return receipt
  } catch (error) {
    if (!(error instanceof BaseError)) throw error
    const reverted = error.walk((cause) => cause instanceof ContractFunctionRevertedError)
    const errorName = reverted instanceof ContractFunctionRevertedError ? reverted.data?.errorName : undefined
    if (errorName && Object.hasOwn(errorMessages, errorName)) throw new Error(errorMessages[errorName])
    if (error.walk((cause) => cause instanceof UserRejectedRequestError) instanceof UserRejectedRequestError) {
      throw new Error('Transaction rejected in your wallet.')
    }
    throw new Error(isLocalChain
      ? 'Could not confirm the transaction. Check the Hardhat node and refresh your calls before retrying.'
      : 'Could not confirm the transaction. Check your wallet and refresh your calls before retrying.')
  }
}

function iso(seconds: bigint) {
  return new Date(Number(seconds) * 1000).toISOString()
}

async function loadCall(id: bigint) {
  const raw = await read<ChainCall>('getCall', [id])
  const call = {
    id: id.toString(),
    tipsterAddress: raw.tipster,
    stock: raw.stock,
    deadline: iso(raw.deadline),
    commitHash: raw.commitHash,
    createdAt: iso(raw.sealedAt),
  }
  if (raw.revealed) {
    const direction = raw.direction === 0 ? 'UP' : 'DOWN'
    return { raw, call: { ...call, status: 'REVEALED_PENDING_SCORE', direction, targetPct: raw.targetBps / 100 } satisfies PublicCall }
  }
  const expired = await read<boolean>('isExpired', [id])
  return { raw, call: { ...call, status: expired ? 'EXPIRED' : 'SEALED' } satisfies PublicCall }
}

export async function getCall(id: string) {
  if (!/^(0|[1-9]\d{0,77})$/.test(id)) return null
  const callId = BigInt(id)
  if (callId >= await read<bigint>('callCount')) return null
  const { call, raw } = await loadCall(callId)
  const profile = await getRegistration(call.tipsterAddress)
  return { call, tipsterName: profile?.name, revealBy: iso(raw.revealDeadline) }
}

async function callsForTipster(address: string) {
  if (!isAddress(address)) return []
  const ids = await read<readonly bigint[]>('getCallsByTipster', [address])
  return Promise.all([...ids].reverse().map(loadCall))
}

export async function getRegistration(address: string) {
  if (!isAddress(address)) return null
  const [name, isAI, registered] = await read<readonly [string, boolean, boolean]>('tipsters', [address])
  return registered ? { address, name, isAI } : null
}

async function withStats(address: string, history: PublicCall[], now: number): Promise<Tipster | null> {
  const profile = await getRegistration(address)
  if (!profile) return null
  const revealed = history.filter((call) => call.status === 'REVEALED_PENDING_SCORE').length
  const expired = history.filter((call) => call.status === 'EXPIRED').length
  return {
    ...profile, totalCalls: history.length, wins: 0, losses: expired, streak: 0, accuracy: 0,
    chainStats: { revealed, expired }, trust: computeTrust(history, now),
  }
}

export async function getLeaderboard(filter: TipsterFilter) {
  const total = await read<bigint>('callCount')
  const records = await Promise.all(Array.from({ length: Number(total) }, (_, i) => loadCall(BigInt(i))))
  const histories = new Map<string, PublicCall[]>()
  for (const { call } of records) {
    const history = histories.get(call.tipsterAddress)
    if (history) history.push(call)
    else histories.set(call.tipsterAddress, [call])
  }
  const now = Date.now()
  const tipsters = await Promise.all([...histories].map(([address, calls]) => withStats(address, calls, now)))
  return tipsters
    .filter((tipster): tipster is Tipster => tipster !== null && (filter === 'all' || tipster.isAI === (filter === 'ai')))
    .sort((a, b) => b.totalCalls - a.totalCalls || (b.chainStats?.revealed ?? 0) - (a.chainStats?.revealed ?? 0))
}

export async function getTipster(address: string) {
  return withStats(address, await getCallsByTipster(address), Date.now())
}

export async function getCallsByTipster(address: string) {
  return (await callsForTipster(address)).map(({ call }) => call)
}

export function isNameAvailable(name: string) {
  return read<boolean>('isNameAvailable', [name])
}

export async function registerTipster(address: string, name: string, isAI: boolean) {
  if (!isValidTipsterName(name)) throw new Error(callRuleMessages.BadName)
  return (await write('register', [name, isAI], address)).transactionHash
}

function secretKey(address: string, hash: string) {
  return `sabit:secrets:v1:${chainId}:${address.toLowerCase()}:${getSabitAddress().toLowerCase()}:${hash.toLowerCase()}`
}

const sessionSecrets = new Map<string, SavedSecret>()

function saveBackup(backup: SavedSecret, hash: string) {
  const key = secretKey(backup.tipsterAddress, hash)
  sessionSecrets.set(key, backup)
  try {
    localStorage.setItem(key, JSON.stringify(backup))
    return true
  } catch {
    return false
  }
}

function backupMatches(backup: CallBackup, callId: string, call: ChainCall) {
  return backup.callId === callId && backup.stock === call.stock &&
    commitHash(backup.stock, directionId(backup.direction), backup.targetBps, backup.salt, call.tipster) === call.commitHash
}

function parseBackup(text: string, pendingCallId?: string): CallBackup {
  const data = JSON.parse(text) as Partial<CallBackup> | null
  const callId = data?.callId ?? pendingCallId
  if (!data || data.version !== 1 || typeof data.chainId !== 'number' ||
    typeof data.contractAddress !== 'string' || !isAddress(data.contractAddress) ||
    typeof data.tipsterAddress !== 'string' || !isAddress(data.tipsterAddress) ||
    typeof callId !== 'string' || !/^(0|[1-9]\d{0,77})$/.test(callId) || BigInt(callId) >= 2n ** 256n ||
    typeof data.stock !== 'string' || (data.direction !== 'UP' && data.direction !== 'DOWN') ||
    typeof data.targetBps !== 'number' || !Number.isInteger(data.targetBps) || data.targetBps < 0 || data.targetBps > 65535 ||
    typeof data.salt !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(data.salt)) {
    throw new Error('Invalid Sabit backup.')
  }
  return { ...data, callId } as CallBackup
}

function loadBackup(id: string, call: ChainCall) {
  const key = secretKey(call.tipster, call.commitHash)
  const session = sessionSecrets.get(key)
  let backup = session ? { ...session, callId: session.callId ?? id } : undefined
  try {
    const saved = localStorage.getItem(key)
    if (saved) backup = parseBackup(saved, id)
  } catch {
    // The in-memory copy still works when browser storage is unavailable.
  }
  if (backup && backupMatches(backup, id, call)) return backup
}

export async function importBackup(address: string, text: string) {
  let backup: CallBackup
  try {
    backup = parseBackup(text)
  } catch {
    throw new Error('Choose a valid Sabit backup JSON file.')
  }
  if (backup.chainId !== chainId || backup.contractAddress.toLowerCase() !== getSabitAddress().toLowerCase() ||
    backup.tipsterAddress.toLowerCase() !== address.toLowerCase()) {
    throw new Error('This backup belongs to a different wallet or Sabit deployment.')
  }
  if (BigInt(backup.callId) >= await read<bigint>('callCount')) throw new Error('This call is missing from the current Sabit deployment.')
  const call = await read<ChainCall>('getCall', [BigInt(backup.callId)])
  if (call.tipster.toLowerCase() !== address.toLowerCase() || !backupMatches(backup, backup.callId, call)) {
    throw new Error(errorMessages.HashMismatch)
  }
  return saveBackup(backup, call.commitHash)
}

export async function sealCall(input: SealInput): Promise<SealReceipt> {
  const account = assertConnected(input.tipsterAddress)
  const stock = normalizeStock(input.stock)
  if (!isValidStock(stock)) throw new Error(callRuleMessages.BadStock)
  const bps = input.targetPct * 100
  const targetBps = Math.round(bps)
  if (!Number.isFinite(bps) || Math.abs(targetBps - bps) > 1e-8 || targetBps < 1 || targetBps > 65535) {
    throw new Error('Enter a target between 0.01% and 655.35% using at most two decimal places.')
  }
  const cutoff = Date.parse(input.deadline)
  const ahead = cutoff - Date.now()
  if (!Number.isFinite(ahead) || ahead < 60_000) {
    throw new Error('Choose a deadline at least 60 seconds away.')
  }
  if (ahead > MAX_DEADLINE_AHEAD_MS) throw new Error(callRuleMessages.BadDeadline)
  const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(32)))
  const hash = commitHash(stock, directionId(input.direction), targetBps, salt, account)
  if (import.meta.env.DEV && isLocalChain) {
    // Before reveal, the preimage stays off public RPC endpoints.
    const expected = await read<Hash>('computeCommitHash', [stock, directionId(input.direction), targetBps, salt, account])
    if (expected !== hash) throw new Error('Commit hash differs from the Sabit contract. The call was not sealed.')
  }

  const contractAddress = getSabitAddress()
  const secret = { version: 1, chainId, contractAddress, tipsterAddress: account, stock, direction: input.direction, targetBps, salt } as const
  const receipt = await write('sealCall', [stock, hash, BigInt(Math.floor(cutoff / 1000))], account, () => {
    // The hash identifies the secret if the tab closes before the receipt assigns a call ID.
    saveBackup(secret, hash)
  })
  const [event] = parseEventLogs({
    abi, eventName: 'CallSealed', logs: receipt.logs.filter((log) => log.address.toLowerCase() === contractAddress.toLowerCase()),
  })
  const args = event?.args as { callId: bigint; deadline: bigint; revealDeadline: bigint } | undefined
  if (!args) throw new Error('The transaction confirmed without a CallSealed event from Sabit.')
  const backup: CallBackup = { ...secret, callId: args.callId.toString() }
  const savedOnDevice = saveBackup(backup, hash)
  return {
    callId: backup.callId, commitHash: hash, txHash: receipt.transactionHash, secret: salt,
    deadline: iso(args.deadline), revealBy: iso(args.revealDeadline), backup, savedOnDevice,
  }
}

export async function getMyCalls(address: string): Promise<WalletCall[]> {
  return (await callsForTipster(address)).map(({ call, raw }) => ({
    call,
    revealBy: iso(raw.revealDeadline),
    requiresSecret: false,
    hasSavedSecret: call.status === 'SEALED' && Boolean(loadBackup(call.id, raw)),
  }))
}

export async function revealCall(id: string, tipster: string): Promise<PublicCall> {
  const account = assertConnected(tipster)
  const { raw, call } = await loadCall(BigInt(id))
  if (raw.tipster.toLowerCase() !== account.toLowerCase()) throw new Error(errorMessages.NotTipster)
  if (call.status === 'EXPIRED') throw new Error(errorMessages.WindowClosed)
  if (call.status !== 'SEALED') return call
  const backup = loadBackup(id, raw)
  if (!backup) throw new Error('Secret not on this device — import your backup to reveal')
  const receipt = await write('revealCall', [BigInt(id), directionId(backup.direction), backup.targetBps, backup.salt], account)
  return {
    ...call, status: 'REVEALED_PENDING_SCORE', direction: backup.direction,
    targetPct: backup.targetBps / 100, txHash: receipt.transactionHash,
  }
}
