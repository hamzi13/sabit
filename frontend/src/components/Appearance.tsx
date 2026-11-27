import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark' | 'system'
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
      document.documentElement.dataset.theme =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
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
    <label className="appearance-control">
      <Icon size={17} aria-hidden="true" />
      <span className="sr-only">Appearance</span>
      <select
        value={theme}
        onChange={(e) => setTheme(e.target.value as Theme)}
        aria-label="Appearance"
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
      </select>
    </label>
  )
}
