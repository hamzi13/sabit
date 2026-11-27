# Sabit AI Core

Pure TypeScript modules and a tiny serverless/local HTTP endpoint powering **Sabit**'s Pakistan Stock Exchange (PSX) tip parser, off-chain scoring engine, explainable AI tipster, and historical replay simulation.

## Folder layout

- `src/core/` — Pure TypeScript with **no Node-only APIs** (safe to import directly from the Vite frontend later):
  - `tickers.ts` — Valid PSX ticker registry with company names, Roman Urdu aliases, and Urdu-script aliases (e.g. `Lucky` → `LUCK`, `Oil and Gas` → `OGDC`, `او جی ڈی سی` → `OGDC`).
  - `calendar.ts` — PKT (`UTC+05:00`) clock helpers, PSX trading days (Monday–Friday, `09:30–15:30 PKT`), and a fixed public-holiday list.
  - `parseRules.ts` — Deterministic English / Roman Urdu / Urdu-script fallback tip parser and candidate validator.
  - `scoring.ts` — `scoreCall()` implementing Sabit's locked scoring rule.
  - `model.ts` — Explainable **Sabit AI** tipster (5-day vs 20-day moving average + 5-day momentum, strict no-look-ahead) plus **Always UP** and **Coin flip** (seeded) baselines.
  - `csv.ts` — Daily OHLCV CSV parser.
  - `simulate.ts` — Deterministic day-by-day replay engine producing `SEALED` / `REVEALED` / `SCORED` events and a live leaderboard.
- `src/server/` — Server-only code:
  - `gemini.ts` — Structured-output Gemini parser (`@google/genai`, `temperature: 0`, 8s timeout) with strict validation and automatic fallback to `parseRules.ts`. Treats tip text strictly as untrusted data.
  - `psxFetch.ts` — Incremental PSX historical fetch orchestrator (cache reuse, per-ticker fault isolation, full-file validation).
  - `psxValidate.ts` — PSX Data Portal HTML parser and strict OHLCV sanity checks.
  - `devServer.ts` — Local Node HTTP server exposing `POST http://localhost:8787/api/parse`.
  - `simCli.ts` — CLI runner for replaying a CSV and printing the final leaderboard (defaults to the original 10 blue-chip tickers, `DEFAULT_SIM_TICKERS`).
- `api/parse.ts` — Vercel serverless function for `POST /api/parse` (max 500 chars input, CORS for `localhost`, Vercel previews, and `FRONTEND_ORIGIN`).
- `data/` — CSV schema docs ([data/README.md](data/README.md)), real PSX dataset (`psx.csv` + [data/SOURCE.md](data/SOURCE.md), 38 tickers × 120 trading days), and `sample_synthetic.csv` (**SYNTHETIC TEST DATA ONLY**).
- `test/` — `node:test` unit and integration tests (all pass with no API key set).

## Scoring rule (plain English)

1. **Demo calls (`DEMO`)**: If a call's deadline is less than **10 minutes** after it was sealed (e.g. the "+2 min" hackathon demo preset), it is marked `DEMO` and not scored.
2. **Start price**: The closing price of the **last PSX trading day that closed before the call was sealed** (`15:30 PKT`).
3. **End price & edge cases**: The closing price on the **deadline's PSX trading day**, with explicit handling for missing quotes:
   - **Weekend or listed PSX holiday deadline**: rolls forward to the **next trading day's close**.
   - **Deadline day is later than the latest date in the price dataset**: marked **`PENDING`** (market close not in the dataset yet).
   - **Other tickers have quotes on the deadline day, but this stock does not** (e.g. stock was suspended or had zero trades): marked **`NO_DATA`** — `scoreCall()` **never** substitutes a later day's close.
   - **No ticker has a quote on the deadline day, and later dates exist in the dataset**: treated as an **unlisted market holiday** (e.g. lunar holidays like Eid/Ashura), so it rolls forward to the **next trading day's close**.
