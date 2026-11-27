import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { toPktParts } from '../src/core/calendar.js';
import { formatPriceCsv, type PriceRow } from '../src/core/csv.js';
import { isKnownTicker } from '../src/core/tickers.js';
import {
  parsePsxHistoricalHtml,
  validatePsxRows,
} from '../src/server/psxValidate.js';

// Requested blue-chip PSX basket (10 tickers).
// Note: ENGRO (Engro Corporation Limited) ceased trading on PSX after 2025-01-03
// following its corporate restructuring/merger into Engro Holdings Limited (ENGROH).
// We fetch ENGROH (its live PSX successor) and document the substitution in data/SOURCE.md.
const TARGET_TICKERS = [
  'OGDC',
  'PPL',
  'MARI',
  'LUCK',
  'ENGROH',
  'FFC',
  'HUBC',
  'HBL',
  'MCB',
  'UBL',
] as const;

const TARGET_TRADING_DAYS = 120;
const MONTHS_TO_QUERY = 7; // 7 calendar months reliably yields ~140 trading days before trimming to 120
const REQUEST_DELAY_MS = 1050; // Polite >= 1s spacing between requests to dps.psx.com.pk
const PSX_HISTORICAL_URL = 'https://dps.psx.com.pk/historical';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// Explicitly documented >10% close-to-close moves if verified against PSX corporate actions.
// Leave empty initially so any >10% move fails loudly until inspected and documented.
const NOTED_LARGE_MOVES: ReadonlyMap<string, string> = new Map();

function sleep(ms: number): Promise<void> {
  return new Promise((res) => setTimeout(res, ms));
}

function formatPktTimestamp(date: Date): string {
  const p = toPktParts(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.dateStr} ${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)} PKT (UTC+05:00)`;
}

function buildMonthList(latestDate: Date, count: number): Array<{ year: number; month: number }> {
  const pkt = toPktParts(latestDate);
  const months: Array<{ year: number; month: number }> = [];
  let year = pkt.year;
  let month = pkt.month;
  for (let i = 0; i < count; i++) {
    months.push({ year, month });
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return months;
}

async function initPsxSession(): Promise<{ reqToken: string; latestDate: Date }> {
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
  return { reqToken: psConfig._k, latestDate };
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

async function main(): Promise<void> {
  // 1. Verify every target ticker exists in tickers.ts
  for (const ticker of TARGET_TICKERS) {
    if (!isKnownTicker(ticker)) {
      throw new Error(`Target ticker "${ticker}" is not registered in src/core/tickers.ts.`);
    }
  }

  const fetchedAt = new Date();
  console.log(`Initializing PSX Data Portal session (${PSX_HISTORICAL_URL})...`);
  const { reqToken, latestDate } = await initPsxSession();
  const months = buildMonthList(latestDate, MONTHS_TO_QUERY);
  console.log(
    `Portal latest trading date: ${toPktParts(latestDate).dateStr}. Querying ${months.length} months for ${TARGET_TICKERS.length} tickers (>=${REQUEST_DELAY_MS}ms spacing)...`,
  );

  const collected = new Map<string, PriceRow>();

  for (const ticker of TARGET_TICKERS) {
    let tickerRows = 0;
    for (const { year, month } of months) {
      await sleep(REQUEST_DELAY_MS);
      const monthRows = await fetchSymbolMonth(ticker, year, month, reqToken);
      for (const row of monthRows) {
        collected.set(`${row.date}|${row.symbol}`, row);
      }
      tickerRows += monthRows.length;
    }
    console.log(`  ${ticker.padEnd(7)} -> fetched ${tickerRows} raw monthly rows`);
  }

  // Keep only the latest TARGET_TRADING_DAYS distinct trading dates across the dataset
  const allRows = Array.from(collected.values());
  const distinctDates = Array.from(new Set(allRows.map((r) => r.date))).sort((a, b) =>
    a.localeCompare(b),
  );
  const keepDates = new Set(distinctDates.slice(-TARGET_TRADING_DAYS));
  const trimmedRows = allRows
    .filter((r) => keepDates.has(r.date))
    .sort((a, b) => a.date.localeCompare(b.date) || a.symbol.localeCompare(b.symbol));

  // 2. Run strict sanity checks (fails loudly on any anomaly)
  const summary = validatePsxRows(trimmedRows, {
    minDaysPerTicker: 60,
    maxDailyMovePct: 10,
    notedLargeMoves: NOTED_LARGE_MOVES,
    requireKnownTicker: true,
  });

  // 3. Write ai/data/psx.csv
  const csvPath = resolve(process.cwd(), 'data/psx.csv');
  writeFileSync(csvPath, formatPriceCsv(trimmedRows), 'utf8');

  // 4. Pick 3 random closes for human verification against dps.psx.com.pk
  const crossChecks = pickRandomRows(trimmedRows, 3);

  // 5. Write ai/data/SOURCE.md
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
    `- **Script:** \`ai/scripts/fetchPsx.ts\` (\`npm run fetch:psx\`)`,
    `- **Date range:** \`${summary.dateRange.first}\` to \`${summary.dateRange.last}\` (${keepDates.size} PSX trading days)`,
    `- **Total rows:** ${summary.totalRows}`,
    `- **Tickers (${summary.tickers.length}):** ${summary.tickers.join(', ')}`,
    '',
    '### Ticker Note (`ENGRO` → `ENGROH`)',
    '',
    '- `ENGRO` (Engro Corporation Limited) ceased trading on PSX after `2025-01-03` following its scheme of arrangement / corporate restructuring into **Engro Holdings Limited** (`ENGROH`).',
    '- Because `ENGRO` has zero trading days in the 2026 window, `psx.csv` includes its live PSX successor **`ENGROH`** instead (never invented or filled in).',
    '',
    '## Row Count & Gaps per Ticker',
    '',
    '| Ticker | Rows | First Date | Last Date | Missing Dates (vs union) |',
    '|--------|-----:|------------|-----------|--------------------------|',
  ];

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
    sourceLines.push('- All daily close-to-close moves across all tickers are within ±10%.');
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

  const sourcePath = resolve(process.cwd(), 'data/SOURCE.md');
  writeFileSync(sourcePath, sourceLines.join('\n'), 'utf8');

  console.log('');
  console.log(`Wrote ${summary.totalRows} rows to data/psx.csv (${summary.dateRange.first} .. ${summary.dateRange.last})`);
  console.log('Wrote data/SOURCE.md');
  console.log('');
  console.log('3 random closes for human cross-check against https://dps.psx.com.pk/historical:');
  for (const row of crossChecks) {
    console.log(
      `  ${row.date} | ${row.symbol.padEnd(6)} | close = PKR ${row.close.toFixed(2)} (O:${row.open.toFixed(2)} H:${row.high.toFixed(2)} L:${row.low.toFixed(2)} V:${Math.round(row.volume).toLocaleString('en-US')})`,
    );
  }
}

main().catch((err) => {
  console.error('ERROR:', err instanceof Error ? err.message : err);
  process.exit(1);
});
