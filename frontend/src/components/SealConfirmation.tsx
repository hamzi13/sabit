import { LoaderCircle, LockKeyhole } from 'lucide-react'
import { formatPktDate, sameOrNextTradingDay } from '@ai/calendar'
import { DEMO_THRESHOLD_MS } from '@ai/scoring'
import { useEffect, useRef, useState } from 'react'
import { isChainMode } from '../lib/chainEnv'
import { DAY_MS, formatCountdown, formatMarketDate } from '../lib/time'
import type { SealInput } from '../types'
import { formatPriceDay } from './CallScore'
import { Button } from './ui'

export function SealConfirmation({ input, revealBy, sealing, error, blockedReason, onBack, onSeal }: {
  input: SealInput
  revealBy: string
  sealing: boolean
  error: string
  blockedReason: string
  onBack: () => void
  onSeal: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [now, setNow] = useState(Date.now)
  const cutoff = Date.parse(input.deadline)
  const windowMs = Date.parse(revealBy) - cutoff
  const windowLength = windowMs === DAY_MS ? '24 hours' : formatCountdown(windowMs)
  const scoringDay = formatPriceDay(sameOrNextTradingDay(formatPktDate(new Date(cutoff))))
  useEffect(() => {
    heading.current?.focus()
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <section className="surface form-panel draft-form liquid-glass glass-wash" data-glass aria-labelledby="confirm-seal-title">
      <h2 ref={heading} tabIndex={-1} id="confirm-seal-title" className="subheading">Confirm your seal</h2>
      <dl className="proof-meta">
        <div><dt className="field-label">Stock</dt><dd>{input.stock}</dd></div>
        <div><dt className="field-label">Direction</dt><dd>{input.direction === 'UP' ? 'Up' : 'Down'}</dd></div>
        <div><dt className="field-label">Target</dt><dd>{input.targetPct}%</dd></div>
        <div>
          <dt className="field-label">Deadline</dt>
          <dd><time dateTime={input.deadline}>{formatMarketDate(input.deadline, true)}</time>{' '}
            (in {formatCountdown(Date.parse(input.deadline) - now)})
          </dd>
        </div>
      </dl>
      <p>Reveal between <time dateTime={input.deadline}>{formatMarketDate(input.deadline, true)}</time> and{' '}
        <time dateTime={revealBy}>{formatMarketDate(revealBy, true)}</time>
      </p>
      <p>Public now: the stock and a hash. Hidden until you reveal: direction and target.</p>
      <p>
        {cutoff - now < DEMO_THRESHOLD_MS
          ? 'This short-deadline call is a demo and will not be scored if revealed.'
          : `This call wins only if ${input.stock} ${input.direction === 'UP' ? 'rises' : 'falls'} at least ${input.targetPct}% by the close on ${scoringDay} (PKT).`}{' '}
        If you don't reveal it within {windowLength}, it counts as a loss.
      </p>
      <p className="form-hint">Once sealed, the call is permanent.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="form-actions">
        <Button type="button" variant="outline" onClick={onBack} disabled={sealing}>Back to edit</Button>
        <Button type="button" onClick={onSeal} disabled={sealing || !!blockedReason} title={blockedReason || undefined}
          aria-describedby={blockedReason ? 'chain-guard-message' : undefined}>
          {sealing ? <LoaderCircle className="animate-spin" size={17} aria-hidden="true" /> : <LockKeyhole size={17} aria-hidden="true" />}
          {sealing ? 'Sealing…' : isChainMode ? 'Seal on-chain' : 'Seal demo call'}
        </Button>
        {sealing && isChainMode && <span className="text-muted text-sm" role="status">Transaction pending</span>}
      </div>
    </section>
  )
}