4. **Verdict**:
   - **`CORRECT`** if the stock moved in the called direction (`UP` or `DOWN`) **and** the percentage move is at least the target (`|movePct| >= targetPct`).
   - **`WRONG`** otherwise.
   - **`PENDING`** if the deadline trading day is beyond the latest date in the dataset.
   - **`NO_DATA`** if the stock, start price, or deadline-day quote (on a day the market traded) is missing.
5. **Expired calls**: Calls that are never revealed before the on-chain reveal window closes are **EXPIRED** and counted as losses by the caller (enforced by the caller/leaderboard layer outside `scoreCall()`).

## Tip parser rules

- Supports **English**, **Roman Urdu**, and **Urdu script** (`upar/barhega/چڑھے گا` = `UP`; `neeche/girega/گرے گا` = `DOWN`).
- **Delisted tickers (`ENGRO` → `ENGROH`)**: `ENGRO` is marked `delisted: true` in `tickers.ts`. Any tip mentioning `"Engro"`, `"ENGRO"`, `"Engro Corp"`, or its Urdu/Roman Urdu aliases resolves to **`ENGROH`** with the note `"ENGRO was delisted in Jan 2025; using ENGROH (Engro Holdings)"`. Delisted tickers are never returned by either the rules or Gemini parser. `"Engro Fertilizers"` continues to resolve to `EFERT`.
- Date phrases:
  - `"kal"` / `"tomorrow"` / `"کل"` → next PSX trading day (Friday `kal` → Monday).
  - `"aaj"` / `"today"` / `"آج"` → today if before `15:30 PKT`, otherwise the next trading day.
  - `"is hafte"` / `"this week"` / `"اس ہفتے"` → Friday close (`15:30 PKT`).
  - No date given → next PSX trading day.
- Target % must be between `0.1%` and `50%`. If omitted, `targetPct` is `null` with a `"no target given"` note so the UI can prompt the user.
- If multiple PSX stocks appear in one message, the first valid ticker is returned and the rest are listed in `notes`.
- Every Gemini response is validated against `tickers.ts` and the range rules; any timeout, error, malformed JSON, or non-PSX ticker falls back cleanly to the rules parser.

## CSV format

Daily OHLCV CSV with headers (see [data/README.md](data/README.md)):

```csv
date,symbol,open,high,low,close,volume
2026-07-01,OGDC,185.00,189.40,183.20,187.80,4521000
```

> **Note:** `data/sample_synthetic.csv` is **SYNTHETIC TEST DATA ONLY** (10 tickers × 70 trading days generated with a seeded random walk). Do not present it as real market data. Place real PSX historical prices at `data/psx.csv` when available.

## How to run

```sh
cd ai
npm install
npm run build   # TypeScript typecheck + compile (zero errors)
npm test        # Run all node:test suites (works with no API key)
```

### Local parser server (`http://localhost:8787/api/parse`)

```sh
cd ai
npm run dev
```

Test it with a POST request:

```sh
curl -X POST http://localhost:8787/api/parse \
  -H "Content-Type: application/json" \
  -d '{"text":"OGDC kal 5% upar jayega"}'
```

### Simulation CLI

```sh
cd ai
npm run sim -- data/psx.csv
# Defaults to the original 10 blue-chip tickers (DEFAULT_SIM_TICKERS).
# Optional flags: --days 30 --start 2026-07-08 --seed 42 --all --symbols OGDC,HBL,SYS
```

### Fetching real PSX data (incremental)

```sh
cd ai
npm run fetch:psx -- --all     # Fetch/refresh every active ticker in src/core/tickers.ts
npm run fetch:psx -- --update  # Refresh ONLY tickers already in data/psx.csv (no new tickers)
npm run fetch:psx              # Default: original 10 blue-chip tickers + existing cache
```

