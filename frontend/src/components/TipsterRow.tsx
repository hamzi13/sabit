import { ChevronRight, Flame } from 'lucide-react'
import { motion, type Variants } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { formatAccuracy, shortAddress } from '../lib/format'
import type { Tipster } from '../types'
import { AIBadge } from './AIBadge'
import { easeOut, RollingNumber } from './motion'
import { TipsterAvatar } from './TipsterAvatar'
import { TrustBadges, TrustCell } from './TrustScore'

const rowMotion: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: easeOut } },
}

export function TipsterRow({ tipster, rank }: { tipster: Tipster; rank: number }) {
  const navigate = useNavigate()
  const profile = `/tipster/${tipster.address}`
  const streak = Math.abs(tipster.streak)
  const stats = tipster.chainStats

  return (
    <motion.tr className="tipster-row" variants={rowMotion} onClick={(event) => {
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
      <td className="table-calls"><span className="mobile-table-label">Calls</span><RollingNumber value={tipster.totalCalls} /></td>
      <td className="table-wins"><span className="mobile-table-label">{stats ? 'Revealed' : 'Wins'}</span><span className={stats ? undefined : 'text-success'}><RollingNumber value={stats?.revealed ?? tipster.wins} /></span></td>
      <td className="table-losses"><span className="mobile-table-label">{stats ? 'Expired' : 'Losses'}</span><span className="text-danger"><RollingNumber value={stats?.expired ?? tipster.losses} /></span></td>
      <td className="table-accuracy">
        <span className="mobile-table-label">Accuracy</span>
        {stats ? <span className="text-muted">—</span> : <span className="accuracy-cell">
          <motion.span className="accuracy-track" aria-hidden="true" initial="empty" whileInView="filled" viewport={{ once: true }}>
            <motion.span
              variants={{ empty: { scaleX: 0 }, filled: { scaleX: Math.max(0, Math.min(1, tipster.accuracy / 100)) } }}
              transition={{ duration: 0.9, ease: easeOut, delay: 0.1 }}
            />
          </motion.span>
          <RollingNumber value={formatAccuracy(tipster.accuracy)} />
        </span>}
      </td>
      {!stats && <td className="table-streak">
        <span className="mobile-table-label">Streak</span>
        {streak > 0 ? (
          <span className={`streak ${tipster.streak > 0 ? 'text-amber' : 'text-muted'}`} aria-label={`${streak} ${tipster.streak > 0 ? 'wins' : 'losses'} in a row`}>
            {tipster.streak > 0 && <Flame size={15} aria-hidden="true" />}
            <span aria-hidden="true">{streak}{tipster.streak > 0 ? 'W' : 'L'}</span>
          </span>
        ) : <span className="text-muted">–</span>}
      </td>}
      <TrustCell trust={tipster.trust} />
      <td className="table-arrow" aria-hidden="true"><ChevronRight size={17} /></td>
    </motion.tr>
  )
}
