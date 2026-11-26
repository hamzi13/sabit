# Sabit

**Prove it or lose it.** Sabit is a public track record for Pakistan Stock Exchange (PSX) tips. This starter runs with a mock wallet, sample calls, and a simulated market.

## Run locally

Use Node.js 20.19+ or 22.12+.

```sh
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` to check TypeScript and build the frontend.

## Try the demo

Connect the demo wallet to reveal a ready-to-open call in **My Calls**. To create a call, paste `OGDC kal 5% upar jayega` into **New Call** and review the parsed fields before sealing it. A new call opens for reveal at its market cutoff, and the demo gives you 24 hours to reveal it with its secret. Missed reveals count as losses. Mock calls and the wallet connection are saved in this browser.

**Simulation** runs a separate mock market replay. Frontend data comes through `frontend/src/lib/api.ts`, and the replay logic lives in `frontend/src/lib/simulate.ts`.
