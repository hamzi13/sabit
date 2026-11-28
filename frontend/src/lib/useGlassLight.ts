import { useEffect } from 'react'

const glassTarget = '[data-glass], [data-glass-hit]'
const finePointer = '(hover: hover) and (pointer: fine)'
const staticMaterial =
  '(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'

export function useGlassLight() {
  useEffect(() => {
    const pointer = matchMedia(finePointer)
    const accessibility = matchMedia(staticMaterial)
    const clearTimers = new Map<HTMLElement, number>()
    let active: HTMLElement | undefined
    let tilting = false
    let frame = 0
    let latest: PointerEvent | undefined
    let lastMouseX = ''
    let lastMouseY = ''
    let lastTiltX = ''
    let lastTiltY = ''

    function cancelLitCleanup(surface: HTMLElement) {
      const pending = clearTimers.get(surface)
      if (pending !== undefined) {
        window.clearTimeout(pending)
        clearTimers.delete(surface)
      }
    }

    function releaseTilt(surface: HTMLElement) {
      if (surface.isConnected) {
        surface.style.removeProperty('--tilt-x')
        surface.style.removeProperty('--tilt-y')
        surface.removeAttribute('data-tilting')
      }
      lastTiltX = ''
      lastTiltY = ''
      tilting = false
    }

    function release() {
      if (!active) return
      const departing = active
      active = undefined
      if (tilting) releaseTilt(departing)
      lastMouseX = ''
      lastMouseY = ''
      if (departing.isConnected) {
        // Keep the last light position while its opacity fades, then retire mask layers.
        departing.style.removeProperty('--glow-opacity')
        cancelLitCleanup(departing)
        const timer = window.setTimeout(() => {
          clearTimers.delete(departing)
          if (departing !== active && departing.isConnected) {
            departing.removeAttribute('data-glass-lit')
          }
        }, 440)
        clearTimers.set(departing, timer)
      }
    }

    function reset() {
      cancelAnimationFrame(frame)
      frame = 0
      latest = undefined
      release()
    }

    function paint() {
      frame = 0
      const event = latest
      if (
        !event ||
        !(event.target instanceof Element) ||
        !event.target.isConnected ||
        event.target.closest('.route-page-exiting')
      ) {
        reset()
        return
      }

      const hit = event.target.closest<HTMLElement>(glassTarget)
      const tilts = hit?.hasAttribute('data-glass-hit')
      const prediction = hit?.getAttribute('data-glass-hit') === 'prediction'
      const surface = tilts ? hit?.firstElementChild : hit
      if (!hit || !(surface instanceof HTMLElement)) {
        release()
        return
      }

      const bounds = hit.getBoundingClientRect()
      if (!bounds.width || !bounds.height) {
        release()
        return
      }
      // Hold the presentation angle while the native slider has the pointer.
      if (prediction && event.buttons && event.target.closest('.chart-inspect input')) return
      if (prediction && (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom)) {
        release()
        return
      }
      const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width))
      const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))
      const mx = `${(x * 100).toFixed(1)}%`
      const my = `${(y * 100).toFixed(1)}%`

      if (surface !== active) {
        release()
        cancelLitCleanup(surface)
        active = surface
        surface.setAttribute('data-glass-lit', '')
        surface.style.setProperty('--glow-opacity', '1')
      }
      if (mx !== lastMouseX) {
        lastMouseX = mx
        surface.style.setProperty('--mouse-x', mx)
      }
      if (my !== lastMouseY) {
        lastMouseY = my
        surface.style.setProperty('--mouse-y', my)
      }

      if (tilts && !event.buttons && (prediction || !event.target.closest('.chart-inspect, .chart'))) {
        const tx = (x * 2 - 1).toFixed(3)
        const ty = (y * 2 - 1).toFixed(3)
        if (tx !== lastTiltX) {
          lastTiltX = tx
          surface.style.setProperty('--tilt-x', tx)
        }
        if (ty !== lastTiltY) {
          lastTiltY = ty
          surface.style.setProperty('--tilt-y', ty)
        }
        if (!tilting) surface.setAttribute('data-tilting', '')
        tilting = true
      } else if (tilting) {
        releaseTilt(surface)
      }
    }

    function track(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return
      if (!active && !frame && (!(event.target instanceof Element) || !event.target.closest(glassTarget))) return
      latest = event
      if (!frame) frame = requestAnimationFrame(paint)
    }

    function sync() {
      if (pointer.matches && !accessibility.matches) {
        document.addEventListener('pointermove', track, { passive: true })
        document.addEventListener('pointerup', track, { passive: true })
      } else {
        document.removeEventListener('pointermove', track)
        document.removeEventListener('pointerup', track)
        reset()
      }
    }

    sync()
    pointer.addEventListener('change', sync)
    accessibility.addEventListener('change', sync)
    document.documentElement.addEventListener('pointerleave', reset)
    document.addEventListener('pointercancel', reset)
    window.addEventListener('scroll', reset, { passive: true, capture: true })
    window.addEventListener('blur', reset)
    return () => {
      pointer.removeEventListener('change', sync)
      accessibility.removeEventListener('change', sync)
      document.removeEventListener('pointermove', track)
      document.removeEventListener('pointerup', track)
      document.documentElement.removeEventListener('pointerleave', reset)
      document.removeEventListener('pointercancel', reset)
      window.removeEventListener('scroll', reset, true)
      window.removeEventListener('blur', reset)
      for (const timer of clearTimers.values()) window.clearTimeout(timer)
      clearTimers.clear()
      reset()
    }
  }, [])
}
