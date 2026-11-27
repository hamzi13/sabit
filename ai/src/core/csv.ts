// Pure TypeScript CSV parser for PSX daily price data.
// Expected columns: date,symbol,open,high,low,close,volume

export interface PriceRow {
  date: string; // YYYY-MM-DD
  symbol: string; // Uppercase PSX ticker
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const REQUIRED_COLUMNS = ['date', 'symbol', 'open', 'high', 'low', 'close', 'volume'] as const;

export function parsePriceCsv(csvText: string): PriceRow[] {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  if (lines.length === 0) {
    return [];
  }

  const headerCells = lines[0]!.split(',').map((h) => h.trim().toLowerCase());
  const colIndex = new Map<string, number>();
  headerCells.forEach((col, idx) => colIndex.set(col, idx));

  for (const required of REQUIRED_COLUMNS) {
    if (!colIndex.has(required)) {
      throw new Error(`CSV is missing required column "${required}". Found: ${headerCells.join(', ')}`);
    }
  }

  const dateIdx = colIndex.get('date')!;
  const symbolIdx = colIndex.get('symbol')!;
  const openIdx = colIndex.get('open')!;
  const highIdx = colIndex.get('high')!;
  const lowIdx = colIndex.get('low')!;
  const closeIdx = colIndex.get('close')!;
  const volumeIdx = colIndex.get('volume')!;

  const rows: PriceRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]!;
    const cells = line.split(',').map((c) => c.trim());
    if (cells.length < REQUIRED_COLUMNS.length) {
      throw new Error(`CSV row ${i + 1} has too few columns: "${line}"`);
    }

    const date = cells[dateIdx]!;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error(`CSV row ${i + 1} has invalid date "${date}" (expected YYYY-MM-DD).`);
    }

    const symbol = cells[symbolIdx]!.toUpperCase();
    if (!symbol) {
      throw new Error(`CSV row ${i + 1} has empty symbol.`);
    }

    const open = Number(cells[openIdx]);
    const high = Number(cells[highIdx]);
    const low = Number(cells[lowIdx]);
    const close = Number(cells[closeIdx]);
    const volume = Number(cells[volumeIdx]);

    if (
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      !Number.isFinite(volume) ||
      close <= 0
    ) {
      throw new Error(`CSV row ${i + 1} has invalid numeric values: "${line}"`);
    }

    rows.push({ date, symbol, open, high, low, close, volume });
  }

  rows.sort((a, b) => a.date.localeCompare(b.date) || a.symbol.localeCompare(b.symbol));
  return rows;
}

export function formatPriceCsv(rows: readonly PriceRow[]): string {
  const header = 'date,symbol,open,high,low,close,volume';
  const body = rows.map(
    (r) => `${r.date},${r.symbol},${r.open.toFixed(2)},${r.high.toFixed(2)},${r.low.toFixed(2)},${r.close.toFixed(2)},${Math.round(r.volume)}`,
  );
  return [header, ...body].join('\n') + '\n';
}
