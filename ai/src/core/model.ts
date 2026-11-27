import type { PriceRow } from './csv.js';
import type { Direction } from './parseRules.js';

export interface ModelCall {
  stock: string;
  direction: Direction;
  targetPct: number;
  reason: string;
}

export interface TipsterModel {
  id: string;
  name: string;
  isAI: boolean;
  /**
   * Produces at most one call for `symbol` as of `asOfDate` (YYYY-MM-DD).
   * Must strictly ignore any price rows with `date > asOfDate` (no look-ahead).
   */
  predict(symbol: string, asOfDate: string, prices: readonly PriceRow[]): ModelCall | null;
}

/**
 * Enforces no-look-ahead: returns ONLY rows for `symbol` with `date <= asOfDate`,
 * sorted ascending by `date`.
 */
export function filterHistoryUpTo(
  symbol: string,
  asOfDate: string,
  prices: readonly PriceRow[],
): PriceRow[] {
  const sym = symbol.trim().toUpperCase();
  const filtered: PriceRow[] = [];
  for (const row of prices) {
    if (row.symbol.trim().toUpperCase() === sym && row.date <= asOfDate) {
      filtered.push(row);
    }
  }
  filtered.sort((a, b) => a.date.localeCompare(b.date));
  return filtered;
}

function mean(values: readonly number[]): number {
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

function computeAvgAbsDailyMovePct(history: readonly PriceRow[], window = 10): number {
  if (history.length < 2) return 1.5;
  const start = Math.max(1, history.length - window);
  let sum = 0;
  let count = 0;
  for (let i = start; i < history.length; i++) {
    const prev = history[i - 1]!.close;
    const curr = history[i]!.close;
    if (prev > 0) {
      sum += (Math.abs(curr - prev) / prev) * 100;
      count += 1;
    }
  }
  return count > 0 ? sum / count : 1.5;
}

function clipTargetPct(avgAbsMovePct: number): number {
  const scaled = avgAbsMovePct * 0.85;
  const clipped = Math.max(0.5, Math.min(5.0, scaled));
  return Math.round(clipped * 10) / 10;
}

/**
 * Simple, explainable AI tipster ("Sabit AI"):
 * - Uses 5-day vs 20-day moving average + 5-day price momentum.
 * - Strictly uses only prices with `date <= asOfDate` (no look-ahead).
 * - Skips (returns null) when history < 20 days or when trend and momentum disagree/are weak.
 * - Target % is a clipped multiple of the recent 10-day average absolute daily move.
 */
export function createSabitAiModel(): TipsterModel {
  return {
    id: 'sabit-ai',
    name: 'Sabit AI',
    isAI: true,
    predict(symbol: string, asOfDate: string, prices: readonly PriceRow[]): ModelCall | null {
      const sym = symbol.trim().toUpperCase();
      const history = filterHistoryUpTo(sym, asOfDate, prices);
      if (history.length < 20) return null;

      const closes = history.map((r) => r.close);
      const n = closes.length;
      const ma5 = mean(closes.slice(n - 5));
      const ma20 = mean(closes.slice(n - 20));
      const latest = closes[n - 1]!;
      const fiveDaysAgo = closes[n - 6]!;

      if (ma20 <= 0 || fiveDaysAgo <= 0) return null;

      const maSpreadPct = ((ma5 - ma20) / ma20) * 100;
      const momentumPct = ((latest - fiveDaysAgo) / fiveDaysAgo) * 100;
      const avgAbsMove = computeAvgAbsDailyMovePct(history, 10);
      const targetPct = clipTargetPct(avgAbsMove);

      const formattedMom = `${momentumPct >= 0 ? '+' : ''}${momentumPct.toFixed(1)}%`;

      if (ma5 > ma20 && maSpreadPct >= 0.25 && momentumPct >= 0.5) {
        return {
          stock: sym,
          direction: 'UP',
          targetPct,
          reason: `5d MA above 20d MA, ${formattedMom} momentum`,
        };
      }

      if (ma5 < ma20 && maSpreadPct <= -0.25 && momentumPct <= -0.5) {
        return {
          stock: sym,
          direction: 'DOWN',
          targetPct,
          reason: `5d MA below 20d MA, ${formattedMom} momentum`,
        };
      }

      // Weak or conflicting signal -> skip
      return null;
    },
  };
}

/**
 * Baseline 1: Always calls UP with a volatility-scaled target.
 */
export function createAlwaysUpBaseline(): TipsterModel {
  return {
    id: 'baseline-always-up',
    name: 'Always UP',
    isAI: false,
    predict(symbol: string, asOfDate: string, prices: readonly PriceRow[]): ModelCall | null {
      const sym = symbol.trim().toUpperCase();
      const history = filterHistoryUpTo(sym, asOfDate, prices);
      if (history.length === 0) return null;

      const targetPct = clipTargetPct(computeAvgAbsDailyMovePct(history, 10));
      return {
        stock: sym,
        direction: 'UP',
        targetPct,
        reason: 'Baseline: always predicts UP',
      };
    },
  };
}

function hashSeedKey(seed: number, key: string): number {
  let h = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // One round of mulberry32 mixing for uniform bits
  h = (h + 0x6d2b79f5) >>> 0;
  let t = Math.imul(h ^ (h >>> 15), 1 | h);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Baseline 2: Deterministic seeded 50/50 coin flip.
 * Reproducible for a given (seed, asOfDate, symbol) and strictly no look-ahead.
 */
export function createCoinFlipBaseline(seed = 42): TipsterModel {
  return {
    id: 'baseline-coin-flip',
    name: 'Coin flip',
    isAI: false,
    predict(symbol: string, asOfDate: string, prices: readonly PriceRow[]): ModelCall | null {
      const sym = symbol.trim().toUpperCase();
      const history = filterHistoryUpTo(sym, asOfDate, prices);
      if (history.length === 0) return null;

      const u = hashSeedKey(seed, `${asOfDate}:${sym}`);
      const direction: Direction = u >= 0.5 ? 'UP' : 'DOWN';
      const targetPct = clipTargetPct(computeAvgAbsDailyMovePct(history, 10));
      return {
        stock: sym,
        direction,
        targetPct,
        reason: `Baseline: seeded coin flip (${direction})`,
      };
    },
  };
}

export function createDefaultTipsters(seed = 42): TipsterModel[] {
  return [
    createSabitAiModel(),
    createAlwaysUpBaseline(),
    createCoinFlipBaseline(seed),
  ];
}
