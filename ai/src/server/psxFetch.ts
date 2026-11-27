import { addCalendarDays } from '../core/calendar.js';
import type { PriceRow } from '../core/csv.js';
import { TICKER_MAP } from '../core/tickers.js';
import {
  validatePsxRows,
  type ValidationOptions,
  type ValidationSummary,
} from './psxValidate.js';

export interface MonthSpec {
  year: number;
  month: number; // 1..12
}

export interface DroppedTicker {
  symbol: string;
  reason: string;
}

export interface IncrementalFetchOptions {
  /** Target tickers to fetch or keep up to date. */
  targetTickers: readonly string[];
  /** Cached rows from an existing psx.csv (may be empty on cold start). */
  existingRows: readonly PriceRow[];
  /** Latest PSX trading date available on the portal (YYYY-MM-DD). */
  latestTradingDate: string;
  /** Fetches all available daily OHLCV rows for one (symbol, year, month). */
  fetchMonth: (symbol: string, year: number, month: number) => Promise<PriceRow[]>;
  /** Polite delay between requests in ms (default: 1050; set to 0 in unit tests). */
  delayMs?: number;
  /** Whether to wait delayMs before the very first fetchMonth call (e.g. after a session GET). */
  waitBeforeFirst?: boolean;
  /** Number of trading days to keep on a cold start with empty cache (default: 120). */
  targetTradingDays?: number;
  /** Number of calendar months to query on a cold start with empty cache (default: 7). */
  coldStartMonths?: number;
  /** Validation options for per-ticker and full-dataset sanity checks. */
  validation?: ValidationOptions;
  /** Optional progress logger. */
  log?: (message: string) => void;
}

export interface IncrementalFetchResult {
  rows: PriceRow[];
  summary: ValidationSummary;
  skipped: string[];
  updated: string[];
  newlyFetched: string[];
  dropped: DroppedTicker[];
  requestsMade: number;
  addedRowsByTicker: Record<string, number>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((res) => setTimeout(res, ms));
}

function parseYearMonth(dateStr: string): MonthSpec {
  const [y, m] = dateStr.split('-').map(Number) as [number, number, number];
  return { year: y, month: m };
}

/**
 * Returns every calendar `{ year, month }` from `startDateStr` through `endDateStr` inclusive,
 * ordered chronologically (oldest month first).
 */
