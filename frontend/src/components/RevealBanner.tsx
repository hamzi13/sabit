import { Clock3 } from 'lucide-react'
import { motion } from 'framer-motion'
import { useCallback, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useWallet } from '../context/WalletContext'
import { getRevealStatus, subscribeToCallChanges } from '../lib/api'
import { formatMarketDate } from '../lib/time'
import { useRequest } from '../lib/useRequest'
import { MissingRevealBackups, RevealAll, useRevealBatch } from './BatchReveal'
import { glide } from './motion'

export function RevealBanner() {
  const { address } = useWallet()
  const { state } = useRevealBatch()
  const load = useCallback(() => getRevealStatus(address ?? ''), [address])
  const { data, reload } = useRequest(address ? load : null)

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
  const { saved, missing } = data
  const count = saved.length + missing.length
  if (!count && !state?.batch) return null
  const revealBy = count ? new Date(Math.min(...[...saved, ...missing].map((call) => Date.parse(call.revealBy)))).toISOString() : null

  return (
    <motion.aside
      className="container-wide network-banner"
      aria-label="Calls ready to reveal"
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={glide}
    >
      <div className="notice notice-amber">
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
    </motion.aside>
  )
}
