import { useId } from 'react'
import type { CallChart } from '../lib/api'
import { formatPrice, formatPriceDay } from './CallScore'

const width = 440
const height = 224
const left = 74
const right = 424
const top = 53
const bottom = 183

function marketClose(day: string) {
  return Date.parse(`${day}T15:30:00+05:00`)
}

export function PriceChart({ chart }: { chart: CallChart }) {
  const titleId = useId()
  const descriptionId = useId()
  const { stock, closes, score, targetClose } = chart
  if (!closes.length) return <p className="form-hint">No closing prices available for this call.</p>

  const sealed = Date.parse(chart.sealedAt)
  const deadline = Date.parse(chart.deadline)
  const values = closes.map(({ close }) => close)
  if (targetClose !== null) values.push(targetClose)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const padding = Math.max((high - low) * 0.1, high * 0.002, 0.01)
  const minPrice = low - padding
  const maxPrice = high + padding
  const minDate = Math.min(marketClose(closes[0].date), sealed, deadline)
  const maxDate = Math.max(marketClose(closes[closes.length - 1].date), sealed, deadline)
  const x = (time: number) => left + (time - minDate) / (maxDate - minDate || 1) * (right - left)
  const y = (price: number) => bottom - (price - minPrice) / (maxPrice - minPrice) * (bottom - top)
  const path = closes.map(({ date, close }, index) => `${index ? 'L' : 'M'} ${x(marketClose(date))} ${y(close)}`).join(' ')
  const tone = score.result === 'CORRECT' ? 'price-chart-up' : score.result === 'WRONG' ? 'price-chart-down' : ''
  const markers = [
    { label: 'Sealed', time: sealed, row: 18 },
    { label: 'Deadline', time: deadline, row: 40 },
  ]

  return (
    <figure className="price-chart">
      <figcaption><strong>{stock} daily closes</strong><span className="badge price-source">{score.source}</span></figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={titleId} aria-describedby={descriptionId} className={tone}>
        <title id={titleId}>{stock} closing price chart</title>
        <desc id={descriptionId}>Prices in Pakistani rupees. {score.source}. Vertical lines mark the seal and deadline. {targetClose !== null && 'The dashed horizontal line marks the target price.'}</desc>
        {[minPrice, (minPrice + maxPrice) / 2, maxPrice].map((price) => (
          <g key={price}>
            <line className="price-gridline" x1={left} x2={right} y1={y(price)} y2={y(price)} />
            <text x={left - 7} y={y(price)} dy=".35em" textAnchor="end">{price.toLocaleString('en-PK', { maximumFractionDigits: 2 })}</text>
          </g>
        ))}
        {markers.map(({ label, time, row }) => (
          <g key={label}>
            <line className="price-marker" x1={x(time)} x2={x(time)} y1={row + 5} y2={bottom} />
            <text x={Math.min(right - 32, Math.max(left + 25, x(time)))} y={row} textAnchor="middle">{label}</text>
          </g>
        ))}
        {targetClose !== null && score.startDate && (
          <line className="price-target" x1={x(marketClose(score.startDate))} x2={right} y1={y(targetClose)} y2={y(targetClose)}>
            <title>Target {formatPrice(targetClose)}</title>
          </line>
        )}
        <path className="price-path" d={path} />
        {closes.length === 1 && <circle className="price-point" cx={x(marketClose(closes[0].date))} cy={y(closes[0].close)} r={4} />}
        {[
          { label: 'Start close', date: score.startDate, close: score.startClose },
          { label: 'End close', date: score.endDate, close: score.endClose },
        ].map(({ label, date, close }) => date && close !== null && (
          <circle className="price-point" key={label} cx={x(marketClose(date))} cy={y(close)} r={5}>
            <title>{label} · {formatPriceDay(date)} · {formatPrice(close)}</title>
          </circle>
        ))}
        <text x={left} y={207}>{formatPriceDay(closes[0].date)}</text>
        {closes.length > 1 && <text x={right} y={207} textAnchor="end">{formatPriceDay(closes[closes.length - 1].date)}</text>}
      </svg>
    </figure>
  )
}