export function buildMonthRange(startDateStr: string, endDateStr: string): MonthSpec[] {
  if (startDateStr > endDateStr) return [];
  const start = parseYearMonth(startDateStr);
  const end = parseYearMonth(endDateStr);
  const months: MonthSpec[] = [];
  let year = start.year;
  let month = start.month;
  while (year < end.year || (year === end.year && month <= end.month)) {
    months.push({ year, month });
    month += 1;
    if (month === 13) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

/**
 * Returns `count` calendar months ending at `latestDateStr`'s month (chronological order).
 */
export function buildColdStartMonths(latestDateStr: string, count: number): MonthSpec[] {
  const end = parseYearMonth(latestDateStr);
  const months: MonthSpec[] = [];
  let year = end.year;
  let month = end.month;
  for (let i = 0; i < count; i++) {
    months.push({ year, month });
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return months.reverse();
}

function cleanValidationReason(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.replace(/^PSX validation failed:\s*/i, '');
}

/**
 * Incremental PSX historical fetcher with per-ticker fault isolation and full-file validation:
 * - Delisted tickers (per `tickers.ts`) are dropped immediately with zero requests.
 * - Tickers whose latest cached row is already `>= latestTradingDate` are skipped (zero requests).
 * - Tickers partly present get ONLY their missing months fetched and missing rows (`> lastDate`) appended.
 * - Tickers absent from the cache get the full date range (matching the cache's start date when present).
 * - Failing tickers (network error, no data, or sanity-check failure) are dropped with reasons rather than failing the run.
 * - Surviving rows are re-sorted and re-validated as a whole.
 */
export async function runIncrementalPsxFetch(
  options: IncrementalFetchOptions,
): Promise<IncrementalFetchResult> {
  const {
    existingRows,
    latestTradingDate,
    fetchMonth,
    delayMs = 1050,
    waitBeforeFirst = false,
    targetTradingDays = 120,
    coldStartMonths = 7,
    validation = {},
    log = () => {},
  } = options;

  const uniqueTargets = Array.from(
    new Set(options.targetTickers.map((t) => t.trim().toUpperCase()).filter(Boolean)),
  );

  // Group existing cached rows by symbol
  const existingBySymbol = new Map<string, PriceRow[]>();
  let existingStartDate: string | null = null;

  for (const row of existingRows) {
    const sym = row.symbol.trim().toUpperCase();
    let list = existingBySymbol.get(sym);
    if (!list) {
      list = [];
      existingBySymbol.set(sym, list);
    }
    list.push({ ...row, symbol: sym });
    if (existingStartDate === null || row.date < existingStartDate) {
      existingStartDate = row.date;
    }
  }
  for (const list of existingBySymbol.values()) {
    list.sort((a, b) => a.date.localeCompare(b.date));
  }

  const skipped: string[] = [];
  const updated: string[] = [];
  const newlyFetched: string[] = [];
  const dropped: DroppedTicker[] = [];
  const addedRowsByTicker: Record<string, number> = {};

  let requestsMade = 0;

  async function throttledFetchMonth(symbol: string, year: number, month: number): Promise<PriceRow[]> {
    if (delayMs > 0 && (requestsMade > 0 || waitBeforeFirst)) {
      await sleep(delayMs);
    }
    requestsMade += 1;
    return fetchMonth(symbol, year, month);
  }

  interface CandidateTickerData {
    symbol: string;
    category: 'skipped' | 'updated' | 'new';
    rows: PriceRow[];
    addedCount: number;
  }

  const candidates: CandidateTickerData[] = [];

  for (const symbol of uniqueTargets) {
    const tickerInfo = TICKER_MAP.get(symbol);
    if (tickerInfo?.delisted) {
      const reason =
        tickerInfo.delistedNote ??
        (tickerInfo.replacedBy
          ? `Delisted on PSX (replaced by ${tickerInfo.replacedBy})`
          : 'Delisted on PSX');
      dropped.push({ symbol, reason });
      log(`  DROPPED  ${symbol.padEnd(8)} (${reason})`);
      continue;
    }

    const cached = existingBySymbol.get(symbol) ?? [];

    // Case 1: Already up to date -> skip with zero requests
    if (cached.length > 0) {
      const lastDate = cached[cached.length - 1]!.date;
      if (lastDate >= latestTradingDate) {
        candidates.push({ symbol, category: 'skipped', rows: cached, addedCount: 0 });
        log(`  SKIPPED  ${symbol.padEnd(8)} (already up to date through ${lastDate})`);
        continue;
      }

      // Case 2: Partially cached -> fetch ONLY missing months after lastDate and append missing dates
      const missingStart = addCalendarDays(lastDate, 1);
      const months = buildMonthRange(missingStart, latestTradingDate);
      try {
        const fetchedByDate = new Map<string, PriceRow>();
        for (const { year, month } of months) {
          const monthRows = await throttledFetchMonth(symbol, year, month);
          for (const row of monthRows) {
            if (row.date > lastDate && row.date <= latestTradingDate) {
              fetchedByDate.set(row.date, { ...row, symbol });
            }
          }
        }

        const newRows = Array.from(fetchedByDate.values()).sort((a, b) =>
          a.date.localeCompare(b.date),
        );
        const merged = [...cached, ...newRows];
        const category = newRows.length > 0 ? 'updated' : 'skipped';
        candidates.push({ symbol, category, rows: merged, addedCount: newRows.length });
        log(
          newRows.length > 0
            ? `  UPDATED  ${symbol.padEnd(8)} (+${newRows.length} row(s), ${months.length} req)`
            : `  SKIPPED  ${symbol.padEnd(8)} (no new trading rows after ${lastDate}, ${months.length} req)`,
        );
      } catch (err) {
        const reason = cleanValidationReason(err);
        dropped.push({ symbol, reason: `Fetch error: ${reason}` });
        log(`  DROPPED  ${symbol.padEnd(8)} (Fetch error: ${reason})`);
      }
      continue;
    }

    // Case 3: Not in cache yet -> fetch full range
    const months = existingStartDate
      ? buildMonthRange(existingStartDate, latestTradingDate)
      : buildColdStartMonths(latestTradingDate, coldStartMonths);

    try {
      const fetchedByDate = new Map<string, PriceRow>();
      for (const { year, month } of months) {
        const monthRows = await throttledFetchMonth(symbol, year, month);
        for (const row of monthRows) {
          if (row.date > latestTradingDate) continue;
          if (existingStartDate && row.date < existingStartDate) continue;
          fetchedByDate.set(row.date, { ...row, symbol });
        }
      }

      const rows = Array.from(fetchedByDate.values()).sort((a, b) => a.date.localeCompare(b.date));
      if (rows.length === 0) {
        const reason = 'No price data returned by PSX Data Portal';
        dropped.push({ symbol, reason });
        log(`  DROPPED  ${symbol.padEnd(8)} (${reason})`);
        continue;
      }

      candidates.push({ symbol, category: 'new', rows, addedCount: rows.length });
      log(`  FETCHED  ${symbol.padEnd(8)} (${rows.length} rows, ${months.length} req)`);
    } catch (err) {
      const reason = cleanValidationReason(err);
      dropped.push({ symbol, reason: `Fetch error: ${reason}` });
      log(`  DROPPED  ${symbol.padEnd(8)} (Fetch error: ${reason})`);
    }
  }

  // On cold start (no existing cache), trim to the latest `targetTradingDays` distinct dates
  let coldStartKeepDates: Set<string> | null = null;
  if (existingStartDate === null && candidates.length > 0) {
    const allDates = Array.from(
      new Set(candidates.flatMap((c) => c.rows.map((r) => r.date))),
    ).sort((a, b) => a.localeCompare(b));
    coldStartKeepDates = new Set(allDates.slice(-targetTradingDays));
  }

  // Per-ticker sanity validation: drop any failing ticker with its exact reason
  const survivingRows: PriceRow[] = [];
  const validationOpts: ValidationOptions = {
    minDaysPerTicker: validation.minDaysPerTicker ?? 60,
    maxDailyMovePct: validation.maxDailyMovePct ?? 10,
    notedLargeMoves: validation.notedLargeMoves,
    requireKnownTicker: validation.requireKnownTicker ?? true,
  };

  for (const candidate of candidates) {
    const tickerRows = coldStartKeepDates
      ? candidate.rows.filter((r) => coldStartKeepDates!.has(r.date))
      : candidate.rows;

    if (tickerRows.length === 0) {
      const reason = 'No price data within target date window';
      dropped.push({ symbol: candidate.symbol, reason });
      log(`  DROPPED  ${candidate.symbol.padEnd(8)} (${reason})`);
      continue;
    }

    try {
      validatePsxRows(tickerRows, validationOpts);
    } catch (err) {
      const reason = cleanValidationReason(err);
      dropped.push({ symbol: candidate.symbol, reason });
      log(`  DROPPED  ${candidate.symbol.padEnd(8)} (Sanity check failed: ${reason})`);
      continue;
    }

    survivingRows.push(...tickerRows);
    if (candidate.category === 'skipped') {
      skipped.push(candidate.symbol);
    } else if (candidate.category === 'updated') {
      updated.push(candidate.symbol);
      addedRowsByTicker[candidate.symbol] = candidate.addedCount;
    } else {
      newlyFetched.push(candidate.symbol);
      addedRowsByTicker[candidate.symbol] = tickerRows.length;
    }
  }

  // Sort the whole dataset and run full-file sanity checks
  survivingRows.sort((a, b) => a.date.localeCompare(b.date) || a.symbol.localeCompare(b.symbol));
  const summary = validatePsxRows(survivingRows, validationOpts);

  skipped.sort((a, b) => a.localeCompare(b));
  updated.sort((a, b) => a.localeCompare(b));
  newlyFetched.sort((a, b) => a.localeCompare(b));
  dropped.sort((a, b) => a.symbol.localeCompare(b.symbol));

  return {
    rows: survivingRows,
    summary,
    skipped,
    updated,
    newlyFetched,
    dropped,
    requestsMade,
    addedRowsByTicker,
  };
}
