import { Monitor, Moon, Sun } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { glide } from './motion'

type Theme = 'light' | 'dark' | 'system'
const choices = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const

export function Appearance() {
  const reduce = useReducedMotion()
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const value = localStorage.getItem('sabit:appearance')
      return value === 'light' || value === 'system' ? value : 'dark'
    } catch {
      return 'dark'
    }
  })
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      document.documentElement.dataset.theme = resolved
      document.querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', resolved === 'dark' ? '#050d0a' : '#e6ede7')
    }
    update()
    try {
      localStorage.setItem('sabit:appearance', theme)
    } catch {
      /* Session setting remains usable. */
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [theme])

  return (
    <div className="segmented segmented-icons" role="group" aria-label="Appearance">
      {choices.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={theme === value}
          aria-label={label}
          title={label}
          onClick={() => setTheme(value)}
        >
          {theme === value && (
            <motion.span
              className="segment-highlight"
              layoutId={reduce ? undefined : 'appearance-selection'}
              transition={glide}
              aria-hidden="true"
            />
          )}
          <Icon size={16} aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}
