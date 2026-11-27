import { dayOfWeekOfDateStr, isValidDateStr } from '../core/calendar.js';
import type { PriceRow } from '../core/csv.js';
import { isKnownTicker } from '../core/tickers.js';

export interface LargeMoveEvent {
  symbol: string;
  prevDate: string;
  date: string;
  prevClose: number;
  close: number;
  movePct: number;
  note?: string;
}

export interface TickerGapReport {
  symbol: string;
  rowCount: number;
  firstDate: string;
  lastDate: string;
  missingCommonDates: string[];
}

export interface ValidationOptions {
  /** Minimum required trading days per ticker (default: 60). */
  minDaysPerTicker?: number;
  /** Maximum unnoted daily close-to-close percentage move (default: 10). */
  maxDailyMovePct?: number;
  /**
   * Explicitly documented moves above `maxDailyMovePct` (e.g. corporate actions,
   * ex-dividend, bonus/split adjustments). Key format: `SYMBOL:YYYY-MM-DD`.
   */
  notedLargeMoves?: ReadonlyMap<string, string>;
  /** Whether to require all symbols to be present in `tickers.ts` (default: true). */
  requireKnownTicker?: boolean;
}

export interface ValidationSummary {
  tickers: string[];
  totalRows: number;
  dateRange: { first: string; last: string };
  perTicker: TickerGapReport[];
  largeMoves: LargeMoveEvent[];
}

/**
 * Validates PSX daily OHLCV rows and throws loudly on any data integrity failure:
 * - close > 0 (and valid finite OHLCV)
 * - no duplicate (date, symbol)
 * - no weekend dates (Sat/Sun)
 * - no daily move above ±maxDailyMovePct (10% PSX circuit breaker) unless explicitly noted
 * - at least minDaysPerTicker (60) trading days per ticker
 */
export function validatePsxRows(
  rows: readonly PriceRow[],
  options: ValidationOptions = {},
): ValidationSummary {
  const minDaysPerTicker = options.minDaysPerTicker ?? 60;
  const maxDailyMovePct = options.maxDailyMovePct ?? 10;
  const notedLargeMoves = options.notedLargeMoves ?? new Map<string, string>();
  const requireKnownTicker = options.requireKnownTicker ?? true;

  if (rows.length === 0) {
    throw new Error('PSX validation failed: dataset is empty.');
  }

  const seenKeys = new Set<string>();
  const bySymbol = new Map<string, PriceRow[]>();
  const allDatesSet = new Set<string>();

  for (const row of rows) {
    const sym = row.symbol.trim().toUpperCase();
    if (!sym) {
      throw new Error(`PSX validation failed: empty symbol on date ${row.date}.`);
    }
    if (requireKnownTicker && !isKnownTicker(sym)) {
      throw new Error(`PSX validation failed: unknown ticker "${sym}" (not in tickers.ts).`);
    }

    if (!isValidDateStr(row.date)) {
      throw new Error(`PSX validation failed: invalid date "${row.date}" for ${sym}.`);
    }

    const dow = dayOfWeekOfDateStr(row.date);
    if (dow === 0 || dow === 6) {
      throw new Error(
        `PSX validation failed: weekend date ${row.date} (dayOfWeek=${dow}) found for ${sym}.`,
      );
    }

    if (
      !Number.isFinite(row.open) ||
      !Number.isFinite(row.high) ||
      !Number.isFinite(row.low) ||
      !Number.isFinite(row.close) ||
      !Number.isFinite(row.volume) ||
      row.close <= 0 ||
      row.open <= 0 ||
      row.high <= 0 ||
      row.low <= 0 ||
      row.volume < 0
    ) {
      throw new Error(
        `PSX validation failed: non-positive or invalid OHLCV for ${sym} on ${row.date} (close=${row.close}).`,
      );
    }

    if (row.high + 1e-6 < row.low) {
      throw new Error(
        `PSX validation failed: high (${row.high}) < low (${row.low}) for ${sym} on ${row.date}.`,
      );
    }

    const key = `${row.date}|${sym}`;
    if (seenKeys.has(key)) {
      throw new Error(`PSX validation failed: duplicate (date, symbol) entry (${row.date}, ${sym}).`);
    }
    seenKeys.add(key);
    allDatesSet.add(row.date);

    let list = bySymbol.get(sym);
    if (!list) {
      list = [];
      bySymbol.set(sym, list);
    }
    list.push({ ...row, symbol: sym });
  }

  const sortedAllDates = Array.from(allDatesSet).sort((a, b) => a.localeCompare(b));
  const sortedTickers = Array.from(bySymbol.keys()).sort((a, b) => a.localeCompare(b));

  const perTicker: TickerGapReport[] = [];
  const largeMoves: LargeMoveEvent[] = [];

  for (const sym of sortedTickers) {
    const list = bySymbol.get(sym)!;
    list.sort((a, b) => a.date.localeCompare(b.date));

    if (list.length < minDaysPerTicker) {
      throw new Error(
        `PSX validation failed: ticker ${sym} has only ${list.length} trading days (minimum required: ${minDaysPerTicker}).`,
      );
    }

    const symDates = new Set(list.map((r) => r.date));
    const missingCommonDates = sortedAllDates.filter((d) => !symDates.has(d));

    perTicker.push({
      symbol: sym,
      rowCount: list.length,
      firstDate: list[0]!.date,
      lastDate: list[list.length - 1]!.date,
      missingCommonDates,
    });

    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1]!;
      const curr = list[i]!;
      const absDiff = Math.abs(curr.close - prev.close);
      const movePct = ((curr.close - prev.close) / prev.close) * 100;
      // PSX circuit breaker is ±maxDailyMovePct (10%) rounded to the nearest 0.01 PKR tick
      const maxAllowedDiff = prev.close * (maxDailyMovePct / 100) + 0.01 + 1e-9;
      if (absDiff > maxAllowedDiff) {
        const moveKey = `${sym}:${curr.date}`;
        const note = notedLargeMoves.get(moveKey);
        if (!note) {
          throw new Error(
            `PSX validation failed: ${sym} moved ${movePct >= 0 ? '+' : ''}${movePct.toFixed(2)}% from ${prev.date} (${prev.close}) to ${curr.date} (${curr.close}), exceeding ±${maxDailyMovePct}% without a note.`,
          );
        }
        largeMoves.push({
          symbol: sym,
          prevDate: prev.date,
          date: curr.date,
          prevClose: prev.close,
          close: curr.close,
          movePct: Math.round(movePct * 100) / 100,
          note,
        });
      }
    }
  }

  return {
    tickers: sortedTickers,
    totalRows: rows.length,
    dateRange: {
      first: sortedAllDates[0]!,
      last: sortedAllDates[sortedAllDates.length - 1]!,
    },
    perTicker,
    largeMoves,
  };
}

