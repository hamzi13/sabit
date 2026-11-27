# Sabit

**Prove it or lose it.** Sabit is a public track record for Pakistan Stock Exchange (PSX) tips. Tipsters seal their calls on-chain and reveal the predictions after their deadline.

## Run locally

Use Node.js 22.13.0 or newer. Run each block in its own terminal from the folder containing `sabit/`.

```sh
cd sabit/contracts
npm ci
npx hardhat node
```

```sh
cd sabit/contracts
npm run deploy:local
```

```sh
cd sabit/frontend
npm ci
npm run dev
```

Open the URL printed by Vite. Choose **Dev account #0 (human)** or **Dev account #1 (AI)**, then register a tipster name in **New Call**. Use **Demo: +2 min** to set a short deadline. Save the JSON backup after sealing, then reveal in **My Calls** once the countdown ends. The local contract gives you five minutes after the deadline to reveal.

The deploy script writes `contracts/deployments/localhost.json`, exports the ABI, and sets chain mode in `frontend/.env.local`. If you restart the Hardhat node, deploy again and restart Vite to load the new deployment.

Run `npm run build` in `sabit/frontend` to check TypeScript and build the frontend. Run `npm test` in `sabit/contracts` to check the contract.

## Switch to Fuji at the event

1. In `sabit/contracts`, copy `.env.example` to `.env` and set `PRIVATE_KEY` for the dev wallet funded with Fuji test AVAX. Optionally set `REVEAL_WINDOW` in seconds.
2. Run `npm run deploy:fuji` during the hackathon.
3. In `sabit/frontend/.env.local`, set `VITE_CHAIN=fuji`, `VITE_DATA_MODE=chain`, and `VITE_SABIT_ADDRESS` to the deployed contract address printed by the script. Restart Vite, then connect with Core or MetaMask.

## Try the mock demo

Set `VITE_DATA_MODE=mock` in `frontend/.env.local` and restart Vite. A fresh frontend checkout defaults to mock mode.

Connect the demo wallet to reveal a ready-to-open call in **My Calls**. To create a call, paste `OGDC kal 5% upar jayega` into **New Call** and review the parsed fields before sealing it. A new call opens for reveal at its market cutoff, and the demo gives you 24 hours to reveal it with its secret. Missed reveals count as losses. Mock calls and the wallet connection are saved in this browser.

**Simulation** runs a separate mock market replay. Frontend data comes through `frontend/src/lib/api.ts`, and the replay logic lives in `frontend/src/lib/simulate.ts`.

For the AI tip parser, PSX scoring engine, AI tipster, and CSV simulation core, see [ai/README.md](ai/README.md).
