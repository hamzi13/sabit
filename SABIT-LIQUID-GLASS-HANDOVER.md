# Sabit Liquid Glass frontend handover

The Liquid Glass update brings the leaderboard, Simulation, My Calls, and New Call into the same visual system. The work is on the `moiz-murtaza/liquid-glass` branch in `hamzi13/sabit`.

[GitHub branch](https://github.com/hamzi13/sabit/tree/moiz-murtaza/liquid-glass)

## Run locally

Use Node.js 22.13.0 or newer. Run these commands from the Sabit repository root.

```sh
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open [the local preview](http://127.0.0.1:5173/). A fresh checkout uses mock data. If an existing `frontend/.env.local` selects chain mode, set `VITE_DATA_MODE=mock` and restart Vite to reproduce the demo used for review. [Chain setup](README.md)

## What changed

- Light mode uses a cool-grey canvas with soft ambient light. Dark mode uses a slate canvas with corresponding glass and ink colors. The navigation offers a light and dark toggle and saves the preference locally.
- The landing headlines, OGDC ticker, and metric figures use smoked glass typography. Its floating header and narrow controls keep a crisp, pointer-tracked rim. The OGDC chart, larger panels, and menus use a wider, softer reflection.
- The OGDC preview has a subtle magnetic tilt. The metrics and how-to steps use smaller motion. The charts, tables, and data labels retain their existing behavior and readable text.
- Simulation uses translucent controls, progress, live feed, and leaderboard panels. My Calls uses matching glass for call cards, notices, and empty states. New Call uses it for the draft, review, and receipt panels. Shared call cards and proof sheets carry the same material wherever they appear.
- The PSX ticker, replay speed, and feed day use a shared Radix Select. Menus open in a portal, fit the viewport, scroll when needed, and support keyboard selection and focus return.

## Where to maintain it

| Area | Source |
| --- | --- |
| Material, typography, and fallback tokens | [`frontend/src/index.css`](frontend/src/index.css) and [`DESIGN.md`](DESIGN.md) |
| Fine-pointer lighting | [`frontend/src/components/useGlassLight.ts`](frontend/src/components/useGlassLight.ts) |
| Dropdown trigger and menu | [`frontend/src/components/GlassSelect.tsx`](frontend/src/components/GlassSelect.tsx) |
| Appearance and shared sheets | [`Appearance.tsx`](frontend/src/components/Appearance.tsx) and [`ui.tsx`](frontend/src/components/ui.tsx) |

Use `liquid-glass` for a translucent material and `glass-wash` for a broader reflection on large cards or overlays. Mark tracked elements with `data-glass`. Use `data-glass-hit` on a stationary wrapper for surfaces that tilt. The shared pointer listener batches updates with `requestAnimationFrame` and updates CSS variables without re-rendering the React tree. Fine-pointer tracking is disabled by reduced-motion, reduced-transparency, increased-contrast, and forced-color preferences. Where backdrop blur is unavailable, the material uses a solid fill.

## Verification

Run these commands from `frontend/`.

```sh
npm run build
```

The production build checks TypeScript before bundling. Browser checks covered desktop and mobile widths, Light and Dark rendering, System appearance, the OGDC slider, leaderboard filters, dropdown selection and keyboard dismissal, the historical PSX replay, demo call cards, the proof sheet, and ticker selection in the New Call draft.

Verification used local mock data. Live-chain transactions and cross-browser or measured 60 fps performance are outside the checks recorded here.
