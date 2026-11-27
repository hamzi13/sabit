# PSX Price Data Format

This folder holds daily OHLCV price CSVs for the Sabit scoring and simulation engines.

## Expected CSV Format

UTF-8 CSV with a header row (column order is flexible; header names are case-insensitive):

```csv
date,symbol,open,high,low,close,volume
2026-07-01,OGDC,185.00,189.40,183.20,187.80,4521000
2026-07-01,LUCK,910.00,925.00,905.50,921.25,812400
```

| Column | Type | Description |
|--------|------|-------------|
| `date` | `YYYY-MM-DD` | PSX trading date in PKT |
| `symbol` | string | Uppercase PSX ticker (e.g. `OGDC`, `LUCK`, `ENGRO`) |
| `open` | number | Daily open price (PKR) |
| `high` | number | Daily high price (PKR) |
| `low` | number | Daily low price (PKR) |
| `close` | number | Daily close price (PKR), must be `> 0` |
| `volume` | integer | Traded share volume |

Blank lines and lines starting with `#` are ignored by `src/core/csv.ts`.

## Files

- **`sample_synthetic.csv`** — **SYNTHETIC TEST DATA ONLY.** Generated via a deterministic seeded random walk across 10 PSX tickers and 70 trading days. These are **NOT** real PSX market prices; they exist solely for automated tests and local CLI smoke testing.
- **`psx.csv`** (dropped in later) — Real historical PSX daily data to be supplied by the team for live demos and evaluation.
