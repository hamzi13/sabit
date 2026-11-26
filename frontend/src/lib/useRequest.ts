import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from './format'

export function useRequest<T>(load: (() => Promise<T>) | null) {
  const [result, setResult] = useState<{ load: typeof load; data?: T; error?: string } | null>(null)
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((current) => current + 1), [])

  useEffect(() => {
    if (!load) return
    let active = true
    load().then(
      (data) => { if (active) setResult({ load, data }) },
      (error: unknown) => { if (active) setResult({ load, error: errorMessage(error) }) },
    )
    return () => { active = false }
  }, [load, version])

  const current = result?.load === load ? result : null
  return { data: current?.data, error: current?.error, loading: Boolean(load && !current), reload }
}
