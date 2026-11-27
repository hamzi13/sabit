import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nextTradingDay } from '../src/core/calendar.js';
import type { PriceRow } from '../src/core/csv.js';
import {
  createAlwaysUpBaseline,
  createCoinFlipBaseline,
  createSabitAiModel,
} from '../src/core/model.js';

function makeSeries(symbol: string, closes: number[], startDate = '2026-07-01'): PriceRow[] {
  const rows: PriceRow[] = [];
  let date = startDate;
  for (let i = 0; i < closes.length; i++) {
    if (i > 0) date = nextTradingDay(date);
    const c = closes[i]!;
    rows.push({
      date,
      symbol,
      open: c,
      high: c * 1.01,
      low: c * 0.99,
      close: c,
      volume: 500_000,
    });
  }
  return rows;
}

describe('AI tipster + baselines (model.ts)', () => {
  it('enforces strict no-look-ahead: mutating prices after day N does not change day N call', () => {
    // 25-day uptrend followed by 10 future days
    const baseCloses = Array.from({ length: 35 }, (_, i) => 100 + i * 1.5);
    const basePrices = makeSeries('OGDC', baseCloses);
    const dayN = basePrices[24]!.date;

    // Wildly alter all prices strictly after day N (massive crash & spike)
    const mutatedPrices = basePrices.map((r) =>
      r.date > dayN ? { ...r, open: 1, high: 9999, low: 1, close: 5 } : { ...r },
    );

    const models = [
      createSabitAiModel(),
      createAlwaysUpBaseline(),
      createCoinFlipBaseline(42),
    ];

    for (const model of models) {
      const before = model.predict('OGDC', dayN, basePrices);
      const after = model.predict('OGDC', dayN, mutatedPrices);
      assert.deepEqual(after, before, `Look-ahead leak detected in ${model.name}`);
      assert.notEqual(before, null, `Expected ${model.name} to make a call on strong trend`);
    }
  });

  it('Sabit AI produces an explainable UP call on uptrend and DOWN call on downtrend', () => {
    const ai = createSabitAiModel();

    const upPrices = makeSeries(
      'OGDC',
      Array.from({ length: 25 }, (_, i) => 100 + i * 2),
    );
    const upCall = ai.predict('OGDC', upPrices[upPrices.length - 1]!.date, upPrices);
    assert.ok(upCall !== null);
    assert.equal(upCall.direction, 'UP');
    assert.ok(upCall.targetPct >= 0.5 && upCall.targetPct <= 5.0);
    assert.ok(upCall.reason.includes('5d MA above 20d MA'));

    const downPrices = makeSeries(
      'LUCK',
      Array.from({ length: 25 }, (_, i) => 200 - i * 3),
    );
    const downCall = ai.predict('LUCK', downPrices[downPrices.length - 1]!.date, downPrices);
    assert.ok(downCall !== null);
    assert.equal(downCall.direction, 'DOWN');
    assert.ok(downCall.targetPct >= 0.5 && downCall.targetPct <= 5.0);
    assert.ok(downCall.reason.includes('5d MA below 20d MA'));
  });

  it('Sabit AI skips (returns null) when signal is weak/flat or history < 20 days', () => {
    const ai = createSabitAiModel();

    const flatPrices = makeSeries('HBL', Array.from({ length: 25 }, () => 150));
    assert.equal(ai.predict('HBL', flatPrices[flatPrices.length - 1]!.date, flatPrices), null);

    const shortPrices = makeSeries('HBL', Array.from({ length: 10 }, (_, i) => 100 + i * 5));
    assert.equal(ai.predict('HBL', shortPrices[shortPrices.length - 1]!.date, shortPrices), null);
  });

  it('Coin flip baseline is reproducible with the same seed', () => {
    const prices = makeSeries('PPL', Array.from({ length: 25 }, (_, i) => 120 + i));
    const date = prices[24]!.date;
    const coinA = createCoinFlipBaseline(1234);
    const coinB = createCoinFlipBaseline(1234);
    assert.deepEqual(coinA.predict('PPL', date, prices), coinB.predict('PPL', date, prices));
  });
});
