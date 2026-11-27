# Sabit contract

Sabit gives PSX tipsters a permanent record of their stock calls. A wallet registers a display name before it can seal. Names must be 1 to 32 characters and can use English letters, digits, spaces, hyphens (`-`), underscores (`_`), and periods (`.`). Spaces are allowed inside the name. Names are unique regardless of capitalization, so `Sabit AI` and `sabit ai` belong to the same wallet. The owner can change the capitalization or pick a different name. A rename frees the old name for another wallet to claim.

Use `isNameAvailable` to check if a valid name is free and `ownerOfName` to find the wallet using a name. Both checks ignore capitalization.

When a tipster seals a call, the stock ticker, commitment hash, and timestamps go on-chain. Tickers must be 1 to 10 characters and contain only uppercase English letters and digits, such as `OGDC`. Each wallet can seal once per ticker and UTC day of the call's deadline. The deadline must be at least 60 seconds and at most seven days after the block that records the seal.

To hide the prediction, compute the commitment with `computeCommitHash(stock, direction, targetBps, salt, tipster)`. Use a fresh, secret 32-byte random salt for each call. `UP` is `0`, `DOWN` is `1`, and a target of `500` basis points means 5%.

The same wallet can reveal from the deadline through the end of the reveal window, including both endpoints. Sabit checks the prediction and salt against the original commitment before recording the reveal. An unrevealed call expires once its reveal deadline has passed and counts as a loss. Scoring against PSX prices happens off-chain.

## Compile and test locally

Use a supported Node.js version starting at 22.13.0. From the project workspace root, run the following commands.

```sh
cd sabit/contracts
npm ci
npx hardhat compile
npx hardhat test
```

For a local demo using shell variables, set `SABIT_NO_ENV_FILES=1` when running `npm run deploy:local`. Set `VITE_CHAIN=local`, `VITE_DATA_MODE=chain`, and `VITE_SABIT_ADDRESS` to the address printed by the local deploy script before starting the frontend with `npm run dev -- --mode shell`.

## Deploy to Avalanche Fuji during the hackathon

From `sabit/contracts`, copy `.env.example` to `.env` in PowerShell.

```powershell
Copy-Item .env.example .env
```

In `.env`, add the private key of a DEV wallet funded with Fuji test AVAX only. Set `PRIVATE_KEY` to that key. The reveal window defaults to 24 hours (`86400` seconds). For a three-minute demo window, add `REVEAL_WINDOW=180` to the same file.

```sh
npm run deploy:fuji
```

After Fuji confirms deployment, the script prints the address, deployment block, Snowtrace link, and frontend environment settings. It writes the address and ABI to `deployments/fuji.json` and the ABI to `../frontend/src/lib/abi/Sabit.json`.

Verify the deployment on Snowtrace through Routescan. Pass the contract address and the reveal window in seconds that you used at deployment.

```powershell
npm run verify:fuji -- $sabitAddress 3600
```

See the [event deployment runbook](../DEPLOY.md) for the full Fuji procedure.
