import { Clock3 } from 'lucide-react'
import { useCallback, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useWallet } from '../context/WalletContext'
import { getRevealStatus, subscribeToCallChanges } from '../lib/api'
import { formatLocalDate } from '../lib/time'
import { useRequest } from '../lib/useRequest'
import { BackupImport } from './BackupImport'

export function RevealBanner() {
  const { address } = useWallet()
  const load = useCallback(() => getRevealStatus(address ?? ''), [address])
  const { data, reload } = useRequest(address ? load : null)

  useEffect(() => {
    if (!address) return
    const interval = window.setInterval(reload, 30_000)
    const unsubscribe = subscribeToCallChanges(reload)
    return () => {
      window.clearInterval(interval)
      unsubscribe()
    }
  }, [address, reload])

  if (!address || !data) return null
  const { saved, missing } = data
  const count = saved.length + missing.length
  if (!count) return null
  const earliest = Math.min(...[...saved, ...missing].map(({ revealBy }) => Date.parse(revealBy)))
  const revealBy = new Date(earliest).toISOString()

  return (
    <aside className="container-wide network-banner" aria-label="Calls ready to reveal">
      <div className="notice notice-amber">
        <Clock3 size={20} aria-hidden="true" />
        <div className="min-w-0 grow basis-36" role="status">
          <p><strong>{count} {count === 1 ? 'call' : 'calls'} ready to reveal.</strong> Reveal before{' '}
            <time dateTime={revealBy}>{formatLocalDate(revealBy)}</time> {count === 1 ? 'or it counts as a loss.' : 'or they count as losses.'}
          </p>
          {missing.length > 0 && <p className="notice-detail">{missing.length} {missing.length === 1 ? 'call needs' : 'calls need'} your backup to reveal</p>}
        </div>
        <div className="form-actions ml-auto">
          <Link to="/my-calls" className="button button-outline button-compact">My Calls</Link>
          {missing.length > 0 && <BackupImport key={address} address={address} className="button-compact" />}
        </div>
      </div>
    </aside>
  )
}
