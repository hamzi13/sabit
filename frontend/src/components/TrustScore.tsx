import { motion } from 'framer-motion'
import type { Trust } from '../lib/trust'
import { easeOut, RollingNumber } from './motion'
import { Button, Sheet } from './ui'

const pointFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })

export function TrustCell({ trust }: { trust: Trust }) {
  return (
    <td className="table-trust">
      <span className="mobile-table-label">Trust</span>
      <span className="trust-value">
        <RollingNumber value={Math.round(trust.score)} />
        <span className="sr-only"> out of 100</span>
      </span>
    </td>
  )
}

export function TrustBadges({ trust }: { trust: Trust }) {
  if (!trust.isNew && trust.badges.length === 0 && !trust.hidesLosses) return null

  return (
    <ul className="trust-badges" aria-label="Trust badges">
      {trust.isNew && <li>New</li>}
      {trust.badges.map((badge) => <li key={badge} className="tone-green">{badge}</li>)}
      {trust.hidesLosses && <li className="tone-red" title="More than 20% of resolved calls expired">Hides losses</li>}
    </ul>
  )
}

export function TrustGuide() {
  return (
    <Sheet
      trigger={<Button variant="outline" className="button-compact">How trust is scored</Button>}
      title="How trust is scored"
      description="Sabit calculates trust from the tipster’s public call history."
    >
      <ul className="trust-guide">
        <li>40 points for the share of resolved calls you reveal. Expired calls lower this share. It starts at 100%.</li>
        <li>Up to 20 points for sealing 30 calls.</li>
        <li>Up to 20 points for 30 days since your first seal.</li>
        <li>20 points times your win rate on scored calls. You start with 10 points.</li>
      </ul>
      <p className="form-hint">Tipsters with fewer than five calls are marked New and capped at 50 points.</p>
    </Sheet>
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
    <section className="surface glass-light form-panel trust-summary" aria-labelledby="trust-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="subheading" id="trust-title">
          Trust score{' '}
          <strong className="trust-value"><RollingNumber value={`${Math.round(trust.score)}/100`} /></strong>
        </h2>
        <TrustGuide />
      </div>
      <dl className="trust-bars">
        {pieces.map(({ label, points, max }, index) => (
          <div key={label} className="trust-bar">
            <dt>{label}</dt>
            <dd>{pointFormat.format(points)}<span>/{max}</span></dd>
            <motion.span className="trust-meter" aria-hidden="true" initial="empty" whileInView="filled" viewport={{ once: true }}>
              <motion.span
                variants={{ empty: { scaleX: 0 }, filled: { scaleX: Math.max(0, Math.min(1, points / max)) } }}
                transition={{ duration: 0.9, ease: easeOut, delay: 0.1 + index * 0.08 }}
              />
            </motion.span>
          </div>
        ))}
      </dl>
      <TrustBadges trust={trust} />
    </section>
  )
}
