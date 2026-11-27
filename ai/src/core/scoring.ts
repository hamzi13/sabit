import {
  PSX_HOLIDAYS,
  formatPktDate,
  lastClosedTradingDayBefore,
  sameOrNextTradingDay,
} from './calendar.js';
import type { PriceRow } from './csv.js';
import type { Direction } from './parseRules.js';

export const DEMO_THRESHOLD_MS = 10 * 60 * 1000; // 10 minutes
const EPSILON = 1e-9;

export type ScoreStatus = 'CORRECT' | 'WRONG' | 'PENDING' | 'NO_DATA' | 'DEMO';

export interface ScoreCallInput {
  stock: string;
  direction: Direction;
  targetPct: number;
  sealedAt: string | Date;
  deadline: string | Date;
}

export interface ScoreCallOutput {
  result: ScoreStatus;
  startClose: number | null;
  endClose: number | null;
  movePct: number | null;
}

export interface PriceIndex {
  bySymbol: ReadonlyMap<string, readonly PriceRow[]>;
  bySymbolDate: ReadonlyMap<string, ReadonlyMap<string, number>>;
}

export function buildPriceIndex(prices: readonly PriceRow[]): PriceIndex {
  const grouped = new Map<string, PriceRow[]>();
  const lookup = new Map<string, Map<string, number>>();

  for (const row of prices) {
    const sym = row.symbol.trim().toUpperCase();
    let list = grouped.get(sym);
    if (!list) {
      list = [];
      grouped.set(sym, list);
    }
    list.push(row);

    let dateMap = lookup.get(sym);
    if (!dateMap) {
      dateMap = new Map<string, number>();
      lookup.set(sym, dateMap);
    }
    dateMap.set(row.date, row.close);
  }

  for (const list of grouped.values()) {
    list.sort((a, b) => a.date.localeCompare(b.date));
  }

  return { bySymbol: grouped, bySymbolDate: lookup };
}

function isPriceIndex(value: readonly PriceRow[] | PriceIndex): value is PriceIndex {
  return !Array.isArray(value);
}

function toDate(value: string | Date): Date {
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) {
    throw new Error(`Invalid timestamp: ${String(value)}`);
  }
  return dt;
}

function findCloseOnOrBefore(
  rows: readonly PriceRow[],
  dateMap: ReadonlyMap<string, number>,
  targetDate: string,
): number | null {
  const exact = dateMap.get(targetDate);
  if (exact !== undefined) return exact;

  // Binary search for the latest row with date <= targetDate
  let lo = 0;
  let hi = rows.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (rows[mid]!.date <= targetDate) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best >= 0 ? rows[best]!.close : null;
}

function findCloseOnOrAfter(
  rows: readonly PriceRow[],
  dateMap: ReadonlyMap<string, number>,
  targetDate: string,
): number | null {
  const exact = dateMap.get(targetDate);
  if (exact !== undefined) return exact;

  // Binary search for the earliest row with date >= targetDate
  let lo = 0;
  let hi = rows.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (rows[mid]!.date >= targetDate) {
      best = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return best >= 0 ? rows[best]!.close : null;
}

/**
 * Scores a revealed call against PSX daily close prices (locked rule):
 * - Calls whose deadline is < 10 minutes after sealing -> DEMO (not scored).
 * - Start price = close of the last trading day that closed BEFORE sealedAt.
 * - End price = close on deadline's trading day (weekend/holiday -> next trading day).
 * - CORRECT = move is in the called direction AND |movePct| >= targetPct.
 * - Otherwise WRONG. Missing end price = PENDING. Missing start price = NO_DATA.
 */
export function scoreCall(
  call: ScoreCallInput,
  prices: readonly PriceRow[] | PriceIndex,
  holidays: ReadonlySet<string> = PSX_HOLIDAYS,
): ScoreCallOutput {
  const sealedDate = toDate(call.sealedAt);
  const deadlineDate = toDate(call.deadline);

  if (deadlineDate.getTime() - sealedDate.getTime() < DEMO_THRESHOLD_MS) {
    return {
      result: 'DEMO',
      startClose: null,
      endClose: null,
      movePct: null,
    };
  }

  const stock = call.stock.trim().toUpperCase();
  const index = isPriceIndex(prices) ? prices : buildPriceIndex(prices);
  const symbolRows = index.bySymbol.get(stock);
  const dateMap = index.bySymbolDate.get(stock);

  if (!symbolRows || !dateMap || symbolRows.length === 0) {
    return {
      result: 'NO_DATA',
      startClose: null,
      endClose: null,
      movePct: null,
    };
  }

  const startTradingDay = lastClosedTradingDayBefore(sealedDate, holidays);
  const startClose = findCloseOnOrBefore(symbolRows, dateMap, startTradingDay);
  if (startClose === null || startClose <= 0) {
    return {
      result: 'NO_DATA',
      startClose: null,
      endClose: null,
      movePct: null,
    };
  }

  const deadlinePktDate = formatPktDate(deadlineDate);
  const endTradingDay = sameOrNextTradingDay(deadlinePktDate, holidays);
  const endClose = findCloseOnOrAfter(symbolRows, dateMap, endTradingDay);
  if (endClose === null) {
    return {
      result: 'PENDING',
      startClose,
      endClose: null,
      movePct: null,
    };
  }

  const rawMovePct = ((endClose - startClose) / startClose) * 100;
  const movePct = Math.round(rawMovePct * 10000) / 10000;

  const isCorrect =
    call.direction === 'UP'
      ? rawMovePct + EPSILON >= call.targetPct
      : -rawMovePct + EPSILON >= call.targetPct;

  return {
    result: isCorrect ? 'CORRECT' : 'WRONG',
    startClose,
    endClose,
    movePct,
  };
}
