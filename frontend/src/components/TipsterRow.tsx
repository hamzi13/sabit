import { ChevronRight, Flame } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { formatAccuracy, shortAddress } from '../lib/format'
import type { Tipster } from '../types'
import { AIBadge } from './AIBadge'
import { TipsterAvatar } from './TipsterAvatar'
import { TrustBadges, TrustCell } from './TrustScore'

export function TipsterRow({ tipster, rank }: { tipster: Tipster; rank: number }) {
  const navigate = useNavigate()
  const profile = `/tipster/${tipster.address}`
  const streak = Math.abs(tipster.streak)
  const stats = tipster.chainStats

  return (
    <tr className="tipster-row" data-glass onClick={(event) => {
      if (event.defaultPrevented || (event.target instanceof Element && event.target.closest('a'))) return
      navigate(profile)
    }}>
      <td className="table-rank"><span className={rank === 1 ? 'rank-badge rank-first' : 'rank-badge'}>{rank}</span></td>
      <td className="table-tipster">
        <Link to={profile} className="tipster-link">
          <TipsterAvatar tipster={tipster} />
          <span className="min-w-0">
            <span className="tipster-name">{tipster.name}<AIBadge address={tipster.address} isAI={tipster.isAI} /></span>
            <code className="tipster-address">{shortAddress(tipster.address)}</code>
          </span>
        </Link>
        <TrustBadges trust={tipster.trust} />
      </td>
      <td className="table-calls"><span className="mobile-table-label">Calls</span>{tipster.totalCalls}</td>
      <td className="table-wins"><span className="mobile-table-label">{stats ? 'Revealed' : 'Wins'}</span><span className={stats ? undefined : 'text-success'}>{stats?.revealed ?? tipster.wins}</span></td>
      <td className="table-losses"><span className="mobile-table-label">{stats ? 'Expired' : 'Losses'}</span><span className="text-danger">{stats?.expired ?? tipster.losses}</span></td>
      <td className="table-accuracy">
        <span className="mobile-table-label">Accuracy</span>
        {stats ? <span className="text-muted">—</span> : <span className="accuracy-cell">
          <span className="accuracy-track" aria-hidden="true"><span style={{ width: `${tipster.accuracy}%` }} /></span>
          <span>{formatAccuracy(tipster.accuracy)}</span>
        </span>}
      </td>
      {!stats && <td className="table-streak">
        <span className="mobile-table-label">Streak</span>
        {streak > 0 ? (
          <span className={`streak ${tipster.streak > 0 ? 'text-amber' : 'text-muted'}`} aria-label={`${streak} ${tipster.streak > 0 ? 'wins' : 'losses'} in a row`}>
            {tipster.streak > 0 && <Flame size={15} aria-hidden="true" />}
            {streak}{tipster.streak > 0 ? 'W' : 'L'}
          </span>
        ) : <span className="text-muted">–</span>}
      </td>}
      <TrustCell trust={tipster.trust} />
      <td className="table-arrow" aria-hidden="true"><ChevronRight size={17} /></td>
    </tr>
  )
}
