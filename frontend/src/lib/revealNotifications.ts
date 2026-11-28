import { useEffect, useRef, useState } from 'react'
import type { WalletCall } from '../types'

const preferenceKey = 'sabit:reveal-notifications'
const warningMs = 15 * 60_000

export function useRevealNotificationPreference() {
  const [enabled, setEnabled] = useState(() => {
    try {
      return window.Notification?.permission === 'granted' && localStorage.getItem(preferenceKey) === 'on'
    } catch {
      return false
    }
  })
  const [requesting, setRequesting] = useState(false)
  const [error, setError] = useState('')
  const supported = typeof window.Notification?.requestPermission === 'function'

  async function toggle() {
    const next = !enabled
    setError('')
    if (next && window.Notification?.permission !== 'granted') {
      setRequesting(true)
      try {
        const permission = await window.Notification.requestPermission()
        if (permission !== 'granted') {
          setError(permission === 'denied' ? 'Allow notifications in your browser’s site settings.' : 'Notification permission was not granted.')
          return
        }
      } catch {
        setError('This browser could not enable notifications.')
        return
      } finally {
        setRequesting(false)
      }
    }
    setEnabled(next)
    try { localStorage.setItem(preferenceKey, next ? 'on' : 'off') } catch { /* Preference lasts for this tab. */ }
  }

  return { enabled, supported, requesting, error, toggle }
}

export function useRevealNotifications(calls: WalletCall[] | undefined, enabled: boolean) {
  const sent = useRef(new Set<string>())

  useEffect(() => {
    if (!enabled || window.Notification?.permission !== 'granted' || !calls) return
    let timer: number | undefined

    function check() {
      const now = Date.now()
      let next = Infinity
      for (const { call, revealBy } of calls ?? []) {
        const end = Date.parse(revealBy)
        if (call.status !== 'SEALED' || now >= end) continue
        const start = Date.parse(call.deadline)
        const warnAt = end - Math.min(warningMs, (end - start) / 2)
        if (now < start) {
          next = Math.min(next, start)
          continue
        }
        const warning = now >= warnAt
        if (!warning) next = Math.min(next, warnAt)
        const key = `sabit:reveal:${call.commitHash}:${end}:${warning ? 'closing' : 'open'}`
        if (sent.current.has(key)) continue
        sent.current.add(key)
        try { if (sessionStorage.getItem(key)) continue } catch { /* Keep the in-memory marker. */ }
        try {
          const notification = new Notification(warning ? `Reveal window closing: ${call.stock}` : `Ready to reveal: ${call.stock}`, {
            body: 'Open My Calls to reveal before the window closes.',
            tag: key,
          })
          notification.onclick = () => {
            window.focus()
            window.location.assign('/my-calls')
            notification.close()
          }
          try { sessionStorage.setItem(key, 'sent') } catch { /* Keep the in-memory marker. */ }
        } catch { /* Some browsers only support notifications through a service worker. */ }
      }
      if (Number.isFinite(next)) timer = window.setTimeout(check, next - now)
    }

    check()
    return () => window.clearTimeout(timer)
  }, [calls, enabled])
}
