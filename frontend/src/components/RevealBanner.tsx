import { Clock3 } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useWallet } from '../context/WalletContext'
import { getMyCalls, getReadyCalls, subscribeToCallChanges } from '../lib/api'
import { useRevealNotifications } from '../lib/revealNotifications'
import { formatMarketDate } from '../lib/time'
import { useRequest } from '../lib/useRequest'
import { MissingRevealBackups, RevealAll, useRevealBatch } from './BatchReveal'

const easeOut = [0.23, 1, 0.32, 1] as const

export function RevealBanner({ notificationsEnabled }: { notificationsEnabled: boolean }) {
  const { address } = useWallet()
  const { pathname } = useLocation()
  const { state } = useRevealBatch()
  const reduce = Boolean(useReducedMotion())
  const load = useCallback(() => getMyCalls(address ?? ''), [address])
  const { data, reload } = useRequest(address ? load : null)
  useRevealNotifications(data, notificationsEnabled)

  useEffect(() => {
    if (!address) return
    const interval = window.setInterval(reload, 5_000)
    const unsubscribe = subscribeToCallChanges(reload)
    return () => {
      window.clearInterval(interval)
      unsubscribe()
    }
  }, [address, reload])

  const ready = address && data ? getReadyCalls(data, Date.now()) : null
  const saved = ready?.saved ?? []
  const missing = ready?.missing ?? []
  const count = saved.length + missing.length
  const visible = Boolean(address && data && (count > 0 || state?.batch))
  const revealBy = count ? new Date(Math.min(...[...saved, ...missing].map((call) => Date.parse(call.revealBy)))).toISOString() : null

  return (
    <AnimatePresence initial={false}>
      {visible && address && (
        <motion.aside
          key="reveal-banner"
          className="container-wide network-banner"
          aria-label="Calls ready to reveal"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.99 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.99 }}
          transition={{ duration: 0.2, ease: easeOut }}
        >
          <div className="notice notice-amber liquid-glass glass-wash" data-glass>
            <Clock3 size={20} aria-hidden="true" />
            <div className="min-w-0 grow basis-36">
              {revealBy && <p role="status"><strong>{count} {count === 1 ? 'call' : 'calls'} ready to reveal.</strong> Reveal before{' '}
                <time dateTime={revealBy}>{formatMarketDate(revealBy, true)}</time> {count === 1 ? 'or it counts as a loss.' : 'or they count as losses.'}
              </p>}
              <MissingRevealBackups address={address} calls={missing} />
            </div>
            {(saved.length > 0 || Boolean(state) || pathname !== '/my-calls') && (
              <div className="form-actions ml-auto">
                <RevealAll saved={saved} />
                {pathname !== '/my-calls' ? (
                  <Link to="/my-calls" className="button button-outline button-compact">My Calls</Link>
                ) : null}
              </div>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
