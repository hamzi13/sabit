import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nextTradingDay } from '../src/core/calendar.js';
import type { PriceRow } from '../src/core/csv.js';
import { parsePsxHistoricalHtml, validatePsxRows } from '../src/server/psxValidate.js';

function makeValidRows(symbol: string, count = 65, startDate = '2026-06-01'): PriceRow[] {
  const rows: PriceRow[] = [];
  let date = startDate;
  let price = 200;
  for (let i = 0; i < count; i++) {
    if (i > 0) date = nextTradingDay(date);
    price = Math.round((price * (i % 2 === 0 ? 1.01 : 0.995)) * 100) / 100;
    rows.push({
      date,
      symbol,
      open: price,
      high: Math.round(price * 1.01 * 100) / 100,
      low: Math.round(price * 0.99 * 100) / 100,
      close: price,
      volume: 1_000_000,
    });
  }
  return rows;
}

describe('PSX CSV sanity checks (psxValidate.ts)', () => {
  it('passes valid multi-ticker PSX OHLCV data with >= 60 trading days', () => {
    const rows = [...makeValidRows('OGDC', 65), ...makeValidRows('HBL', 65)];
    const summary = validatePsxRows(rows);
    assert.deepEqual(summary.tickers, ['HBL', 'OGDC']);
    assert.equal(summary.totalRows, 130);
    assert.equal(summary.largeMoves.length, 0);
  });

  it('fails loudly when close <= 0', () => {
    const rows = makeValidRows('OGDC', 65);
    rows[10] = { ...rows[10]!, close: 0 };
    assert.throws(() => validatePsxRows(rows), /non-positive or invalid OHLCV/i);
  });

  it('fails loudly on duplicate (date, symbol)', () => {
    const rows = makeValidRows('OGDC', 65);
    rows.push({ ...rows[5]! });
    assert.throws(() => validatePsxRows(rows), /duplicate \(date, symbol\)/i);
  });

  it('fails loudly on weekend dates (Saturday or Sunday)', () => {
    const rows = makeValidRows('OGDC', 65);
    // 2026-11-28 is a Saturday
    rows.push({
      date: '2026-11-28',
      symbol: 'OGDC',
      open: 310,
      high: 312,
      low: 309,
      close: 311,
      volume: 500_000,
    });
    assert.throws(() => validatePsxRows(rows), /weekend date/i);
  });

  it('fails loudly on daily move above ±10% without a note, and passes when explicitly noted', () => {
    const rows = makeValidRows('OGDC', 65);
    const prev = rows[20]!;
    const target = rows[21]!;
    const spikedClose = Math.round(prev.close * 1.15 * 100) / 100;
    rows[21] = {
      ...target,
      open: spikedClose,
      high: spikedClose,
      low: spikedClose,
      close: spikedClose,
    };

    assert.throws(() => validatePsxRows(rows), /exceeding ±10% without a note/i);

    const noted = new Map<string, string>([
      [`OGDC:${target.date}`, 'Verified corporate action adjustment'],
    ]);
    // Adjust subsequent day close so the next day doesn't also jump >10%
    for (let i = 22; i < rows.length; i++) {
      rows[i] = {
        ...rows[i]!,
        open: spikedClose,
        high: spikedClose,
        low: spikedClose,
        close: spikedClose,
      };
    }
    const summary = validatePsxRows(rows, { notedLargeMoves: noted });
    assert.equal(summary.largeMoves.length, 1);
    assert.equal(summary.largeMoves[0]!.symbol, 'OGDC');
    assert.equal(summary.largeMoves[0]!.note, 'Verified corporate action adjustment');
  });

  it('allows exact ±10% PSX circuit-breaker locks rounded to 0.01 PKR tick', () => {
    const rows = makeValidRows('TRG', 65);
    // Simulate 52.47 -> 57.72 (+10.0057% due to 0.01 PKR tick rounding on +10% upper cap)
    for (let i = 0; i < 20; i++) {
      rows[i] = { ...rows[i]!, open: 52.47, high: 52.47, low: 52.47, close: 52.47 };
    }
    for (let i = 20; i < rows.length; i++) {
      rows[i] = { ...rows[i]!, open: 57.72, high: 57.72, low: 57.72, close: 57.72 };
    }
    const summary = validatePsxRows(rows);
    assert.equal(summary.tickers.length, 1);
    assert.equal(summary.largeMoves.length, 0);
  });

  it('fails loudly when a ticker has fewer than 60 trading days', () => {
    const rows = makeValidRows('OGDC', 59);
    assert.throws(() => validatePsxRows(rows), /only 59 trading days/i);
  });

  it('fails loudly on an unknown ticker not registered in tickers.ts', () => {
    const rows = makeValidRows('FAKECO', 65);
    assert.throws(() => validatePsxRows(rows), /unknown ticker/i);
  });

  it('parses dps.psx.com.pk POST /historical HTML rows accurately', () => {
    const sampleHtml = `
      <table class="tbl" id="historicalTable">
        <tbody class="tbl__body">
          <tr>
            <td data-order="1795777200">Nov 27, 2026</td>
            <td class="right">310.38</td>
            <td class="right">311.55</td>
            <td class="right">309.05</td>
            <td class="right">310.02</td>
            <td class="right">1,209,498</td>
          </tr>
        </tbody>
      </table>
    `;
    const parsed = parsePsxHistoricalHtml(sampleHtml, 'OGDC');
    assert.equal(parsed.length, 1);
    assert.deepEqual(parsed[0], {
      date: '2026-11-27',
      symbol: 'OGDC',
      open: 310.38,
      high: 311.55,
      low: 309.05,
      close: 310.02,
      volume: 1209498,
    });
  });
});
