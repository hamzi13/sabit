import type { Trust } from '../lib/trust'
import './TrustScore.css'

const pointFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })

export function TrustCell({ trust }: { trust: Trust }) {
  return (
    <td className="table-trust">
      <span className="mobile-table-label">Trust</span>
      <span className="font-semibold tabular-nums">{Math.round(trust.score)}</span>
      {trust.isNew && <span className="ml-1 text-xs text-muted">New</span>}
    </td>
  )
}

export function TrustSummary({ trust }: { trust: Trust }) {
  const { breakdown } = trust
  const pieces = [
    { label: 'Reveal rate', points: breakdown.reveals, max: 40 },
    { label: 'Calls sealed', points: breakdown.calls, max: 20 },
    { label: 'History', points: breakdown.history, max: 20 },
    { label: 'Accuracy', points: breakdown.accuracy, max: 20 },
  ]

  return (
    <section className="surface mt-4 space-y-3 p-4 sm:p-5" aria-labelledby="trust-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="subheading" id="trust-title">Trust score <strong>{Math.round(trust.score)}/100</strong></h2>
        <details className="relative text-sm">
          <summary className="cursor-pointer rounded text-danger">How trust is scored</summary>
          <div className="surface absolute top-full left-0 z-10 mt-2 w-72 max-w-[calc(100vw-4rem)] p-3 text-muted shadow-lg sm:right-0 sm:left-auto">
            <ul className="list-disc space-y-1 pl-4">
              <li>40 points for the share of resolved calls you reveal. Expired calls lower this share. It starts at 100%.</li>
              <li>Up to 20 points for sealing 30 calls.</li>
              <li>Up to 20 points for 30 days since your first seal.</li>
              <li>20 points times your win rate on scored calls. You start with 10 points.</li>
            </ul>
            <p className="mt-2">Tipsters with fewer than five calls are marked New and capped at 50 points.</p>
          </div>
        </details>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {pieces.map(({ label, points, max }) => <div key={label}><dt className="text-muted">{label}</dt><dd>{pointFormat.format(points)}/{max}</dd></div>)}
      </dl>
      {(trust.isNew || trust.badges.length > 0 || trust.hidesLosses) && (
        <ul className="flex flex-wrap gap-2 text-xs">
          {trust.isNew && <li className="rounded-full border border-line px-2 py-1 text-muted">New</li>}
          {trust.badges.map((badge) => <li key={badge} className="tone-green rounded-full border px-2 py-1">{badge}</li>)}
          {trust.hidesLosses && <li className="tone-red rounded-full border px-2 py-1" title="More than 20% of resolved calls expired">Hides losses</li>}
        </ul>
      )}
    </section>
  )
}
