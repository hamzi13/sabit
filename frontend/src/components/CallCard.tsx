import {
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesColumnIncreasing,
  LockKeyhole,
  TimerOff,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { getCallPriceChart, getCallScore } from '../lib/api'
import { isChainMode } from '../lib/chainEnv'
import { formatMarketDate } from '../lib/time'
import type { PublicCall } from '../types'
import { CallProofLink } from './CallProofLink'
import { CallPriceSummary, scoreBreakdown, ScoreVerdict } from './CallScore'
import { PriceChart } from './PriceChart'
import { ProofDetails } from './ProofDetails'
import { StatusChip } from './StatusChip'
import { Button, Sheet } from './ui'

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
  const surface = 'surface call-card liquid-glass glass-wash'
  if (call.status === 'SEALED') {
    return (
      <article className={surface} data-glass>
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
      </article>
    )
  }

  if (call.status === 'EXPIRED') {
    return (
      <article className={surface} data-glass>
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
      </article>
    )
  }

  const up = call.direction === 'UP'
  const Icon = up ? ArrowUpRight : ArrowDownRight
  const breakdown = scoreBreakdown(call, score)
  return (
    <article
      className={`${surface}${justRevealed ? ' call-card-revealed' : ''}`}
      data-glass
    >
      <span className="call-icon">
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
        {breakdown && <details className="scoring-details text-sm"><summary>Score breakdown</summary>{breakdown}</details>}
      </div>
      <div className="call-actions call-result">
        <ScoreVerdict result={score.result} stock={call.stock} />
        <div className="call-proof-actions">
          <ProofDetails hash={call.commitHash} txHash={call.txHash} />
          {score.startClose !== null && (
            <Sheet
              trigger={<Button variant="outline" className="button-compact"><ChartNoAxesColumnIncreasing size={16} aria-hidden="true" /> Price chart</Button>}
              title={call.stock + ' closing prices'}
              description="Daily PSX closes around the seal and deadline."
            >
              <PriceChart chart={getCallPriceChart(call)} />
            </Sheet>
          )}
          <CallProofLink id={call.id} />
        </div>
      </div>
    </article>
  )
}
