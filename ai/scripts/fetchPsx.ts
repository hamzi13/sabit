import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lastClosedTradingDayBefore, toPktParts } from '../src/core/calendar.js';
import { formatPriceCsv, parsePriceCsv, type PriceRow } from '../src/core/csv.js';
import { DEFAULT_SIM_TICKERS } from '../src/core/simulate.js';
import { PSX_TICKERS, isKnownTicker } from '../src/core/tickers.js';
import {
  runIncrementalPsxFetch,
  type DroppedTicker,
} from '../src/server/psxFetch.js';
import {
  parsePsxHistoricalHtml,
  type ValidationSummary,
} from '../src/server/psxValidate.js';

const TARGET_TRADING_DAYS = 120;
const MONTHS_TO_QUERY = 7;
const REQUEST_DELAY_MS = 1050; // Polite >= 1s spacing between requests to dps.psx.com.pk
const PSX_HISTORICAL_URL = 'https://dps.psx.com.pk/historical';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// Explicitly documented >10% close-to-close moves if verified against PSX corporate actions.
// Leave empty so any >10% move fails sanity checks and drops the ticker until verified.
const NOTED_LARGE_MOVES: ReadonlyMap<string, string> = new Map();

type FetchMode = 'default' | 'all' | 'update';

function parseCliArgs(argv: string[]): { mode: FetchMode } {
  let all = false;
  let update = false;

  for (const arg of argv) {
    if (arg === '--all') {
      all = true;
    } else if (arg === '--update') {
      update = true;
    } else {
      throw new Error(`Unknown CLI flag "${arg}". Supported flags: --all, --update`);
    }
  }

  if (all && update) {
    throw new Error('Cannot combine --all and --update. Use --all to fetch all tickers, or --update to refresh existing ones.');
  }

  return { mode: all ? 'all' : update ? 'update' : 'default' };
}

