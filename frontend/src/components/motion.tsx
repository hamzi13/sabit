import { motion, useInView, useReducedMotion, type Variants } from 'framer-motion'
import { useEffect, useRef } from 'react'

/** Confident deceleration for arrivals. */
export const easeOut = [0.16, 1, 0.3, 1] as const
/** Near-critically damped spring for selection and layout travel. */
export const glide = { type: 'spring' as const, stiffness: 380, damping: 36, mass: 0.9 }
/** Softer spring for board numerals rolling into place. */
const roll = { type: 'spring' as const, stiffness: 120, damping: 20, mass: 0.9 }

/** List entrance: siblings arrive in sequence with a capped total delay. */
export const listMotion: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.04 } },
}
export const itemMotion: Variants = {
  hidden: { opacity: 0, y: 10, filter: 'blur(4px)' },
  show: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.5, ease: easeOut },
    transitionEnd: { filter: 'none' },
  },
}
/** Panel swap inside a flow (wizard steps, view changes). */
export const panelMotion = {
  initial: { opacity: 0, y: 14, filter: 'blur(6px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } },
  exit: { opacity: 0, y: -8, filter: 'blur(4px)', transition: { duration: 0.16, ease: easeOut } },
  transition: { duration: 0.42, ease: easeOut },
}

const digits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

function Digit({ value, active, delay }: { value: number; active: boolean; delay: number }) {
  return (
    <span className="roll-digit">
      <motion.span
        initial={false}
        animate={{ y: `${-(active ? value : 0) * 10}%` }}
        transition={{ ...roll, delay }}
      >
        {digits.map((digit) => <span key={digit}>{digit}</span>)}
      </motion.span>
    </span>
  )
}

/**
 * Board numerals: every digit rolls into value like a market board,
 * and rolls again when the value changes. Screen readers get the plain text.
 */
export function RollingNumber({ value, className = '' }: { value: string | number; className?: string }) {
  const text = String(value)
  const reduce = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const chars = text.split('')

  if (reduce) return <span className={`board-num ${className}`}>{text}</span>

  return (
    <span ref={ref} className={`roll board-num ${className}`}>
      <span className="sr-only">{text}</span>
      <span className="roll-track" aria-hidden="true">
        {chars.map((char, index) => {
          const key = chars.length - index
          return /\d/.test(char)
            ? <Digit key={`d${key}`} value={Number(char)} active={inView} delay={Math.min(index, 6) * 0.035} />
            : <span key={`s${key}`} className="roll-static">{char === ' ' ? '\u00a0' : char}</span>
        })}
      </span>
    </span>
  )
}

const fineHover = '(any-hover: hover) and (any-pointer: fine)'
const staticLight = '(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'

/**
 * Liquid Glass specular light: one delegated listener moves a soft highlight
 * across whichever `.glass-light` panel the mouse is over. No React state per frame.
 */
export function useGlassSpotlight() {
  useEffect(() => {
    if (!matchMedia(fineHover).matches || matchMedia(staticLight).matches) return
    let current: HTMLElement | null = null
    let frame = 0
    let lastX = 0
    let lastY = 0

    function clear() {
      if (current) delete current.dataset.lit
      current = null
    }

    function paint() {
      frame = 0
      if (!current) return
      const bounds = current.getBoundingClientRect()
      current.style.setProperty('--mx', `${lastX - bounds.left}px`)
      current.style.setProperty('--my', `${lastY - bounds.top}px`)
      current.dataset.lit = ''
    }

    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('.glass-light') : null
      if (target !== current) clear()
      current = target
      lastX = event.clientX
      lastY = event.clientY
      if (current && !frame) frame = requestAnimationFrame(paint)
    }

    document.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', clear)
    window.addEventListener('blur', clear)
    return () => {
      cancelAnimationFrame(frame)
      clear()
      document.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', clear)
      window.removeEventListener('blur', clear)
    }
  }, [])
}
