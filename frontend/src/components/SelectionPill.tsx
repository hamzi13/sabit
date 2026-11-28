import { useCallback, useLayoutEffect, useRef } from 'react'
import { GlassLens } from './GlassLens'

export function SelectionPill({
  value,
  activeSelector,
  shape = 'pill',
}: {
  value: string
  activeSelector: string
  shape?: 'pill' | 'square'
}) {
  const lensWidth = shape === 'square' ? 38 : 96
  const ref = useRef<HTMLSpanElement>(null)
  const surfaceRef = useRef<HTMLSpanElement>(null)
  const activeTab = useRef<HTMLElement>(null)
  const tilt = useRef<Animation>(null)
  const position = useCallback(() => {
    const pill = ref.current
    const group = pill?.parentElement
    if (!pill || !group) return

    const active = group.querySelector<HTMLElement>(activeSelector)
    if (!active) {
      pill.hidden = true
      activeTab.current = null
      tilt.current?.cancel()
      return
    }

    const width = active.offsetWidth
    const height = active.offsetHeight
    if (!width || !height) return

    // Use layout coordinates. The calendar's month can be sliding in while
    // the pill aligns, and part of its grid can be scrolled out of view.
    let left = active.offsetLeft
    let top = active.offsetTop
    for (let parent = active.offsetParent; parent instanceof HTMLElement && parent !== group; parent = parent.offsetParent) {
      left += parent.offsetLeft + parent.clientLeft
      top += parent.offsetTop + parent.clientTop
    }
    const square = Math.min(lensWidth, width, height)
    const lensTargetWidth = shape === 'square' ? square : width
    const lensTargetHeight = shape === 'square' ? square : height
    left += (width - lensTargetWidth) / 2
    top += (height - lensTargetHeight) / 2
    const surface = surfaceRef.current
    if (surface && activeTab.current && activeTab.current !== active &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const target = active.getBoundingClientRect()
      const current = pill.getBoundingClientRect()
      const dx = target.left + target.width / 2 - current.left - current.width / 2
      const dy = target.top + target.height / 2 - current.top - current.height / 2
      const horizontal = Math.abs(dx) >= Math.abs(dy)
      const turn = horizontal ? Math.sign(dx) : 0
      const pitch = horizontal ? 0 : -Math.sign(dy)
      const currentTilt = getComputedStyle(surface).transform
      tilt.current?.cancel()
      // The fill, shadow and rim rotate together. Start from the visible angle
      // when another tab interrupts the previous tilt.
      tilt.current = surface.animate([
        { transform: currentTilt, easing: 'cubic-bezier(0.25, 0.7, 0.35, 1)' },
        {
          offset: 0.35,
          transform: `perspective(360px) rotateX(${pitch * 18}deg) rotateY(${turn * 18}deg) rotateZ(${turn * 5}deg)`,
          easing: 'cubic-bezier(0.24, 0.65, 0.3, 1)',
        },
        { transform: 'none' },
      ], { duration: 230 })
    }
    activeTab.current = active
    pill.style.height = `${lensTargetHeight}px`
    pill.style.transform = `translate3d(${left}px, ${top}px, 0) scaleX(${lensTargetWidth / lensWidth})`
    pill.hidden = false
  }, [activeSelector, lensWidth, shape])

  useLayoutEffect(position, [position, value])

  useLayoutEffect(() => {
    const pill = ref.current
    const group = pill?.parentElement
    if (!pill || !group) return

    const observer = new ResizeObserver(position)
    observer.observe(group)
    for (const child of group.children) {
      if (child !== pill) observer.observe(child)
    }
    return () => observer.disconnect()
  }, [position])

  return (
    <span ref={ref} className="selection-pill" data-shape={shape} style={{ width: lensWidth }} aria-hidden="true" hidden>
      <span ref={surfaceRef} className="selection-pill-surface">
        <GlassLens variant={shape} />
      </span>
    </span>
  )
}