function formatPktTimestamp(date: Date): string {
  const p = toPktParts(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.dateStr} ${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)} PKT (UTC+05:00)`;
}

async function initPsxSession(): Promise<{ reqToken: string; latestDateStr: string }> {
  const res = await fetch(PSX_HISTORICAL_URL, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) {
    throw new Error(`Failed to load ${PSX_HISTORICAL_URL}: HTTP ${res.status}`);
  }
  const html = await res.text();
  const psMatch = html.match(/window\.__ps\s*=\s*(\{[^;]+\})/);
  if (!psMatch) {
    throw new Error('Could not locate window.__ps request config on dps.psx.com.pk/historical.');
  }
  const psConfig = JSON.parse(psMatch[1]!) as { _k?: string };
  if (!psConfig._k) {
    throw new Error('Missing _k request token in window.__ps on dps.psx.com.pk/historical.');
  }

  const latestMatch = html.match(/data-latest=["'](\d+)["']/);
  const latestDate = latestMatch ? new Date(Number(latestMatch[1])) : new Date();
  return { reqToken: psConfig._k, latestDateStr: toPktParts(latestDate).dateStr };
}

async function fetchSymbolMonth(
  symbol: string,
  year: number,
  month: number,
  reqToken: string,
): Promise<PriceRow[]> {
  const body = new URLSearchParams({
    month: String(month),
    year: String(year),
    symbol,
  }).toString();

  const res = await fetch(PSX_HISTORICAL_URL, {
    method: 'POST',
    headers: {
      'User-Agent': USER_AGENT,
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      'X-Req-Id': reqToken,
      Origin: 'https://dps.psx.com.pk',
      Referer: PSX_HISTORICAL_URL,
    },
    body,
  });

  if (!res.ok) {
    throw new Error(
      `PSX POST /historical failed for ${symbol} (${year}-${String(month).padStart(2, '0')}): HTTP ${res.status}`,
    );
  }

  const html = await res.text();
  return parsePsxHistoricalHtml(html, symbol);
}

function pickRandomRows(rows: readonly PriceRow[], count: number): PriceRow[] {
  const pool = [...rows];
  const picked: PriceRow[] = [];
  const usedSymbols = new Set<string>();

  // Prefer distinct symbols for human cross-checking
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    const candidate = pool.splice(idx, 1)[0]!;
    if (!usedSymbols.has(candidate.symbol) || pool.length < count - picked.length) {
      usedSymbols.add(candidate.symbol);
      picked.push(candidate);
    }
  }
  return picked.sort((a, b) => a.date.localeCompare(b.date) || a.symbol.localeCompare(b.symbol));
}

function allTargetsAlreadyUpToDate(
  targetTickers: readonly string[],
  existingRows: readonly PriceRow[],
  expectedLatestDate: string,
): boolean {
  if (existingRows.length === 0) return false;
  const lastBySymbol = new Map<string, string>();
  for (const row of existingRows) {
    const sym = row.symbol.trim().toUpperCase();
    const prev = lastBySymbol.get(sym);
    if (!prev || row.date > prev) {
      lastBySymbol.set(sym, row.date);
    }
  }

  for (const rawSym of targetTickers) {
    const sym = rawSym.trim().toUpperCase();
    const info = PSX_TICKERS.find((t) => t.ticker === sym);
    if (info?.delisted) continue;
    const last = lastBySymbol.get(sym);
    if (!last || last < expectedLatestDate) {
      return false;
    }
  }
  return true;
}

function buildSourceMarkdown(params: {
  fetchedAt: Date;
  mode: FetchMode;
  summary: ValidationSummary;
  distinctDayCount: number;
  dropped: readonly DroppedTicker[];
  crossChecks: readonly PriceRow[];
}): string {
  const { fetchedAt, mode, summary, distinctDayCount, dropped, crossChecks } = params;
  const commandLabel =
    mode === 'all'
      ? 'npm run fetch:psx -- --all'
      : mode === 'update'
        ? 'npm run fetch:psx -- --update'
        : 'npm run fetch:psx';

  const sourceLines: string[] = [
    '# PSX Historical Data Source (`psx.csv`)',
    '',
    'Real daily OHLCV market data fetched directly from the official **Pakistan Stock Exchange (PSX) Data Portal**.',
    '',
    '## Source URLs',
    '',
    '- Historical data page & monthly OHLCV endpoint: `https://dps.psx.com.pk/historical` (`POST` with `symbol`, `month`, `year`)',
    '- Individual company quote pages (for cross-checking): `https://dps.psx.com.pk/company/<SYMBOL>` (e.g. `https://dps.psx.com.pk/company/OGDC`)',
    '',
    '## Fetch Metadata',
    '',
    `- **Fetched at:** ${formatPktTimestamp(fetchedAt)}`,
    `- **Script:** \`ai/scripts/fetchPsx.ts\` (\`${commandLabel}\`)`,
    `- **Date range:** \`${summary.dateRange.first}\` to \`${summary.dateRange.last}\` (${distinctDayCount} PSX trading days)`,
    `- **Total rows:** ${summary.totalRows}`,
    `- **Tickers (${summary.tickers.length}):** ${summary.tickers.join(', ')}`,
    '',
    '### Ticker Note (`ENGRO` → `ENGROH`)',
    '',
    '- `ENGRO` (Engro Corporation Limited) ceased trading on PSX after `2025-01-03` following its scheme of arrangement / corporate restructuring into **Engro Holdings Limited** (`ENGROH`).',
    '- Because `ENGRO` is delisted, `psx.csv` includes its live PSX successor **`ENGROH`** instead (never invented or filled in), and the tip parser maps `ENGRO` / `Engro` / `Engro Corp` aliases to `ENGROH` with a note.',
    '',
  ];

  if (dropped.length > 0) {
    sourceLines.push(`## Dropped Tickers (${dropped.length})`);
    sourceLines.push('');
    sourceLines.push(
      'Tickers from `ai/src/core/tickers.ts` excluded from `psx.csv` because they are delisted, returned no data, or failed sanity checks:',
    );
    sourceLines.push('');
    sourceLines.push('| Ticker | Reason |');
    sourceLines.push('|--------|--------|');
    for (const d of dropped) {
      sourceLines.push(`| ${d.symbol} | ${d.reason.replace(/\|/g, '\\|')} |`);
    }
    sourceLines.push('');
  }

  sourceLines.push('## Row Count & Gaps per Ticker');
  sourceLines.push('');
  sourceLines.push('| Ticker | Rows | First Date | Last Date | Missing Dates (vs union) |');
  sourceLines.push('|--------|-----:|------------|-----------|--------------------------|');

  for (const t of summary.perTicker) {
    const missing = t.missingCommonDates.length > 0 ? t.missingCommonDates.join(', ') : 'None';
    sourceLines.push(
      `| ${t.symbol} | ${t.rowCount} | ${t.firstDate} | ${t.lastDate} | ${missing} |`,
    );
  }

  sourceLines.push('');
  sourceLines.push('## Daily Move Checks (±10% PSX Circuit Breaker)');
  sourceLines.push('');
  if (summary.largeMoves.length === 0) {
    sourceLines.push('- All daily close-to-close moves across all included tickers are within ±10%.');
  } else {
    for (const mv of summary.largeMoves) {
      const sign = mv.movePct >= 0 ? '+' : '';
      sourceLines.push(
        `- **${mv.symbol}** on \`${mv.date}\` (prev \`${mv.prevDate}\`): ${mv.prevClose.toFixed(2)} → ${mv.close.toFixed(2)} (${sign}${mv.movePct.toFixed(2)}%) — ${mv.note}`,
      );
    }
  }

  sourceLines.push('');
  sourceLines.push('## Random Cross-Check Sample (Verify on PSX Website)');
  sourceLines.push('');
  sourceLines.push('Compare these 3 randomly selected rows against `https://dps.psx.com.pk/historical`:');
  sourceLines.push('');
  sourceLines.push('| Date | Symbol | Open | High | Low | Close (PKR) | Volume |');
  sourceLines.push('|------|--------|-----:|-----:|----:|------------:|-------:|');
  for (const row of crossChecks) {
    sourceLines.push(
      `| ${row.date} | ${row.symbol} | ${row.open.toFixed(2)} | ${row.high.toFixed(2)} | ${row.low.toFixed(2)} | **${row.close.toFixed(2)}** | ${Math.round(row.volume).toLocaleString('en-US')} |`,
    );
  }
  sourceLines.push('');

  return sourceLines.join('\n');
}

