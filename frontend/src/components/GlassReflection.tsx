import {
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion'
import type { PointerEvent } from 'react'
import { spring } from './ui'

const fineHover = '(any-hover: hover) and (any-pointer: fine)'
const staticLight =
  '(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'

export function useGlassLight() {
  const reduce = useReducedMotion()
  const x = useSpring(0, spring)
  const y = useSpring(0, spring)
  const opacity = useSpring(0, spring)

  function reset() {
    x.set(0)
    y.set(0)
    opacity.set(0)
  }

  function track(event: PointerEvent<HTMLElement>) {
    if (
      reduce ||
      event.pointerType !== 'mouse' ||
      !matchMedia(fineHover).matches ||
      matchMedia(staticLight).matches
    ) {
      return
    }

    const bounds = event.currentTarget.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return

    const offsetX = (event.clientX - bounds.left) / bounds.width - 0.5
    const offsetY = (event.clientY - bounds.top) / bounds.height - 0.5
    x.set(Math.max(-1, Math.min(1, 2 * offsetX)))
    y.set(Math.max(-1, Math.min(1, 2 * offsetY)))
    opacity.set(1)
  }

  return {
    x,
    y,
    opacity,
    pointerHandlers: {
      onPointerEnter: track,
      onPointerMove: track,
      onPointerLeave: reset,
      onPointerCancel: reset,
    },
  }
}

export function GlassReflection({
  light,
  horizontal = 14,
  vertical = 5,
}: {
  light: ReturnType<typeof useGlassLight>
  horizontal?: number
  vertical?: number
}) {
  const x = useTransform(light.x, [-1, 1], [-horizontal, horizontal])
  const y = useTransform(light.y, [-1, 1], [-vertical, vertical])

  return (
    <span className="glass-reflection" aria-hidden="true">
      <motion.span style={{ x, y, opacity: light.opacity }} />
    </span>
  )
}
