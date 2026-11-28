import { ArrowUpRight, Check, LockKeyhole, UnlockKeyhole } from 'lucide-react'
import {
  animate,
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
  useTransform,
} from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { GlassReflection, useGlassLight } from './GlassReflection'
import { easeOut, glide, RollingNumber } from './motion'

// Illustrative OGDC session, sealed in the morning, cut off at 3:30 PM.
const points = [80, 77, 79, 71, 74, 66, 69, 60, 63, 55, 58, 50, 46, 39, 33, 24, 19, 16]
const last = points.length - 1
const cutoff = 11
const scored = 15
const step = 20
const startPrice = 212.4
const price = (y: number) => startPrice + ((80 - y) / 64) * 12.2
const rupees = new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function phaseOf(position: number) {
  return position >= scored ? 'scored' : position >= cutoff ? 'revealed' : 'sealed'
}
const phaseText = {
  sealed: 'Sealed · hidden until the cutoff',
  revealed: 'Revealed after the cutoff',
  scored: 'Scored against the close',
}

export function MarketIllustration() {
  const reduce = useReducedMotion()
  const light = useGlassLight()
  const rotateX = useTransform(light.y, [-1, 1], [1.4, -1.4])
  const rotateY = useTransform(light.x, [-1, 1], [-1.8, 1.8])
  const [position, setPosition] = useState(reduce ? last : 0)
  const figure = useRef<HTMLElement>(null)
  const inView = useInView(figure, { once: true, amount: 0.3 })
  const autoplay = useRef<ReturnType<typeof animate> | null>(null)
  const touched = useRef(false)
  const phase = phaseOf(position)
  const current = price(points[position])
  const move = ((current - startPrice) / startPrice) * 100
  const open = phase !== 'sealed'

  // One authored entrance: the session plays once from seal to score.
  useEffect(() => {
    if (reduce || !inView || touched.current) return
    autoplay.current = animate(0, last, {
      duration: 2.6,
      delay: 0.35,
      ease: easeOut,
      onUpdate: (value) => setPosition(Math.round(value)),
    })
    return () => autoplay.current?.stop()
  }, [inView, reduce])

  function take(next: number) {
    touched.current = true
    autoplay.current?.stop()
    setPosition(Math.max(0, Math.min(last, next)))
  }

  const line = points.map((y, index) => `${index ? 'L' : 'M'} ${index * step} ${y}`).join(' ')
  const area = `${line} L ${last * step} 104 L 0 104 Z`

  return (
    <div className="preview-hit" {...light.pointerHandlers}>
      <motion.figure
        ref={figure}
        className="prediction-preview"
        style={{ rotateX, rotateY }}
        aria-label="Illustrative sealed call, not live market data"
      >
        <GlassReflection light={light} horizontal={60} vertical={18} />
        <div className="preview-head">
          <span className="preview-title">
            <span className={`preview-lock ${open ? 'tone-green' : 'tone-amber'}`}>
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={open ? 'open' : 'sealed'}
                  initial={{ opacity: 0, rotate: -30, scale: 0.6 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 30, scale: 0.6 }}
                  transition={glide}
                  style={{ display: 'grid' }}
                >
                  {open ? <UnlockKeyhole size={18} aria-hidden="true" /> : <LockKeyhole size={18} aria-hidden="true" />}
                </motion.span>
              </AnimatePresence>
            </span>
            {phaseText[phase]}
          </span>
          <AnimatePresence>
            {phase === 'scored' && (
              <motion.span
                className="status-chip status-correct"
                initial={{ opacity: 0, scale: 0.7, filter: 'blur(4px)' }}
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.15 } }}
                transition={glide}
              >
                <Check size={14} strokeWidth={2.6} aria-hidden="true" /> Correct
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <div className="preview-ticker">
          <div>
            <strong>OGDC</strong>
            <p className="preview-price">
              <RollingNumber value={`Rs ${rupees.format(current)}`} />{' '}
              <span className={move >= 0 ? 'text-success' : 'text-danger'}>
                <RollingNumber value={`${move >= 0 ? '+' : '−'}${Math.abs(move).toFixed(1)}%`} />
              </span>
            </p>
          </div>
          <div className="preview-prediction">
            <span>Prediction</span>
            <motion.span
              className="preview-secret"
              animate={{ filter: open ? 'blur(0px)' : 'blur(7px)', opacity: open ? 1 : 0.7 }}
              transition={{ duration: 0.5, ease: easeOut }}
              aria-hidden={!open}
            >
              <ArrowUpRight size={20} aria-hidden="true" /> Up 5%
            </motion.span>
            {!open && <span className="sr-only">Hidden until the cutoff</span>}
          </div>
        </div>

        <div
          className="chart"
          aria-hidden="true"
          onPointerMove={(event) => {
            if (event.pointerType !== 'mouse') return
            const box = event.currentTarget.getBoundingClientRect()
            take(Math.round(((event.clientX - box.left) / box.width) * last))
          }}
        >
          <svg viewBox={`0 0 ${last * step} 110`} preserveAspectRatio="none">
            <defs>
              <clipPath id="preview-progress">
                <motion.rect x="0" y="0" height="110" initial={false} animate={{ width: position * step + 0.5 }} transition={glide} />
              </clipPath>
              <linearGradient id="preview-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--color-success)" stopOpacity="0.32" />
                <stop offset="100%" stopColor="var(--color-success)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[20, 50, 80].map((y) => (
              <line key={y} x1="0" x2={last * step} y1={y} y2={y} stroke="currentColor" strokeOpacity=".14" vectorEffect="non-scaling-stroke" />
            ))}
            <line x1={cutoff * step} x2={cutoff * step} y1="0" y2="104" stroke="var(--color-amber)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            <path d={line} fill="none" stroke="currentColor" strokeOpacity=".28" strokeWidth="2" strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />
            <g clipPath="url(#preview-progress)">
              <path d={area} fill="url(#preview-fill)" />
              <path d={line} fill="none" stroke="var(--color-success)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </g>
          </svg>
          <motion.span
            className="chart-dot"
            initial={false}
            animate={{ left: `${(position / last) * 100}%`, top: `${(points[position] / 110) * 100}%` }}
            transition={glide}
          />
          <span className="chart-cutoff" style={{ left: `${(cutoff / last) * 100}%` }}>3:30 PM cutoff</span>
        </div>

        <div className="preview-phases" aria-hidden="true">
          {(['sealed', 'revealed', 'scored'] as const).map((name, index) => {
            const start = [0, cutoff, scored][index]
            const end = [cutoff, scored, last][index]
            const fill = Math.max(0, Math.min(1, (position - start + 1) / (end - start + 1)))
            return (
              <div key={name} className="preview-phase" data-active={phase === name ? '' : undefined}>
                <span><motion.span initial={false} animate={{ scaleX: fill }} transition={glide} /></span>
                {name === 'sealed' ? 'Sealed' : name === 'revealed' ? 'Revealed' : 'Scored'}
              </div>
            )
          })}
        </div>

        <label className="chart-inspect">
          <span>
            Scrub the session
            <strong>{phase === 'sealed' ? 'Prediction locked' : phase === 'revealed' ? 'Prediction opened' : 'Target hit'}</strong>
          </span>
          <input
            type="range"
            min="0"
            max={last}
            value={position}
            onChange={(event) => take(Number(event.target.value))}
            aria-label="Scrub the illustrative trading session"
            aria-valuetext={`${phaseText[phase]}, price Rs ${rupees.format(current)}`}
          />
        </label>
        <figcaption className="preview-note">Illustrative example · not live market data</figcaption>
      </motion.figure>
    </div>
  )
}