- **How incremental caching works:** `data/psx.csv` is reused as a local cache. Complete tickers whose latest date is already the latest PSX trading day are **skipped** (zero network requests); partially cached tickers fetch **only their missing months** and append only newer rows; brand-new tickers fetch the full range matching the cache's start date. Every run re-sorts and runs full-file sanity checks.
- **When to run `--all` vs `--update`:**
  - Run **`--all`** when adding new tickers from `tickers.ts` or doing an initial full download across all PSX tickers (takes ~3 minutes with polite ≥1s spacing on a cold cache).
  - Run **`--update`** after market close (e.g. **Monday after 15:30 PKT** before scoring live calls) to quickly append only the new trading day's close for the tickers already in `data/psx.csv` (1 request per ticker; 0 requests if already up to date).
- **Current dataset (`data/psx.csv` + [data/SOURCE.md](data/SOURCE.md)):** **38 active tickers** × 120 trading days (`2026-06-08` to `2026-11-27`, 4,560 rows) fetched from `https://dps.psx.com.pk/historical`.
- **Dropped tickers (3 of 41 in `tickers.ts`):** `ENGRO` (delisted Jan 2025 → use `ENGROH`), `POL` (`-11.94%` move on `2026-10-12`, exceeds ±10% sanity check), and `UNITY` (`+13.02%` move on `2026-10-13`, exceeds ±10% sanity check / sub-PKR-10 PKR 1.00 cap). Failing tickers are dropped individually with reasons logged in `data/SOURCE.md` rather than failing the whole run.

## AI live calls (event day)

The official **Sabit AI** wallet seals real predictions for the next PSX trading day on-chain (e.g. Saturday → Monday `15:30 PKT`), keeping them sealed during the demo and revealing them after market close.

### Commands

```sh
cd ai
npm run ai:plan    # Offline: runs Sabit AI on data/psx.csv, prints planned calls (weak signals skipped)
npm run ai:seal    # Registers "Sabit AI" (isAI=true) if needed, simulates & seals each call, saves secrets
npm run ai:reveal  # Reads saved secrets in ai/secrets/ and reveals every call whose window is open
```

For local testing only, `ai:plan` and `ai:seal` accept `--deadline-minutes N` to override the deadline to `N` minutes ahead.

### Required environment variables (process env only — never in `.env` files)

- `SABIT_RPC_URL` — RPC endpoint URL (e.g. Avalanche Fuji RPC or local Hardhat).
- `SABIT_ADDRESS` — Deployed `Sabit` contract address.
- `SABIT_CHAIN_ID` — Numeric chain ID (`43113` for Fuji, `31337` for local Hardhat).
- `AI_PRIVATE_KEY` — Private key of the dedicated Sabit AI wallet (never printed, never committed).

### Event-day checklist

- **Fund the AI wallet** with Fuji test AVAX so it can pay gas for `register`, `sealCall`, and `revealCall`.
- **Add the AI wallet address** (printed by `ai:seal`) to the frontend's `VITE_OFFICIAL_AI_ADDRESSES` so its calls show the official AI badge.
- **Secrets backup**: `ai:seal` saves salts and call metadata to `ai/secrets/ai-calls-<date>.json` (gitignored via `ai/.gitignore`). Keep this file safe until reveal.
- **Reveal window (demo deploy = 1 hour)**: on the 1-hour demo deploy, `npm run ai:reveal` **must run within 1 hour after Monday 15:30 PKT** (i.e. between `15:30` and `16:30 PKT`), otherwise unrevealed calls expire and count as losses.

## Environment variables

All builds, tests, and local runs work with **no environment variables set** (rules-only parser fallback). Never commit or store keys in `.env` files inside the repo; pass them only as runtime environment variables (e.g. Vercel project settings or shell exports).

- `GEMINI_API_KEY` — Optional. Runtime Gemini API key used server-side by `src/server/gemini.ts` and `api/parse.ts`. When unset, the parser uses the deterministic rules engine.
- `GEMINI_MODEL` — Optional. Gemini model ID to call when `GEMINI_API_KEY` is set (defaults to `gemini-2.5-flash`).
- `FRONTEND_ORIGIN` — Optional. Additional allowed CORS origin(s) (comma-separated) for `api/parse.ts` alongside `localhost` and `*.vercel.app`.
- `PORT` — Optional. Port for `devServer.ts` (defaults to `8787`).
