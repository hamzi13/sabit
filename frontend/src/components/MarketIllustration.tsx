import { LockKeyhole } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { GlassLens } from './GlassLens'

const points = [
  80, 76, 79, 68, 72, 62, 66, 54, 59, 45, 49, 38, 42, 28, 33, 21, 26, 16,
]
export function MarketIllustration() {
  const [position, setPosition] = useState(4)
  return (
    <div className="preview-hit" data-glass-hit="prediction">
      <figure
        className="prediction-preview liquid-glass glass-wash glass-tilt"
        aria-label="Illustrative prediction timeline, not live market data"
      >
        <GlassLens variant="preview" />
        <div className="preview-title">
          <LockKeyhole size={20} aria-hidden="true" /> Prediction sealed
        </div>
        <div className="preview-ticker">
          <strong>OGDC</strong>
          <span>+5% target</span>
        </div>
        <figcaption className="preview-note">
          Illustrative example · not live market data
        </figcaption>
        <div
          className="chart"
          aria-hidden="true"
          onPointerMove={(event) => {
            if (event.pointerType !== 'mouse') return
            const chart = event.currentTarget
            const panel = chart.parentElement
            const hit = panel?.parentElement
            const chartWidth = chart.offsetWidth
            if (!panel || !hit || !chartWidth) return
            // Use the flat layout so tilting the chart cannot move the sampled point.
            const chartLeft = hit.getBoundingClientRect().left + panel.clientLeft + chart.offsetLeft
            const next = Math.max(
              0,
              Math.min(
                points.length - 1,
                Math.round(
                  ((event.clientX - chartLeft) / chartWidth) *
                    (points.length - 1),
                ),
              ),
            )
            if (next !== position) setPosition(next)
          }}
        >
          <svg viewBox="0 0 340 100" preserveAspectRatio="none">
            {[20, 50, 80].map((line) => (
              <line
                key={line}
                x1="0"
                y1={line}
                x2="340"
                y2={line}
                stroke="currentColor"
                strokeOpacity=".15"
              />
            ))}
            <polyline
              points={points.map((p, i) => `${i * 20},${p}`).join(' ')}
              fill="none"
              stroke="var(--chart-line)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={position * 20}
              x2={position * 20}
              y1="5"
              y2="96"
              stroke="var(--chart-cutoff)"
              strokeDasharray="3 4"
            />
            <circle
              cx={position * 20}
              cy={points[position]}
              r="4"
              fill="var(--color-peach)"
              stroke="var(--control)"
              strokeWidth="2"
            />
          </svg>
        </div>
        <label className="chart-inspect">
          <span>
            Explore the timeline
            <br />
            <strong>
              {position < 5 ? 'Before the move' : 'After the move'}
            </strong>
          </span>
          <input
            type="range"
            style={{ '--timeline-progress': `${(position / (points.length - 1)) * 100}%` } as CSSProperties}
            min="0"
            max={points.length - 1}
            value={position}
            onChange={(e) => setPosition(Number(e.target.value))}
            aria-label="Explore illustrative prediction timeline"
            aria-valuetext={`Example point ${position + 1}, ${position < 5 ? 'before' : 'after'} the move`}
          />
        </label>
      </figure>
    </div>
  )
}
