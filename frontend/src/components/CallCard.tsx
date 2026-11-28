import {
  ArrowDownRight,
  ArrowUpRight,
  LockKeyhole,
  TimerOff,
} from 'lucide-react'
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { getCallScore } from '../lib/api'
import { isChainMode } from '../lib/chain'
import { formatMarketDate } from '../lib/time'
import type { PublicCall } from '../types'
import { CallProofLink } from './CallProofLink'
import { CallPriceSummary, ScoreVerdict } from './CallScore'
import { itemMotion } from './motion'
import { ProofDetails } from './ProofDetails'
import { StatusChip } from './StatusChip'

export function CallCard({
  call,
  actions,
  justRevealed = false,
}: {
  call: PublicCall
  actions?: ReactNode
  justRevealed?: boolean
}) {
  const score = getCallScore(call)
  if (call.status === 'SEALED') {
    return (
      <motion.article variants={itemMotion} className="surface glass-light call-card">
        <span className="call-icon tone-amber">
          <LockKeyhole size={21} aria-label="Sealed call" />
        </span>
        <div className="call-details">
          <p className="font-bold">{call.stock}</p>
          <p className="call-date">
            Reveals after{' '}
            <time dateTime={call.deadline}>
              {formatMarketDate(call.deadline, isChainMode)}
            </time>
          </p>
          <CallPriceSummary score={score} />
          <div className="call-proof-actions">
            <ProofDetails hash={call.commitHash} />
            <CallProofLink id={call.id} />
          </div>
        </div>
        {actions && <div className="call-actions">{actions}</div>}
      </motion.article>
    )
  }

  if (call.status === 'EXPIRED') {
    return (
      <motion.article variants={itemMotion} className="surface glass-light call-card">
        <span className="call-icon tone-red">
          <TimerOff size={21} aria-hidden="true" />
        </span>
        <div className="call-details">
          {call.stock && <p className="font-bold">{call.stock}</p>}
          <p className="font-semibold">Not revealed — counted as loss</p>
          <p className="call-date">
            {formatMarketDate(call.deadline, isChainMode)}
          </p>
          {call.stock && <CallPriceSummary score={score} />}
          <div className="call-proof-actions">
            <ProofDetails hash={call.commitHash} />
            <CallProofLink id={call.id} />
          </div>
        </div>
        <div className="call-actions call-result">
          <StatusChip status={call.status} />
          {actions}
        </div>
      </motion.article>
    )
  }

  const up = call.direction === 'UP'
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <motion.article
      variants={itemMotion}
      className={`surface glass-light call-card${justRevealed ? ' call-card-revealed' : ''}`}
    >
      <span className="call-icon" data-direction={call.direction}>
        <Icon size={22} aria-label={up ? 'Up' : 'Down'} />
      </span>
      <div className="call-details">
        <div className="call-prediction">
          <span className="font-bold">{call.stock}</span>
          <span>
            {up ? '+' : '−'}
            {call.targetPct}%
          </span>
        </div>
        <p className="call-date">
          {formatMarketDate(call.deadline, isChainMode)}
        </p>
        <CallPriceSummary score={score} />
      </div>
      <div className="call-actions call-result">
        <ScoreVerdict result={score.result} stock={call.stock} />
        <div className="call-proof-actions">
          <ProofDetails hash={call.commitHash} txHash={call.txHash} />
          <CallProofLink id={call.id} />
        </div>
      </div>
    </motion.article>
  )
}
