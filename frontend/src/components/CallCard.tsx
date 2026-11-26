import { ArrowDownRight, ArrowUpRight, LockKeyhole, TimerOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatMarketDate } from '../lib/time'
import type { PublicCall } from '../types'
import { HashBadge } from './HashBadge'
import { StatusChip } from './StatusChip'

export function CallCard({ call, actions, justRevealed = false }: { call: PublicCall; actions?: ReactNode; justRevealed?: boolean }) {
  if (call.status === 'SEALED') {
    return (
      <article className="surface call-card">
        <span className="call-icon tone-amber"><LockKeyhole size={21} aria-label="Sealed call" /></span>
        <div className="call-details">
          <HashBadge hash={call.commitHash} />
          <p className="call-date">Reveals after <time dateTime={call.deadline}>{formatMarketDate(call.deadline)}</time></p>
        </div>
        {actions && <div className="call-actions">{actions}</div>}
      </article>
    )
  }

  if (call.status === 'EXPIRED') {
    return (
      <article className="surface call-card">
        <span className="call-icon tone-red"><TimerOff size={21} aria-hidden="true" /></span>
        <div className="call-details">
          <p className="font-semibold">Not revealed — counted as loss</p>
          <p className="call-date">{formatMarketDate(call.deadline)}</p>
        </div>
        <div className="call-actions"><StatusChip status={call.status} /></div>
      </article>
    )
  }

  const up = call.direction === 'UP'
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <article className={`surface call-card${justRevealed ? ' call-card-revealed' : ''}`}>
      <span className={`call-icon ${up ? 'tone-green' : 'tone-red'}`}>
        <Icon size={22} aria-label={up ? 'Up' : 'Down'} />
      </span>
      <div className="call-details">
        <div className="call-prediction">
          <span className="font-bold">{call.stock}</span>
          <span className={up ? 'text-success' : 'text-danger'}>{up ? '+' : '−'}{call.targetPct}%</span>
        </div>
        <p className="call-date">{formatMarketDate(call.deadline)}</p>
      </div>
      <div className="call-actions call-result">
        <StatusChip status={call.status} />
        <HashBadge hash={call.txHash} txHash={call.txHash} label="Transaction hash" />
      </div>
    </article>
  )
}
