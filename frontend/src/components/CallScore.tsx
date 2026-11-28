import { Check, X } from 'lucide-react'
import { formatPktDate } from '@ai/calendar'
import type { CallScore as Score } from '../lib/api'
import type { Prediction } from '../types'
import './market.css'

const rupees = new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dayLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const percent = new Intl.NumberFormat('en-PK', { signDisplay: 'exceptZero', maximumFractionDigits: 4 })

export function formatPrice(value: number) {
  return `Rs ${rupees.format(value)}`
}

export function formatPriceDay(day: string) {
  return dayLabel.format(new Date(`${day}T00:00:00Z`))
}

export function scoreBreakdown(call: Prediction, score: Score) {
  const { result, startClose, endClose, startDate, endDate, movePct } = score
  if ((result !== 'CORRECT' && result !== 'WRONG') || startClose === null || endClose === null ||
    !startDate || !endDate || movePct === null) return null

  const directionRight = call.direction === 'UP' ? endClose > startClose : endClose < startClose
  // For a move in the called direction, the engine's verdict accounts for rounding at the threshold.
  const targetReached = directionRight ? result === 'CORRECT' : Math.abs(movePct) >= call.targetPct
  return (
    <div className="score-breakdown text-sm">
      <p>Called: {call.stock} {call.direction} at least {call.targetPct}% by {formatPriceDay(formatPktDate(new Date(call.deadline)))}</p>
      <p>Start {formatPrice(startClose)} (close {formatPriceDay(startDate)}) · End {formatPrice(endClose)} (close {formatPriceDay(endDate)})</p>
      <p className="flex flex-wrap gap-x-2">
        <span>Move {percent.format(movePct).replace('-', '−')}%</span>
        <span>· Direction <ScoreCheck passed={directionRight} /></span>
        <span>· Target <ScoreCheck passed={targetReached} /></span>
        <strong>→ {result}</strong>
      </p>
      {!directionRight && targetReached && <p>The move was large enough, but went the other way.</p>}
    </div>
  )
}

function ScoreCheck({ passed }: { passed: boolean }) {
  const Icon = passed ? Check : X
  return (
    <strong className={`score-check ${passed ? 'text-success' : 'text-danger'}`}>
      <Icon size={14} strokeWidth={2.5} aria-hidden="true" />
      <span className="sr-only">{passed ? ' met' : ' missed'}</span>
    </strong>
  )
}

export function ScoreVerdict({ result, stock }: { result: Score['result']; stock: string }) {
  if (result === 'CORRECT' || result === 'WRONG') {
    const Icon = result === 'CORRECT' ? Check : X
    return <span className={`status-chip score-verdict status-${result.toLowerCase()}`}><Icon size={16} aria-hidden="true" />{result}</span>
  }
  if (result === 'DEMO') return <span className="status-chip status-revealed_pending_score">Demo: not scored</span>
  if (result === 'PENDING') return <span className="status-chip status-revealed_pending_score">Waiting for PSX close</span>
  if (result === 'NO_DATA') return (
    <span className="status-chip status-revealed_pending_score"
      title={`The PSX price history for ${stock} is missing a close needed to score this call.`}>
      No PSX data for {stock}
    </span>
  )
  return null
}

export function CallPriceSummary({ score }: { score: Score }) {
  const { startClose, endClose, movePct, targetPct, startDate, source } = score
  if (startClose === null) {
    return score.result === null ? <p className="text-muted text-sm">Price when sealed: unavailable</p> : null
  }
  const move = movePct === null ? '' : `${movePct >= 0 ? '+' : ''}${movePct.toFixed(2)}%`
  return (
    <div className="price-summary text-sm">
      <p>{endClose !== null
        ? <>{formatPrice(startClose)} → {formatPrice(endClose)} ({move}) · target {targetPct}%</>
        : <>Price when sealed: {formatPrice(startClose)} {startDate && <span>({formatPriceDay(startDate)} close)</span>}</>}
      </p>
      <span className="badge price-source">{source}</span>
    </div>
  )
}
