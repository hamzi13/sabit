import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parsePriceCsv } from '../core/csv.js';
import { DEFAULT_SIM_TICKERS, runSimulation } from '../core/simulate.js';

function parseCliArgs(argv: string[]): {
  csvPath: string;
  days: number;
  startDate?: string;
  seed: number;
  all: boolean;
  symbols?: string[];
} {
  let csvPath = 'data/sample_synthetic.csv';
  let days = 30;
  let startDate: string | undefined;
  let seed = 42;
  let all = false;
  let symbols: string[] | undefined;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--days' && argv[i + 1]) {
      days = Number.parseInt(argv[++i]!, 10);
    } else if (arg === '--start' && argv[i + 1]) {
      startDate = argv[++i]!;
    } else if (arg === '--seed' && argv[i + 1]) {
      seed = Number.parseInt(argv[++i]!, 10);
    } else if (arg === '--all') {
      all = true;
    } else if (arg === '--symbols' && argv[i + 1]) {
      symbols = argv[++i]!
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
    } else if (!arg.startsWith('-')) {
      csvPath = arg;
    }
  }

  return { csvPath, days, startDate, seed, all, symbols };
}

function main(): void {
  const {
    csvPath,
    days,
    startDate,
    seed,
    all,
    symbols: explicitSymbols,
  } = parseCliArgs(process.argv.slice(2));
  const fullPath = resolve(process.cwd(), csvPath);
  const content = readFileSync(fullPath, 'utf8');
  const rows = parsePriceCsv(content);

  if (rows.length === 0) {
    console.error(`No price rows found in ${csvPath}`);
    process.exit(1);
  }

  const allSymbolsInCsv = Array.from(new Set(rows.map((r) => r.symbol))).sort();
  const availableSet = new Set(allSymbolsInCsv);
  const hasAllDefaults = DEFAULT_SIM_TICKERS.every((t) => availableSet.has(t));

  const symbols = explicitSymbols
    ? explicitSymbols
    : all
      ? allSymbolsInCsv
      : hasAllDefaults
        ? [...DEFAULT_SIM_TICKERS]
        : allSymbolsInCsv;

  const selectedSet = new Set(symbols);
  const dates = Array.from(
    new Set(rows.filter((r) => selectedSet.has(r.symbol)).map((r) => r.date)),
  ).sort();

  // Default start date leaves a 20-day warm-up window for moving averages when available
  const defaultStartIdx = dates.length > 20 ? 20 : 0;
  const effectiveStart = startDate ?? dates[defaultStartIdx]!;

  const startedAt = performance.now();
  const output = runSimulation({
    prices: rows,
    symbols,
    startDate: effectiveStart,
    days,
    seed,
  });
  const elapsedMs = Math.round(performance.now() - startedAt);

  const isSynthetic = csvPath.toLowerCase().includes('synthetic');
  console.log('');
  console.log(`Sabit Simulation Replay (${isSynthetic ? 'SYNTHETIC TEST DATA' : csvPath})`);
  console.log(
    `Symbols (${output.symbols.length}): ${output.symbols.join(', ')} | Start: ${output.startDate} | Days: ${output.daysSimulated} | Time: ${elapsedMs}ms`,
  );
  console.log('');

  const header = `${'Tipster'.padEnd(16)} ${'Type'.padEnd(10)} ${'Calls'.padStart(6)} ${'Correct'.padStart(8)} ${'Wrong'.padStart(7)} ${'Pending'.padStart(8)} ${'Accuracy'.padStart(9)}`;
  console.log(header);
  console.log('-'.repeat(header.length));

  for (const entry of output.leaderboard) {
    const kind = entry.isAI ? 'AI' : 'Baseline';
    console.log(
      `${entry.tipsterName.padEnd(16)} ${kind.padEnd(10)} ${String(entry.calls).padStart(6)} ${String(entry.correct).padStart(8)} ${String(entry.wrong).padStart(7)} ${String(entry.pending).padStart(8)} ${(entry.accuracy.toFixed(1) + '%').padStart(9)}`,
    );
  }
  console.log('');
}

main();