async function main(): Promise<void> {
  const { mode } = parseCliArgs(process.argv.slice(2));
  const csvPath = resolve(process.cwd(), 'data/psx.csv');
  const sourcePath = resolve(process.cwd(), 'data/SOURCE.md');

  const existingRows = existsSync(csvPath) ? parsePriceCsv(readFileSync(csvPath, 'utf8')) : [];
  const existingTickers = Array.from(new Set(existingRows.map((r) => r.symbol))).sort();

  let targetTickers: string[];
  if (mode === 'all') {
    targetTickers = PSX_TICKERS.map((t) => t.ticker);
  } else if (mode === 'update') {
    if (existingTickers.length === 0) {
      throw new Error(
        `Cannot run --update: ${csvPath} does not exist or has no rows. Run "npm run fetch:psx -- --all" first.`,
      );
    }
    targetTickers = existingTickers;
  } else {
    targetTickers = Array.from(new Set([...existingTickers, ...DEFAULT_SIM_TICKERS]));
  }

  for (const ticker of targetTickers) {
    if (!isKnownTicker(ticker)) {
      throw new Error(`Target ticker "${ticker}" is not registered in src/core/tickers.ts.`);
    }
  }

  const fetchedAt = new Date();
  const expectedLatestDate = lastClosedTradingDayBefore(fetchedAt);

  // Fast-path: if every target ticker is already cached through the latest closed PSX trading day,
  // make ZERO network requests while still re-sorting and re-running sanity checks on the whole file.
  let latestDateStr = expectedLatestDate;
  let reqToken = '';

  if (allTargetsAlreadyUpToDate(targetTickers, existingRows, expectedLatestDate)) {
    console.log(
      `All ${targetTickers.filter((t) => !PSX_TICKERS.find((x) => x.ticker === t)?.delisted).length} active target ticker(s) already cached through ${expectedLatestDate}. Making 0 network requests.`,
    );
  } else {
    console.log(`Initializing PSX Data Portal session (${PSX_HISTORICAL_URL})...`);
    const session = await initPsxSession();
    reqToken = session.reqToken;
    latestDateStr = session.latestDateStr;
    console.log(
      `Portal latest trading date: ${latestDateStr}. Running incremental fetch (${mode}) for ${targetTickers.length} ticker(s) (>=${REQUEST_DELAY_MS}ms spacing)...`,
    );
  }

  const result = await runIncrementalPsxFetch({
    targetTickers,
    existingRows,
    latestTradingDate: latestDateStr,
    fetchMonth: (symbol, year, month) => fetchSymbolMonth(symbol, year, month, reqToken),
    delayMs: REQUEST_DELAY_MS,
    waitBeforeFirst: reqToken !== '',
    targetTradingDays: TARGET_TRADING_DAYS,
    coldStartMonths: MONTHS_TO_QUERY,
    validation: {
      minDaysPerTicker: 60,
      maxDailyMovePct: 10,
      notedLargeMoves: NOTED_LARGE_MOVES,
      requireKnownTicker: true,
    },
    log: (msg) => console.log(msg),
  });

  // Always write sorted, validated psx.csv (byte-identical if nothing changed)
  writeFileSync(csvPath, formatPriceCsv(result.rows), 'utf8');

  const distinctDays = new Set(result.rows.map((r) => r.date)).size;
  const didChange = result.updated.length > 0 || result.newlyFetched.length > 0 || !existsSync(sourcePath);

  let crossChecks: PriceRow[] = [];
  if (didChange || mode === 'all') {
    crossChecks = pickRandomRows(result.rows, 3);
    const md = buildSourceMarkdown({
      fetchedAt,
      mode,
      summary: result.summary,
      distinctDayCount: distinctDays,
      dropped: result.dropped,
      crossChecks,
    });
    writeFileSync(sourcePath, md, 'utf8');
  }

  console.log('');
  console.log('=== PSX Fetch Summary ===');
  console.log(`Mode:          ${mode}`);
  console.log(`Requests made: ${result.requestsMade}`);
  console.log(
    `Skipped (${result.skipped.length}):       ${result.skipped.length > 0 ? result.skipped.join(', ') : 'None'}`,
  );
  console.log(
    `Updated (${result.updated.length}):       ${result.updated.length > 0 ? result.updated.join(', ') : 'None'}`,
  );
  console.log(
    `Newly fetched (${result.newlyFetched.length}): ${result.newlyFetched.length > 0 ? result.newlyFetched.join(', ') : 'None'}`,
  );
  console.log(
    `Dropped (${result.dropped.length}):       ${result.dropped.length > 0 ? result.dropped.map((d) => `${d.symbol} (${d.reason})`).join('; ') : 'None'}`,
  );
  console.log(
    `Dataset:       ${result.summary.tickers.length} tickers, ${result.summary.totalRows} rows (${result.summary.dateRange.first} .. ${result.summary.dateRange.last})`,
  );

  if (crossChecks.length > 0) {
    console.log('');
    console.log('3 random closes for human cross-check against https://dps.psx.com.pk/historical:');
    for (const row of crossChecks) {
      console.log(
        `  ${row.date} | ${row.symbol.padEnd(7)} | close = PKR ${row.close.toFixed(2)} (O:${row.open.toFixed(2)} H:${row.high.toFixed(2)} L:${row.low.toFixed(2)} V:${Math.round(row.volume).toLocaleString('en-US')})`,
      );
    }
  }
}

main().catch((err) => {
  console.error('ERROR:', err instanceof Error ? err.message : err);
  process.exit(1);
});
