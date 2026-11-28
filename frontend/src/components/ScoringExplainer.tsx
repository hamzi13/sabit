import { DEMO_THRESHOLD_MS } from '@ai/scoring'

export function ScoringExplainer() {
  return (
    <details className="scoring-details text-sm">
      <summary>How scoring works</summary>
      <ul className="list-disc space-y-1 pl-5 text-muted">
        <li><strong>CORRECT</strong> means the direction was right and the price moved at least the target percentage.</li>
        <li><strong>WRONG</strong> means the direction was wrong or the move fell short. Call UP 5% and get UP 3%, and it’s a loss.</li>
        <li>Scoring uses the last PSX close before the seal and the close on the deadline day, or the next trading day if PSX is closed.</li>
        <li><strong>EXPIRED</strong> counts as a loss if you miss the reveal window.</li>
        <li><strong>Waiting for PSX close</strong> means the score is pending. <strong>No PSX data</strong> means a required price is missing.</li>
        <li>Calls sealed less than {DEMO_THRESHOLD_MS / 60_000} minutes before the deadline show <strong>Demo: not scored</strong> after reveal.</li>
      </ul>
    </details>
  )
}