const MONTH_ABBR: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

function parsePsxDisplayDate(raw: string): string | null {
  // Format from dps.psx.com.pk: "Nov 27, 2026"
  const m = raw.trim().match(/^([A-Za-z]{3})\s+(\d{1,2}),\s*(\d{4})$/);
  if (!m) return null;
  const month = MONTH_ABBR[m[1]!.toLowerCase()];
  if (!month) return null;
  const day = m[2]!.padStart(2, '0');
  const year = m[3]!;
  return `${year}-${month}-${day}`;
}

function parseNumberCell(raw: string): number {
  return Number(raw.replace(/,/g, '').trim());
}

/**
 * Parses the HTML fragment returned by `POST https://dps.psx.com.pk/historical`
 * for a single (symbol, month, year) query into PriceRow records.
 */
export function parsePsxHistoricalHtml(html: string, symbol: string): PriceRow[] {
  const sym = symbol.trim().toUpperCase();
  const tbodyMatch = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  if (!tbodyMatch) return [];

  const rows: PriceRow[] = [];
  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;

  while ((trMatch = trRegex.exec(tbodyMatch[1]!)) !== null) {
    const tdRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
    const cells: string[] = [];
    let tdMatch: RegExpExecArray | null;
    while ((tdMatch = tdRegex.exec(trMatch[1]!)) !== null) {
      cells.push(tdMatch[1]!.replace(/<[^>]+>/g, '').trim());
    }
    if (cells.length < 6) continue;

    const date = parsePsxDisplayDate(cells[0]!);
    if (!date) continue;

    const open = parseNumberCell(cells[1]!);
    const high = parseNumberCell(cells[2]!);
    const low = parseNumberCell(cells[3]!);
    const close = parseNumberCell(cells[4]!);
    const volume = parseNumberCell(cells[5]!);

    if (
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      !Number.isFinite(volume) ||
      close <= 0
    ) {
      continue;
    }

    rows.push({ date, symbol: sym, open, high, low, close, volume });
  }

  return rows;
}
