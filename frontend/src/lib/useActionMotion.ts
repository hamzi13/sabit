import { useEffect } from 'react'

const pillAction = '.hero-primary-action, :is(a, button).button:not(:disabled, [aria-disabled="true"])'
const actionRow = '.hero-actions, .form-actions, .calendar-actions, .call-actions'
const pressable = '.hero-primary-action, .hero-secondary-action, a.button, button.button, button.text-button'

export function useActionMotion() {
  useEffect(() => {
    const canAnimate = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)')
    let active: HTMLElement | undefined
    let moving: HTMLElement[] = []

    function clear() {
      active?.removeAttribute('data-action-lift')
      active = undefined
      for (const button of moving) button.removeAttribute('data-action-nudged')
      moving = []
    }

    function track(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return
      const next = event.target.closest<HTMLElement>(pillAction) ?? undefined
      if (next === active) return
      clear()
      if (!next) return

      active = next
      const row = next.closest(actionRow)
      if (row) {
        const origin = next.getBoundingClientRect()
        for (const button of row.querySelectorAll<HTMLElement>(pressable)) {
          if (next.contains(button) || button.contains(next) || button.closest(actionRow) !== row ||
            button.parentElement?.closest('.hero-secondary-action') || button.matches(':disabled, [aria-disabled="true"]')) continue
          const bounds = button.getBoundingClientRect()
          if (!bounds.width || !bounds.height) continue
          const dx = bounds.x + bounds.width / 2 - origin.x - origin.width / 2
          const dy = bounds.y + bounds.height / 2 - origin.y - origin.height / 2
          const distance = Math.hypot(dx, dy) || 1
          button.style.setProperty('--button-nudge-x', `${(4 * dx) / distance}px`)
          button.style.setProperty('--button-nudge-y', `${(4 * dy) / distance}px`)
          moving.push(button)
        }
      }
      // Apply state after measuring so the outward directions use the resting layout.
      next.setAttribute('data-action-lift', '')
      for (const button of moving) button.setAttribute('data-action-nudged', '')
    }

    function sync() {
      if (canAnimate.matches) document.addEventListener('pointerover', track, { passive: true })
      else {
        document.removeEventListener('pointerover', track)
        clear()
      }
    }

    sync()
    canAnimate.addEventListener('change', sync)
    document.documentElement.addEventListener('pointerleave', clear)
    window.addEventListener('blur', clear)
    return () => {
      canAnimate.removeEventListener('change', sync)
      document.removeEventListener('pointerover', track)
      document.documentElement.removeEventListener('pointerleave', clear)
      window.removeEventListener('blur', clear)
      clear()
    }
  }, [])
}
