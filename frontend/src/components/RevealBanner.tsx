import { Clock3 } from 'lucide-react'
import { useCallback, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useWallet } from '../context/WalletContext'
import { getMyCalls, getReadyCalls, subscribeToCallChanges } from '../lib/api'
import { useRevealNotifications } from '../lib/revealNotifications'
import { formatMarketDate } from '../lib/time'
import { useRequest } from '../lib/useRequest'
import { MissingRevealBackups, RevealAll, useRevealBatch } from './BatchReveal'

export function RevealBanner({ notificationsEnabled }: { notificationsEnabled: boolean }) {
  const { address } = useWallet()
  const { state } = useRevealBatch()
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

  if (!address || !data) return null
  const { saved, missing } = getReadyCalls(data, Date.now())
  const count = saved.length + missing.length
  if (!count && !state?.batch) return null
  const revealBy = count ? new Date(Math.min(...[...saved, ...missing].map((call) => Date.parse(call.revealBy)))).toISOString() : null

  return (
    <aside className="container-wide network-banner" aria-label="Calls ready to reveal">
      <div className="notice notice-amber liquid-glass glass-wash" data-glass>
        <Clock3 size={20} aria-hidden="true" />
        <div className="min-w-0 grow basis-36">
          {revealBy && <p role="status"><strong>{count} {count === 1 ? 'call' : 'calls'} ready to reveal.</strong> Reveal before{' '}
            <time dateTime={revealBy}>{formatMarketDate(revealBy, true)}</time> {count === 1 ? 'or it counts as a loss.' : 'or they count as losses.'}
          </p>}
          <MissingRevealBackups address={address} calls={missing} />
        </div>
        <div className="form-actions ml-auto">
          <RevealAll saved={saved} />
          <Link to="/my-calls" className="button button-outline button-compact">My Calls</Link>
        </div>
      </div>
    </aside>
  )
}
