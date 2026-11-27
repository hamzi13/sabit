import { PSX_HOLIDAYS, nextTradingDay, pktCloseIso } from './calendar.js';
import type { PriceRow } from './csv.js';
import { createDefaultTipsters, type TipsterModel } from './model.js';
import type { Direction } from './parseRules.js';
import { buildPriceIndex, scoreCall, type ScoreStatus } from './scoring.js';

export type SimulationEventType = 'SEALED' | 'REVEALED' | 'SCORED';

/** Original 10 blue-chip PSX tickers used as the default simulation basket. */
export const DEFAULT_SIM_TICKERS: readonly string[] = [
  'ENGROH',
  'FFC',
  'HBL',
  'HUBC',
  'LUCK',
  'MARI',
  'MCB',
  'OGDC',
  'PPL',
  'UBL',
] as const;

export interface SimulationEvent {
  id: string;
  dayIndex: number;
  date: string;
  revealDate: string;
  type: SimulationEventType;
  tipsterId: string;
  tipsterName: string;
  isAI: boolean;
  stock: string;
  direction: Direction;
  targetPct: number;
  reason: string;
  sealedAt: string;
  deadline: string;
  result?: ScoreStatus;
  startClose?: number | null;
  endClose?: number | null;
  movePct?: number | null;
}

export interface LeaderboardEntry {
  tipsterId: string;
  tipsterName: string;
  isAI: boolean;
  calls: number;
  correct: number;
  wrong: number;
  pending: number;
  accuracy: number; // 0–100 rounded to 1 decimal
}

export interface SimulationDay {
  dayIndex: number;
  date: string;
  events: SimulationEvent[];
  leaderboard: LeaderboardEntry[];
}

export interface SimulationOptions {
  prices: readonly PriceRow[];
  symbols: readonly string[];
  startDate: string;
  days: number;
  seed?: number;
  tipsters?: readonly TipsterModel[];
  holidays?: ReadonlySet<string>;
}

export interface SimulationOutput {
  symbols: string[];
  startDate: string;
  daysSimulated: number;
  events: SimulationEvent[];
  days: SimulationDay[];
  leaderboard: LeaderboardEntry[];
}

interface Tally {
  calls: number;
  correct: number;
  wrong: number;
  pending: number;
}

function buildLeaderboard(
  tipsters: readonly TipsterModel[],
  tallies: ReadonlyMap<string, Tally>,
): LeaderboardEntry[] {
  return tipsters
    .map((t) => {
      const stats = tallies.get(t.id)!;
      const resolved = stats.correct + stats.wrong;
      const accuracy = resolved === 0 ? 0 : Math.round((stats.correct / resolved) * 1000) / 10;
      return {
        tipsterId: t.id,
        tipsterName: t.name,
        isAI: t.isAI,
        calls: stats.calls,
        correct: stats.correct,
        wrong: stats.wrong,
        pending: stats.pending,
        accuracy,
      };
    })
    .sort(
      (a, b) =>
        b.accuracy - a.accuracy ||
        b.correct - a.correct ||
        a.tipsterName.localeCompare(b.tipsterName),
    );
}

/**
 * Pure, deterministic replay engine on PSX daily price rows.
 * For each simulated trading day:
 *   1. Each tipster makes at most one call per stock using ONLY prices <= that day (SEALED).
 *   2. The call's deadline is the next trading day's close (15:30 PKT).
 *   3. The call is revealed (REVEALED) and scored via scoreCall() (SCORED).
 */
