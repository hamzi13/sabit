import { useLayoutEffect, useRef } from 'react'

export function SelectionPill({
  value,
  activeSelector,
}: {
  value: string
  activeSelector: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const lastGeometry = useRef('')

  useLayoutEffect(() => {
    const pill = ref.current
    const group = pill?.parentElement
    if (!pill || !group) return

    const active = group.querySelector<HTMLElement>(activeSelector)
    if (!active) {
      pill.hidden = true
      lastGeometry.current = ''
      return
    }

    let revealFrame = 0
    let resizeFrame = 0
    const position = () => {
      let x: number
      let y: number
      let width: number
      let height: number
      if (active.offsetParent === group) {
        x = active.offsetLeft
        y = active.offsetTop
        width = active.offsetWidth
        height = active.offsetHeight
      } else {
        const target = active.getBoundingClientRect()
        const origin = group.getBoundingClientRect()
        x = target.left - origin.left - group.clientLeft
        y = target.top - origin.top - group.clientTop
        width = target.width
        height = target.height
      }

      const key = `${x},${y},${width},${height}`
      if (key === lastGeometry.current && !pill.hidden) return
      lastGeometry.current = key

      const wasHidden = pill.hidden
      if (wasHidden) pill.style.transition = 'none'
      pill.style.width = `${width}px`
      pill.style.height = `${height}px`
      pill.style.transform = `translate3d(${x}px, ${y}px, 0)`
      pill.hidden = false
      if (wasHidden) {
        cancelAnimationFrame(revealFrame)
        revealFrame = requestAnimationFrame(() => {
          revealFrame = 0
          pill.style.removeProperty('transition')
        })
      }
    }
    position()

    const schedulePosition = () => {
      if (resizeFrame) return
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0
        position()
      })
    }

    const observer = new ResizeObserver(schedulePosition)
    observer.observe(group)
    for (const child of group.children) {
      if (child !== pill) observer.observe(child)
    }
    return () => {
      cancelAnimationFrame(revealFrame)
      cancelAnimationFrame(resizeFrame)
      observer.disconnect()
    }
  }, [value, activeSelector])

  return <span ref={ref} className="selection-pill" aria-hidden="true" hidden />
}
