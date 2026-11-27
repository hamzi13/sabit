import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nextTradingDay } from '../src/core/calendar.js';
import type { PriceRow } from '../src/core/csv.js';
import { runIncrementalPsxFetch } from '../src/server/psxFetch.js';

function makeTradingDates(startDate: string, count: number): string[] {
  const dates: string[] = [];
  let cursor = startDate;
  for (let i = 0; i < count; i++) {
    if (i > 0) cursor = nextTradingDay(cursor);
    dates.push(cursor);
  }
  return dates;
}

function makeRowsForDates(symbol: string, dates: readonly string[], basePrice = 200): PriceRow[] {
  let price = basePrice;
  return dates.map((date, i) => {
    price = Math.round(price * (i % 2 === 0 ? 1.008 : 0.994) * 100) / 100;
    return {
      date,
      symbol,
      open: price,
      high: Math.round(price * 1.01 * 100) / 100,
      low: Math.round(price * 0.99 * 100) / 100,
      close: price,
      volume: 500_000 + i * 1_000,
    };
  });
}

function mockPortalByMonth(rowsBySymbol: Record<string, PriceRow[]>) {
  const calls: Array<{ symbol: string; year: number; month: number }> = [];
  const fetchMonth = async (symbol: string, year: number, month: number): Promise<PriceRow[]> => {
    calls.push({ symbol, year, month });
    const ym = `${year}-${String(month).padStart(2, '0')}`;
    const all = rowsBySymbol[symbol] ?? [];
    return all.filter((r) => r.date.startsWith(ym));
  };
  return { calls, fetchMonth };
}

describe('Incremental PSX fetcher (psxFetch.ts)', () => {
  const allDates = makeTradingDates('2026-06-08', 70);
  const latestDate = allDates[allDates.length - 1]!; // ~Sep 2026

  it('skip when up to date: makes zero requests and preserves existing rows identically', async () => {
    const existingOgdc = makeRowsForDates('OGDC', allDates, 300);
    const existingHbl = makeRowsForDates('HBL', allDates, 280);
    const existing = [...existingOgdc, ...existingHbl];

    const { calls, fetchMonth } = mockPortalByMonth({
      OGDC: existingOgdc,
      HBL: existingHbl,
    });

    const result = await runIncrementalPsxFetch({
      targetTickers: ['OGDC', 'HBL'],
      existingRows: existing,
      latestTradingDate: latestDate,
      fetchMonth,
      delayMs: 0,
    });

    assert.equal(result.requestsMade, 0);
    assert.equal(calls.length, 0);
    assert.deepEqual(result.skipped, ['HBL', 'OGDC']);
    assert.deepEqual(result.updated, []);
    assert.deepEqual(result.newlyFetched, []);
    assert.deepEqual(result.dropped, []);
    assert.equal(result.rows.length, existing.length);
  });

  it('append only missing days: fetches only missing months and appends only newer rows', async () => {
    const fullOgdc = makeRowsForDates('OGDC', allDates, 300);
    // Cache has all dates except the last 3 trading days
    const partialOgdc = fullOgdc.slice(0, -3);
    const lastCachedDate = partialOgdc[partialOgdc.length - 1]!.date;

    const { calls, fetchMonth } = mockPortalByMonth({ OGDC: fullOgdc });

    const result = await runIncrementalPsxFetch({
      targetTickers: ['OGDC'],
      existingRows: partialOgdc,
      latestTradingDate: latestDate,
      fetchMonth,
      delayMs: 0,
    });

    // Should ONLY fetch the month(s) covering the missing 3 days, NOT June/July!
    assert.ok(calls.length >= 1 && calls.length <= 2, `Expected 1-2 month requests, got ${calls.length}`);
    assert.equal(
      calls.some((c) => c.year === 2026 && c.month === 6),
      false,
      'Must not re-fetch June when cache already goes through September',
    );
    assert.deepEqual(result.updated, ['OGDC']);
    assert.equal(result.addedRowsByTicker.OGDC, 3);
    assert.equal(result.rows.length, fullOgdc.length);
    assert.equal(result.rows[result.rows.length - 1]!.date, latestDate);

    // Every previously cached row must remain identical
    const keptExisting = result.rows.filter((r) => r.date <= lastCachedDate);
    assert.deepEqual(keptExisting, partialOgdc);
  });

  it('new ticker gets the full range matching the existing cache start date', async () => {
    const existingOgdc = makeRowsForDates('OGDC', allDates, 300);
    // Give PSO extra earlier dates before 2026-06-08 to verify trimming to existingStartDate
    const extraEarlyPso: PriceRow = {
      date: '2026-06-01',
      symbol: 'PSO',
      open: 150,
      high: 152,
      low: 149,
      close: 151,
      volume: 200_000,
    };
    const fullPso = [extraEarlyPso, ...makeRowsForDates('PSO', allDates, 160)];

    const { calls, fetchMonth } = mockPortalByMonth({
      OGDC: existingOgdc,
      PSO: fullPso,
    });

    const result = await runIncrementalPsxFetch({
      targetTickers: ['OGDC', 'PSO'],
      existingRows: existingOgdc,
      latestTradingDate: latestDate,
      fetchMonth,
      delayMs: 0,
    });

    // OGDC skipped (0 requests), PSO fetched across full range (June..latest month)
    assert.equal(
      calls.some((c) => c.symbol === 'OGDC'),
      false,
      'Complete ticker OGDC must not be re-downloaded',
    );
    assert.ok(calls.filter((c) => c.symbol === 'PSO').length >= 3);
    assert.deepEqual(result.skipped, ['OGDC']);
    assert.deepEqual(result.newlyFetched, ['PSO']);

    const psoRows = result.rows.filter((r) => r.symbol === 'PSO');
    assert.equal(psoRows.length, allDates.length);
    assert.equal(psoRows[0]!.date, allDates[0]);
    assert.equal(psoRows[psoRows.length - 1]!.date, latestDate);
  });

  it('drops delisted, empty, and sanity-failing tickers without failing the whole run', async () => {
    const validOgdc = makeRowsForDates('OGDC', allDates, 300);
    const splitSys = makeRowsForDates('SYS', allDates, 500);
    // Inject a 50% one-day drop (stock split) into SYS
    splitSys[30] = {
      ...splitSys[30]!,
      open: 250,
      high: 255,
      low: 245,
      close: 250,
    };

    const { calls, fetchMonth } = mockPortalByMonth({
      OGDC: validOgdc,
      SYS: splitSys,
      TRG: [], // no data
    });

    const result = await runIncrementalPsxFetch({
      targetTickers: ['ENGRO', 'OGDC', 'SYS', 'TRG'],
      existingRows: validOgdc,
      latestTradingDate: latestDate,
      fetchMonth,
      delayMs: 0,
    });

    // ENGRO is delisted -> zero requests, dropped
    assert.equal(
      calls.some((c) => c.symbol === 'ENGRO'),
      false,
      'Delisted ENGRO should not trigger any HTTP requests',
    );
    assert.deepEqual(result.skipped, ['OGDC']);
    assert.deepEqual(result.summary.tickers, ['OGDC']);

    const droppedMap = new Map(result.dropped.map((d) => [d.symbol, d.reason]));
    assert.ok(droppedMap.has('ENGRO'), 'ENGRO should be dropped');
    assert.ok(droppedMap.has('SYS'), 'SYS (50% jump) should be dropped');
    assert.ok(droppedMap.has('TRG'), 'TRG (no data) should be dropped');
    assert.match(droppedMap.get('SYS')!, /exceeding ±10%/i);
  });
});