export function runSimulation(options: SimulationOptions): SimulationOutput {
  const {
    prices,
    startDate,
    days,
    seed = 42,
    holidays = PSX_HOLIDAYS,
  } = options;

  const symbols = Array.from(
    new Set(options.symbols.map((s) => s.trim().toUpperCase()).filter(Boolean)),
  );
  const tipsters = options.tipsters ?? createDefaultTipsters(seed);

  const priceIndex = buildPriceIndex(prices);
  const symbolSet = new Set(symbols);

  // Collect all distinct dates present in prices for the requested symbols
  const dateSet = new Set<string>();
  for (const row of prices) {
    const sym = row.symbol.trim().toUpperCase();
    if (symbolSet.has(sym)) {
      dateSet.add(row.date);
    }
  }
  const allDates = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
  const simDates = allDates.filter((d) => d >= startDate).slice(0, Math.max(0, days));

  const tallies = new Map<string, Tally>(
    tipsters.map((t) => [t.id, { calls: 0, correct: 0, wrong: 0, pending: 0 }]),
  );

  // Maintain per-symbol end-pointer so we slice only <= current day in O(1) amortized
  const symbolPointer = new Map<string, number>(symbols.map((s) => [s, 0]));

  const allEvents: SimulationEvent[] = [];
  const daySnapshots: SimulationDay[] = [];

  for (let dayIdx = 0; dayIdx < simDates.length; dayIdx++) {
    const currentDate = simDates[dayIdx]!;
    // Seal occurs right after market close on currentDate so startClose = currentDate close
    const sealedAt = `${currentDate}T16:00:00+05:00`;
    const revealDate = nextTradingDay(currentDate, holidays);
    const deadline = pktCloseIso(revealDate);

    // Advance per-symbol pointers to include rows up to currentDate (no look-ahead!)
    const historyBySymbol = new Map<string, readonly PriceRow[]>();
    for (const sym of symbols) {
      const fullRows = priceIndex.bySymbol.get(sym) ?? [];
      let ptr = symbolPointer.get(sym) ?? 0;
      while (ptr < fullRows.length && fullRows[ptr]!.date <= currentDate) {
        ptr += 1;
      }
      symbolPointer.set(sym, ptr);
      historyBySymbol.set(sym, fullRows.slice(0, ptr));
    }

    const dayEvents: SimulationEvent[] = [];

    for (const tipster of tipsters) {
      const stats = tallies.get(tipster.id)!;

      for (const sym of symbols) {
        const symHistory = historyBySymbol.get(sym) ?? [];
        const call = tipster.predict(sym, currentDate, symHistory);
        if (!call) continue;

        const baseId = `${currentDate}-${tipster.id}-${sym}`;
        const common = {
          dayIndex: dayIdx + 1,
          date: currentDate,
          revealDate,
          tipsterId: tipster.id,
          tipsterName: tipster.name,
          isAI: tipster.isAI,
          stock: call.stock,
          direction: call.direction,
          targetPct: call.targetPct,
          reason: call.reason,
          sealedAt,
          deadline,
        };

        dayEvents.push({
          id: `${baseId}-sealed`,
          type: 'SEALED',
          ...common,
        });

        dayEvents.push({
          id: `${baseId}-revealed`,
          type: 'REVEALED',
          ...common,
        });

        const score = scoreCall(
          {
            stock: call.stock,
            direction: call.direction,
            targetPct: call.targetPct,
            sealedAt,
            deadline,
          },
          priceIndex,
          holidays,
        );

        stats.calls += 1;
        if (score.result === 'CORRECT') stats.correct += 1;
        else if (score.result === 'WRONG') stats.wrong += 1;
        else if (score.result === 'PENDING') stats.pending += 1;

        dayEvents.push({
          id: `${baseId}-scored`,
          type: 'SCORED',
          ...common,
          result: score.result,
          startClose: score.startClose,
          endClose: score.endClose,
          movePct: score.movePct,
        });
      }
    }

    allEvents.push(...dayEvents);
    daySnapshots.push({
      dayIndex: dayIdx + 1,
      date: currentDate,
      events: dayEvents,
      leaderboard: buildLeaderboard(tipsters, tallies),
    });
  }

  return {
    symbols,
    startDate: simDates[0] ?? startDate,
    daysSimulated: simDates.length,
    events: allEvents,
    days: daySnapshots,
    leaderboard: buildLeaderboard(tipsters, tallies),
  };
}
