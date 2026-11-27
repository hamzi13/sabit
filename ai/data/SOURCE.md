# PSX Historical Data Source (`psx.csv`)

Real daily OHLCV market data fetched directly from the official **Pakistan Stock Exchange (PSX) Data Portal**.

## Source URLs

- Historical data page & monthly OHLCV endpoint: `https://dps.psx.com.pk/historical` (`POST` with `symbol`, `month`, `year`)
- Individual company quote pages (for cross-checking): `https://dps.psx.com.pk/company/<SYMBOL>` (e.g. `https://dps.psx.com.pk/company/OGDC`)

## Fetch Metadata

- **Fetched at:** 2026-11-28 04:20:50 PKT (UTC+05:00)
- **Script:** `ai/scripts/fetchPsx.ts` (`npm run fetch:psx -- --all`)
- **Date range:** `2026-06-08` to `2026-11-27` (120 PSX trading days)
- **Total rows:** 4560
- **Tickers (38):** AIRLINK, ATRL, AVN, BAFL, BAHL, DGKC, EFERT, ENGROH, FCCL, FFC, HBL, HCAR, HUBC, ILP, INDU, KEL, LUCK, MARI, MCB, MEBL, MLCF, NBP, NETSOL, NML, NRL, OGDC, PAEL, PIOC, PPL, PSO, PTC, SAZEW, SEARL, SNGP, SSGC, SYS, TRG, UBL

### Ticker Note (`ENGRO` → `ENGROH`)

- `ENGRO` (Engro Corporation Limited) ceased trading on PSX after `2025-01-03` following its scheme of arrangement / corporate restructuring into **Engro Holdings Limited** (`ENGROH`).
- Because `ENGRO` is delisted, `psx.csv` includes its live PSX successor **`ENGROH`** instead (never invented or filled in), and the tip parser maps `ENGRO` / `Engro` / `Engro Corp` aliases to `ENGROH` with a note.

## Dropped Tickers (3)

Tickers from `ai/src/core/tickers.ts` excluded from `psx.csv` because they are delisted, returned no data, or failed sanity checks:

| Ticker | Reason |
|--------|--------|
| ENGRO | ENGRO was delisted in Jan 2025; using ENGROH (Engro Holdings) |
| POL | POL moved -11.94% from 2026-10-09 (764.29) to 2026-10-12 (673.03), exceeding ±10% without a note. |
| UNITY | UNITY moved +13.02% from 2026-10-12 (7.68) to 2026-10-13 (8.68), exceeding ±10% without a note. |

## Row Count & Gaps per Ticker

| Ticker | Rows | First Date | Last Date | Missing Dates (vs union) |
|--------|-----:|------------|-----------|--------------------------|
| AIRLINK | 120 | 2026-06-08 | 2026-11-27 | None |
| ATRL | 120 | 2026-06-08 | 2026-11-27 | None |
| AVN | 120 | 2026-06-08 | 2026-11-27 | None |
| BAFL | 120 | 2026-06-08 | 2026-11-27 | None |
| BAHL | 120 | 2026-06-08 | 2026-11-27 | None |
| DGKC | 120 | 2026-06-08 | 2026-11-27 | None |
| EFERT | 120 | 2026-06-08 | 2026-11-27 | None |
| ENGROH | 120 | 2026-06-08 | 2026-11-27 | None |
| FCCL | 120 | 2026-06-08 | 2026-11-27 | None |
| FFC | 120 | 2026-06-08 | 2026-11-27 | None |
| HBL | 120 | 2026-06-08 | 2026-11-27 | None |
| HCAR | 120 | 2026-06-08 | 2026-11-27 | None |
| HUBC | 120 | 2026-06-08 | 2026-11-27 | None |
| ILP | 120 | 2026-06-08 | 2026-11-27 | None |
| INDU | 120 | 2026-06-08 | 2026-11-27 | None |
| KEL | 120 | 2026-06-08 | 2026-11-27 | None |
| LUCK | 120 | 2026-06-08 | 2026-11-27 | None |
| MARI | 120 | 2026-06-08 | 2026-11-27 | None |
| MCB | 120 | 2026-06-08 | 2026-11-27 | None |
| MEBL | 120 | 2026-06-08 | 2026-11-27 | None |
| MLCF | 120 | 2026-06-08 | 2026-11-27 | None |
| NBP | 120 | 2026-06-08 | 2026-11-27 | None |
| NETSOL | 120 | 2026-06-08 | 2026-11-27 | None |
| NML | 120 | 2026-06-08 | 2026-11-27 | None |
| NRL | 120 | 2026-06-08 | 2026-11-27 | None |
| OGDC | 120 | 2026-06-08 | 2026-11-27 | None |
| PAEL | 120 | 2026-06-08 | 2026-11-27 | None |
| PIOC | 120 | 2026-06-08 | 2026-11-27 | None |
| PPL | 120 | 2026-06-08 | 2026-11-27 | None |
| PSO | 120 | 2026-06-08 | 2026-11-27 | None |
| PTC | 120 | 2026-06-08 | 2026-11-27 | None |
| SAZEW | 120 | 2026-06-08 | 2026-11-27 | None |
| SEARL | 120 | 2026-06-08 | 2026-11-27 | None |
| SNGP | 120 | 2026-06-08 | 2026-11-27 | None |
| SSGC | 120 | 2026-06-08 | 2026-11-27 | None |
| SYS | 120 | 2026-06-08 | 2026-11-27 | None |
| TRG | 120 | 2026-06-08 | 2026-11-27 | None |
| UBL | 120 | 2026-06-08 | 2026-11-27 | None |

## Daily Move Checks (±10% PSX Circuit Breaker)

- All daily close-to-close moves across all included tickers are within ±10%.

## Random Cross-Check Sample (Verify on PSX Website)

Compare these 3 randomly selected rows against `https://dps.psx.com.pk/historical`:

| Date | Symbol | Open | High | Low | Close (PKR) | Volume |
|------|--------|-----:|-----:|----:|------------:|-------:|
| 2026-08-11 | ENGROH | 281.59 | 281.59 | 276.00 | **276.61** | 1,254,938 |
| 2026-08-12 | SYS | 134.00 | 134.75 | 133.50 | **133.95** | 618,529 |
| 2026-09-16 | FFC | 538.01 | 538.01 | 530.98 | **531.76** | 834,691 |
