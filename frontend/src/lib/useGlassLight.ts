import { useEffect } from 'react'

const glassTarget = '[data-glass], [data-glass-hit]'
const finePointer = '(hover: hover) and (pointer: fine)'
const staticMaterial =
  '(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'

export function useGlassLight() {
  useEffect(() => {
    const pointer = matchMedia(finePointer)
    const accessibility = matchMedia(staticMaterial)
    const active = new Set<HTMLElement>()
    let frame = 0
    let latest: PointerEvent | undefined

    function release(surface: HTMLElement) {
      // Keep the last light position while its opacity fades.
      surface.style.removeProperty('--glow-opacity')
      surface.style.removeProperty('--tilt-x')
      surface.style.removeProperty('--tilt-y')
      surface.removeAttribute('data-tilting')
    }

    function reset() {
      cancelAnimationFrame(frame)
      frame = 0
      latest = undefined
      active.forEach(release)
      active.clear()
    }

    function paint() {
      frame = 0
      const event = latest
      if (
        !event ||
        !(event.target instanceof Element) ||
        !event.target.isConnected
      ) {
        reset()
        return
      }

      const updates = []
      for (
        let hit = event.target.closest<HTMLElement>(glassTarget);
        hit;
        hit = hit.parentElement?.closest<HTMLElement>(glassTarget) ?? null
      ) {
        const tilts = hit.hasAttribute('data-glass-hit')
        const surface = tilts ? hit.firstElementChild : hit
        if (!(surface instanceof HTMLElement)) continue
        const bounds = hit.getBoundingClientRect()
        if (!bounds.width || !bounds.height) continue
        const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width))
        const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))
        const tilt =
          tilts && !event.buttons && !event.target.closest('.chart-inspect')
        updates.push({ surface, x, y, tilt })
      }

      for (const surface of active) {
        if (updates.some((update) => update.surface === surface)) continue
        release(surface)
        active.delete(surface)
      }

      for (const { surface, x, y, tilt } of updates) {
        surface.style.setProperty('--mouse-x', `${(x * 100).toFixed(1)}%`)
        surface.style.setProperty('--mouse-y', `${(y * 100).toFixed(1)}%`)
        surface.style.setProperty('--glow-opacity', '1')
        if (tilt) {
          surface.style.setProperty('--tilt-x', (x * 2 - 1).toFixed(3))
          surface.style.setProperty('--tilt-y', (y * 2 - 1).toFixed(3))
          surface.setAttribute('data-tilting', '')
        }
        active.add(surface)
      }
    }

    function track(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return
      latest = event
      if (!frame) frame = requestAnimationFrame(paint)
    }

    function sync() {
      if (pointer.matches && !accessibility.matches) {
        document.addEventListener('pointermove', track, { passive: true })
      } else {
        document.removeEventListener('pointermove', track)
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
      document.documentElement.removeEventListener('pointerleave', reset)
      document.removeEventListener('pointercancel', reset)
      window.removeEventListener('scroll', reset, true)
      window.removeEventListener('blur', reset)
      reset()
    }
  }, [])
}
