import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { PriceRow } from '../src/core/csv.js';
import { scoreCall } from '../src/core/scoring.js';

function row(date: string, symbol: string, close: number): PriceRow {
  return { date, symbol, open: close, high: close, low: close, close, volume: 100_000 };
}

const PRICES: PriceRow[] = [
  // Thu 2026-11-26, Fri 2026-11-27, Mon 2026-11-30, Tue 2026-12-01
  row('2026-11-26', 'OGDC', 100),
  row('2026-11-27', 'OGDC', 106), // +6% vs Thu
  row('2026-11-30', 'OGDC', 108), // +8% vs Thu, +1.8868% vs Fri
  row('2026-12-01', 'OGDC', 102), // -5.5556% vs Mon

  row('2026-11-26', 'HBL', 200),
  row('2026-11-27', 'HBL', 206), // +3% vs Thu (wrong for DOWN)
  row('2026-11-30', 'HBL', 190), // -7.767% vs Fri (correct for DOWN 5%)
];

describe('Scoring engine (scoreCall)', () => {
  it('scores a correct UP call', () => {
    // Sealed Fri 10:00 PKT -> startClose = Thu 2026-11-26 (100); deadline Fri 15:30 -> endClose = Fri (106)
    const score = scoreCall(
      {
        stock: 'OGDC',
        direction: 'UP',
        targetPct: 5,
        sealedAt: '2026-11-27T10:00:00+05:00',
        deadline: '2026-11-27T15:30:00+05:00',
      },
      PRICES,
    );
    assert.equal(score.result, 'CORRECT');
    assert.equal(score.startClose, 100);
    assert.equal(score.endClose, 106);
    assert.equal(score.movePct, 6);
  });

  it('scores a wrong DOWN call (price moved UP)', () => {
    const score = scoreCall(
      {
        stock: 'HBL',
        direction: 'DOWN',
        targetPct: 2,
        sealedAt: '2026-11-27T10:00:00+05:00',
        deadline: '2026-11-27T15:30:00+05:00',
      },
      PRICES,
    );
    assert.equal(score.result, 'WRONG');
    assert.equal(score.startClose, 200);
    assert.equal(score.endClose, 206);
    assert.equal(score.movePct, 3);
  });

  it('scores a correct DOWN call', () => {
    // Sealed Fri 16:00 PKT (after Fri close) -> startClose = Fri (206); deadline Mon -> endClose = Mon (190)
    const score = scoreCall(
      {
        stock: 'HBL',
        direction: 'DOWN',
        targetPct: 5,
        sealedAt: '2026-11-27T16:00:00+05:00',
        deadline: '2026-11-30T15:30:00+05:00',
      },
      PRICES,
    );
    assert.equal(score.result, 'CORRECT');
    assert.equal(score.startClose, 206);
    assert.equal(score.endClose, 190);
    assert.ok(score.movePct !== null && score.movePct < -7);
  });

  it('scores move in right direction but smaller than target as WRONG', () => {
    // Sealed Fri 16:00 -> startClose = Fri (106); deadline Mon -> endClose = Mon (108), +1.8868% < 5%
    const score = scoreCall(
      {
        stock: 'OGDC',
        direction: 'UP',
        targetPct: 5,
        sealedAt: '2026-11-27T16:00:00+05:00',
        deadline: '2026-11-30T15:30:00+05:00',
      },
      PRICES,
    );
    assert.equal(score.result, 'WRONG');
    assert.equal(score.startClose, 106);
    assert.equal(score.endClose, 108);
    assert.ok(score.movePct !== null && score.movePct > 1.8 && score.movePct < 2.0);
  });

  it('rolls a weekend deadline forward to the next trading day (Monday)', () => {
    // Sealed Fri 10:00 -> startClose = Thu (100); deadline Saturday 2026-11-28 -> rolls to Mon 2026-11-30 (108)
    const score = scoreCall(
      {
        stock: 'OGDC',
        direction: 'UP',
        targetPct: 7,
        sealedAt: '2026-11-27T10:00:00+05:00',
        deadline: '2026-11-28T15:30:00+05:00',
      },
      PRICES,
    );
    assert.equal(score.result, 'CORRECT');
    assert.equal(score.startClose, 100);
    assert.equal(score.endClose, 108);
    assert.equal(score.movePct, 8);
  });

  it('returns PENDING when end price is not available yet', () => {
    const score = scoreCall(
      {
        stock: 'OGDC',
        direction: 'UP',
        targetPct: 3,
        sealedAt: '2026-12-01T16:00:00+05:00',
        deadline: '2026-12-02T15:30:00+05:00',
      },
      PRICES,
    );
    assert.equal(score.result, 'PENDING');
    assert.equal(score.startClose, 102);
    assert.equal(score.endClose, null);
    assert.equal(score.movePct, null);
  });

  it('returns DEMO for a 2-minute call (deadline < 10 minutes after sealing)', () => {
    const score = scoreCall(
      {
        stock: 'OGDC',
        direction: 'UP',
        targetPct: 5,
        sealedAt: '2026-11-27T10:00:00+05:00',
        deadline: '2026-11-27T10:02:00+05:00',
      },
      PRICES,
    );
    assert.equal(score.result, 'DEMO');
    assert.equal(score.startClose, null);
    assert.equal(score.endClose, null);
    assert.equal(score.movePct, null);
  });

  it('returns NO_DATA when no price data exists for the stock', () => {
    const score = scoreCall(
      {
        stock: 'LUCK',
        direction: 'UP',
        targetPct: 3,
        sealedAt: '2026-11-27T10:00:00+05:00',
        deadline: '2026-11-30T15:30:00+05:00',
      },
      PRICES,
    );
    assert.equal(score.result, 'NO_DATA');
    assert.equal(score.startClose, null);
    assert.equal(score.endClose, null);
    assert.equal(score.movePct, null);
  });

  it('1. rolls a listed PSX holiday deadline forward to the next trading day close', () => {
    // 2026-08-14 is Independence Day (listed PSX holiday, Friday) -> rolls to Mon 2026-08-17
    const holidayPrices: PriceRow[] = [
      row('2026-08-13', 'OGDC', 100),
      row('2026-08-17', 'OGDC', 105),
      row('2026-08-13', 'HBL', 200),
      row('2026-08-17', 'HBL', 204),
    ];
    const score = scoreCall(
      {
        stock: 'OGDC',
        direction: 'UP',
        targetPct: 4,
        sealedAt: '2026-08-13T16:00:00+05:00',
        deadline: '2026-08-14T15:30:00+05:00',
      },
      holidayPrices,
    );
    assert.equal(score.result, 'CORRECT');
    assert.equal(score.startClose, 100);
    assert.equal(score.endClose, 105);
    assert.equal(score.movePct, 5);
  });

  it('2. returns PENDING when deadline day is later than the latest date in the dataset', () => {
    const score = scoreCall(
      {
        stock: 'HBL',
        direction: 'UP',
        targetPct: 2,
        sealedAt: '2026-11-30T16:00:00+05:00',
        deadline: '2026-12-03T15:30:00+05:00',
      },
      PRICES,
    );
    assert.equal(score.result, 'PENDING');
    assert.equal(score.startClose, 190);
    assert.equal(score.endClose, null);
    assert.equal(score.movePct, null);
  });

  it('3. returns NO_DATA (never a later close) when other tickers traded on deadline day but this stock did not', () => {
    // Market traded on Mon 2026-11-30 (OGDC has a quote) and Tue 2026-12-01 (both have quotes),
    // but HBL did NOT trade on 2026-11-30 (suspended / zero trades).
    const gapPrices: PriceRow[] = [
      row('2026-11-27', 'OGDC', 100),
      row('2026-11-30', 'OGDC', 105),
      row('2026-12-01', 'OGDC', 106),
      row('2026-11-27', 'HBL', 200),
      // HBL missing on 2026-11-30!
      row('2026-12-01', 'HBL', 220), // +10% later close that MUST NOT be used
    ];

    const score = scoreCall(
      {
        stock: 'HBL',
        direction: 'UP',
        targetPct: 5,
        sealedAt: '2026-11-27T16:00:00+05:00',
        deadline: '2026-11-30T15:30:00+05:00',
      },
      gapPrices,
    );
    assert.equal(score.result, 'NO_DATA');
    assert.equal(score.startClose, 200);
    assert.equal(score.endClose, null);
    assert.equal(score.movePct, null);

    // Also verify passing all tickers' dates via the optional 4th parameter on a single-stock slice
    const hblOnly = gapPrices.filter((r) => r.symbol === 'HBL');
    const allDates = ['2026-11-27', '2026-11-30', '2026-12-01'];
    const scoreWithParam = scoreCall(
      {
        stock: 'HBL',
        direction: 'UP',
        targetPct: 5,
        sealedAt: '2026-11-27T16:00:00+05:00',
        deadline: '2026-11-30T15:30:00+05:00',
      },
      hblOnly,
      undefined,
      allDates,
    );
    assert.equal(scoreWithParam.result, 'NO_DATA');
    assert.equal(scoreWithParam.endClose, null);
  });

  it('4. treats a deadline day with NO quotes for ANY ticker (when later dates exist) as an unlisted market holiday and uses the next trading day close', () => {
    // Suppose Wed 2026-06-17 was an unlisted lunar holiday (e.g. Eid): NO ticker has a quote on 2026-06-17,
    // and both tickers resume trading on Thu 2026-06-18.
    const unlistedHolidayPrices: PriceRow[] = [
      row('2026-06-16', 'OGDC', 100),
      row('2026-06-18', 'OGDC', 106),
      row('2026-06-16', 'HBL', 200),
      row('2026-06-18', 'HBL', 210),
    ];

    const score = scoreCall(
      {
        stock: 'OGDC',
        direction: 'UP',
        targetPct: 5,
        sealedAt: '2026-06-16T16:00:00+05:00',
        deadline: '2026-06-17T15:30:00+05:00',
      },
      unlistedHolidayPrices,
    );
    assert.equal(score.result, 'CORRECT');
    assert.equal(score.startClose, 100);
    assert.equal(score.endClose, 106);
    assert.equal(score.movePct, 6);
  });
});
