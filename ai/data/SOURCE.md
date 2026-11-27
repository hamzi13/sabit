# PSX Historical Data Source (`psx.csv`)

Real daily OHLCV market data fetched directly from the official **Pakistan Stock Exchange (PSX) Data Portal**.

## Source URLs

- Historical data page & monthly OHLCV endpoint: `https://dps.psx.com.pk/historical` (`POST` with `symbol`, `month`, `year`)
- Individual company quote pages (for cross-checking): `https://dps.psx.com.pk/company/<SYMBOL>` (e.g. `https://dps.psx.com.pk/company/OGDC`)

## Fetch Metadata

- **Fetched at:** 2026-11-28 02:21:22 PKT (UTC+05:00)
- **Script:** `ai/scripts/fetchPsx.ts` (`npm run fetch:psx`)
- **Date range:** `2026-06-08` to `2026-11-27` (120 PSX trading days)
- **Total rows:** 1200
- **Tickers (10):** ENGROH, FFC, HBL, HUBC, LUCK, MARI, MCB, OGDC, PPL, UBL

### Ticker Note (`ENGRO` → `ENGROH`)

- `ENGRO` (Engro Corporation Limited) ceased trading on PSX after `2025-01-03` following its scheme of arrangement / corporate restructuring into **Engro Holdings Limited** (`ENGROH`).
- Because `ENGRO` has zero trading days in the 2026 window, `psx.csv` includes its live PSX successor **`ENGROH`** instead (never invented or filled in).

## Row Count & Gaps per Ticker

| Ticker | Rows | First Date | Last Date | Missing Dates (vs union) |
|--------|-----:|------------|-----------|--------------------------|
| ENGROH | 120 | 2026-06-08 | 2026-11-27 | None |
| FFC | 120 | 2026-06-08 | 2026-11-27 | None |
| HBL | 120 | 2026-06-08 | 2026-11-27 | None |
| HUBC | 120 | 2026-06-08 | 2026-11-27 | None |
| LUCK | 120 | 2026-06-08 | 2026-11-27 | None |
| MARI | 120 | 2026-06-08 | 2026-11-27 | None |
| MCB | 120 | 2026-06-08 | 2026-11-27 | None |
| OGDC | 120 | 2026-06-08 | 2026-11-27 | None |
| PPL | 120 | 2026-06-08 | 2026-11-27 | None |
| UBL | 120 | 2026-06-08 | 2026-11-27 | None |

## Daily Move Checks (±10% PSX Circuit Breaker)

- All daily close-to-close moves across all tickers are within ±10%.

## Random Cross-Check Sample (Verify on PSX Website)

Compare these 3 randomly selected rows against `https://dps.psx.com.pk/historical`:

| Date | Symbol | Open | High | Low | Close (PKR) | Volume |
|------|--------|-----:|-----:|----:|------------:|-------:|
| 2026-07-01 | HBL | 293.00 | 309.10 | 292.80 | **307.45** | 6,871,016 |
| 2026-07-07 | PPL | 253.00 | 253.49 | 246.10 | **246.82** | 4,786,860 |
| 2026-10-16 | MARI | 631.68 | 636.00 | 629.00 | **630.73** | 265,165 |
