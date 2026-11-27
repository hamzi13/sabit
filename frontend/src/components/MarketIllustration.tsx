import { LockKeyhole } from 'lucide-react'
import { motion, useTransform } from 'framer-motion'
import { useState } from 'react'
import { GlassReflection, useGlassLight } from './GlassReflection'

const points = [
  80, 76, 79, 68, 72, 62, 66, 54, 59, 45, 49, 38, 42, 28, 33, 21, 26, 16,
]
export function MarketIllustration() {
  const light = useGlassLight()
  const rotateX = useTransform(light.y, [-1, 1], [0.75, -0.75])
  const rotateY = useTransform(light.x, [-1, 1], [-0.75, 0.75])
  const [position, setPosition] = useState(4)
  return (
    <div className="preview-hit" {...light.pointerHandlers}>
      <motion.figure
        className="prediction-preview"
        style={{ rotateX, rotateY }}
        aria-label="Illustrative prediction timeline, not live market data"
      >
        <GlassReflection light={light} horizontal={46} vertical={14} />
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
            const box = event.currentTarget.getBoundingClientRect()
            setPosition(
              Math.max(
                0,
                Math.min(
                  points.length - 1,
                  Math.round(
                    ((event.clientX - box.left) / box.width) *
                      (points.length - 1),
                  ),
                ),
              ),
            )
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
              stroke="currentColor"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={position * 20}
              x2={position * 20}
              y1="5"
              y2="96"
              stroke="currentColor"
              strokeDasharray="3 4"
            />
            <circle
              cx={position * 20}
              cy={points[position]}
              r="4"
              fill="var(--color-ink)"
              stroke="var(--color-surface)"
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
            min="0"
            max={points.length - 1}
            value={position}
            onChange={(e) => setPosition(Number(e.target.value))}
            aria-label="Explore illustrative prediction timeline"
            aria-valuetext={`Example point ${position + 1}, ${position < 5 ? 'before' : 'after'} the move`}
          />
        </label>
      </motion.figure>
    </div>
  )
}
