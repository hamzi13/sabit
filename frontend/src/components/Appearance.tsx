import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { GlassSelect } from './GlassSelect'

type Theme = 'light' | 'dark' | 'system'
const themes = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const

export function Appearance() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const value = localStorage.getItem('sabit:appearance')
      return value === 'dark' || value === 'system' ? value : 'light'
    } catch {
      return 'light'
    }
  })
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () => {
      const resolvedTheme =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
      document.documentElement.dataset.theme = resolvedTheme
      document.querySelector('meta[name="theme-color"]')?.setAttribute(
        'content',
        resolvedTheme === 'dark' ? '#101219' : '#e8ebf0',
      )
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
  const Icon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor
  return (
    <GlassSelect
      label="Appearance"
      value={theme}
      options={themes}
      onValueChange={setTheme}
      compact
      icon={<Icon size={17} aria-hidden="true" />}
    />
  )
}
