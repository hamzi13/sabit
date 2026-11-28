import { useLayoutEffect, useRef } from 'react'

export function SelectionPill({
  value,
  activeSelector,
}: {
  value: string
  activeSelector: string
}) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const pill = ref.current
    const group = pill?.parentElement
    if (!pill || !group) return

    const active = group.querySelector<HTMLElement>(activeSelector)
    if (!active) {
      pill.hidden = true
      return
    }

    const position = () => {
      const target = active.getBoundingClientRect()
      const origin = group.getBoundingClientRect()
      const x = target.left - origin.left - group.clientLeft
      const y = target.top - origin.top - group.clientTop
      pill.style.width = `${target.width}px`
      pill.style.height = `${target.height}px`
      pill.style.transform = `translate(${x}px, ${y}px)`
      pill.hidden = false
    }
    position()

    const observer = new ResizeObserver(position)
    observer.observe(group)
    for (const child of group.children) {
      if (child !== pill) observer.observe(child)
    }
    return () => observer.disconnect()
  }, [value, activeSelector])

  return <span ref={ref} className="selection-pill" aria-hidden="true" hidden />
}
