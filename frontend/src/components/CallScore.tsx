import { Check, X } from 'lucide-react'
import type { CallScore as Score } from '../lib/api'
import './market.css'

const rupees = new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dayLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export function formatPrice(value: number) {
  return `Rs ${rupees.format(value)}`
}

export function formatPriceDay(day: string) {
  return dayLabel.format(new Date(`${day}T00:00:00Z`))
}

export function ScoreVerdict({ result, stock }: { result: Score['result']; stock: string }) {
  if (result === 'CORRECT' || result === 'WRONG') {
    const Icon = result === 'CORRECT' ? Check : X
    return <span className={`status-chip score-verdict status-${result.toLowerCase()}`}><Icon size={16} aria-hidden="true" />{result === 'CORRECT' ? 'Correct' : 'Wrong'}</span>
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
