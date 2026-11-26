# Sabit contract

Sabit gives PSX tipsters a permanent record of their stock calls. A tipster registers a display name and can update their profile later. When they seal a call, the stock ticker, commitment hash, and timestamps go on-chain. Each wallet can seal once per exact ticker and UTC day of the call's deadline. The deadline must be at least 60 seconds after the block that records the seal.

To hide the prediction, compute the commitment with `computeCommitHash(stock, direction, targetBps, salt, tipster)`. Use a fresh, secret 32-byte random salt for each call. `UP` is `0`, `DOWN` is `1`, and a target of `500` basis points means 5%.

The same wallet can reveal from the deadline through the end of the reveal window, including both endpoints. Sabit checks the prediction and salt against the original commitment before recording the reveal. An unrevealed call expires once its reveal deadline has passed and counts as a loss. Scoring against PSX prices happens off-chain. Names and tickers are measured in Unicode code points.

## Compile and test locally

Use a supported Node.js version starting at 22.13.0. From the project workspace root, run the following commands.

```sh
cd sabit/contracts
npm ci
npx hardhat compile
npx hardhat test
```

## Deploy to Avalanche Fuji during the hackathon

From `sabit/contracts`, copy `.env.example` to `.env` in PowerShell.

```powershell
Copy-Item .env.example .env
```

In `.env`, add the private key of a DEV wallet funded with Fuji test AVAX only. Set `PRIVATE_KEY` to that key. The reveal window defaults to 24 hours (`86400` seconds). For a three-minute demo window, add `REVEAL_WINDOW=180` to the same file.

```sh
npm run deploy:fuji
```

After Fuji confirms deployment, the script prints the address, writes the address and ABI to `deployments/fuji.json`, and writes the ABI to `../frontend/src/lib/abi/Sabit.json`.
