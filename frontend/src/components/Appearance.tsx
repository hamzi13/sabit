import { Moon, Sun } from 'lucide-react'
import { Toggle } from 'radix-ui'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Tooltip } from './ui'

const storageKey = 'sabit:appearance'
const darkScheme = '(prefers-color-scheme: dark)'

function savedAppearance() {
  try {
    const value = localStorage.getItem(storageKey)
    if (value === 'dark' || value === 'system') return value
  } catch {
    // The toggle still works for the current session.
  }
  return 'light'
}

export function Appearance() {
  const [theme, setTheme] = useState(savedAppearance)
  const [systemDark, setSystemDark] = useState(() => matchMedia(darkScheme).matches)
  const activeTransition = useRef<ViewTransition | null>(null)
  const dark = theme === 'dark' || (theme === 'system' && systemDark)

  useEffect(() => {
    if (theme !== 'system') return
    const media = matchMedia(darkScheme)
    const update = () => setSystemDark(media.matches)
    media.addEventListener('change', update)
    update()
    return () => media.removeEventListener('change', update)
  }, [theme])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      dark ? '#000000' : '#e8ebf0',
    )
  }, [dark])

  function changeAppearance(pressed: boolean) {
    const next = pressed ? 'dark' : 'light'
    try {
      localStorage.setItem(storageKey, next)
    } catch {
      // The toggle still works for the current session.
    }

    const current = activeTransition.current
    if (current) {
      activeTransition.current = null
      current.skipTransition()
    }
    if (
      current ||
      !document.startViewTransition ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setTheme(next)
      return
    }

    const transition = document.startViewTransition(() => {
      // Commit the palette and icon before the browser captures the new view.
      if (activeTransition.current === transition) flushSync(() => setTheme(next))
    })
    activeTransition.current = transition

    const clearTransition = () => {
      if (activeTransition.current === transition) activeTransition.current = null
    }
    void transition.finished.then(clearTransition, clearTransition)
  }

  return (
    <Tooltip label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      <Toggle.Root
        type="button"
        className="appearance-toggle liquid-glass"
        aria-label="Dark mode"
        pressed={dark}
        onPressedChange={changeAppearance}
      >
        <span className="appearance-lens" aria-hidden="true">
          <Sun className="appearance-sun" size={21} />
          <Moon className="appearance-moon" size={21} />
        </span>
      </Toggle.Root>
    </Tooltip>
  )
}
