import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parsePriceCsv } from '../src/core/csv.js';
import { DEFAULT_SIM_TICKERS, runSimulation } from '../src/core/simulate.js';

const syntheticPath = resolve(process.cwd(), 'data/sample_synthetic.csv');
const syntheticCsv = readFileSync(syntheticPath, 'utf8');
const syntheticRows = parsePriceCsv(syntheticCsv);
const syntheticSymbols = Array.from(new Set(syntheticRows.map((r) => r.symbol))).sort();
const syntheticDates = Array.from(new Set(syntheticRows.map((r) => r.date))).sort();

describe('Simulation engine (simulate.ts)', () => {
  it('loads the synthetic test dataset cleanly (~10 tickers x 70 trading days)', () => {
    assert.equal(syntheticSymbols.length, 10);
    assert.equal(syntheticDates.length, 70);
    assert.equal(syntheticRows.length, 700);
  });

  it('is 100% deterministic: same input -> identical output', () => {
    const startDate = syntheticDates[20]!;
    const run1 = runSimulation({
      prices: syntheticRows,
      symbols: syntheticSymbols,
      startDate,
      days: 15,
      seed: 42,
    });
    const run2 = runSimulation({
      prices: syntheticRows,
      symbols: syntheticSymbols,
      startDate,
      days: 15,
      seed: 42,
    });

    assert.deepEqual(run1, run2);
  });

  it('completes a 30-day run on sample_synthetic.csv in under 1 second', () => {
    const startDate = syntheticDates[20]!;
    const t0 = performance.now();
    const output = runSimulation({
      prices: syntheticRows,
      symbols: syntheticSymbols,
      startDate,
      days: 30,
      seed: 42,
    });
    const elapsedMs = performance.now() - t0;

    assert.ok(elapsedMs < 1000, `Expected < 1000ms, took ${elapsedMs.toFixed(1)}ms`);
    assert.equal(output.daysSimulated, 30);
    assert.equal(output.days.length, 30);
    assert.equal(output.leaderboard.length, 3);

    const names = new Set(output.leaderboard.map((e) => e.tipsterName));
    assert.ok(names.has('Sabit AI'));
    assert.ok(names.has('Always UP'));
    assert.ok(names.has('Coin flip'));

    // Every call emits SEALED -> REVEALED -> SCORED
    const sealedCount = output.events.filter((e) => e.type === 'SEALED').length;
    const revealedCount = output.events.filter((e) => e.type === 'REVEALED').length;
    const scoredCount = output.events.filter((e) => e.type === 'SCORED').length;
    assert.ok(sealedCount > 0);
    assert.equal(sealedCount, revealedCount);
    assert.equal(sealedCount, scoredCount);

    // Sabit AI should make selective calls (fewer than 30 * 10 = 300) and > 0
    const aiEntry = output.leaderboard.find((e) => e.tipsterName === 'Sabit AI')!;
    const alwaysUpEntry = output.leaderboard.find((e) => e.tipsterName === 'Always UP')!;
    assert.ok(aiEntry.calls > 0 && aiEntry.calls < alwaysUpEntry.calls);
    assert.equal(alwaysUpEntry.calls, 300);
    assert.equal(aiEntry.correct + aiEntry.wrong + aiEntry.pending, aiEntry.calls);
  });

  it('exports DEFAULT_SIM_TICKERS with the original 10 blue-chip PSX tickers', () => {
    assert.deepEqual(DEFAULT_SIM_TICKERS, [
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
    ]);
  });
});
