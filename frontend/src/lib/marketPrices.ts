import { addTradingDays, formatPktDate, lastClosedTradingDayBefore, pktCloseIso, sameOrNextTradingDay } from '@ai/calendar'
import { parsePriceCsv, type PriceRow } from '@ai/csv'
import { buildPriceIndex, scoreCall, type ScoreCallOutput } from '@ai/scoring'
import type { Prediction, PublicCall } from '../types'

const files = import.meta.glob<string>('../../../ai/data/*.csv', { query: '?raw', import: 'default', eager: true })
const real = files['../../../ai/data/psx.csv']
export const priceSource = real === undefined ? 'Synthetic data' : 'Real PSX'
export const prices = parsePriceCsv(real ?? files['../../../ai/data/sample_synthetic.csv'] ?? '')
export const priceIndex = buildPriceIndex(prices)
const marketDates = [...new Set(prices.map(({ date }) => date))]

export interface CallScore extends Omit<ScoreCallOutput, 'result'> {
  result: ScoreCallOutput['result'] | null
  source: typeof priceSource
  targetPct: number | null
  startDate: string | null
  endDate: string | null
}

type MarketCall = Pick<PublicCall, 'createdAt' | 'deadline' | 'stock'>

function rowsFor(stock?: string) {
  return priceIndex.bySymbol.get(stock ?? '') ?? []
}

function closeAtSeal(rows: readonly PriceRow[], seal: string) {
  const day = lastClosedTradingDayBefore(new Date(seal))
  for (let index = rows.length - 1; index >= 0; index--) {
    if (rows[index].date <= day) return rows[index]
  }
}

export function closeAtDeadline(stock: string, deadline: string) {
  const day = sameOrNextTradingDay(formatPktDate(new Date(deadline)))
  const marketDay = marketDates.find((date) => date >= day)
  return rowsFor(stock).find((row) => row.date === marketDay)
}

export function getCallScore(call: PublicCall): CallScore {
  const start = closeAtSeal(rowsFor(call.stock), call.createdAt)
  const publicPrices: Omit<CallScore, 'result' | 'targetPct'> = {
    source: priceSource, startDate: start?.date ?? null, startClose: start?.close ?? null,
    endDate: null, endClose: null, movePct: null,
  }
  if (call.status === 'SEALED' || call.status === 'EXPIRED') {
    return { ...publicPrices, result: null, targetPct: null }
  }

  const score = scoreCall({ ...call, sealedAt: call.createdAt }, priceIndex)
  const end = closeAtDeadline(call.stock, call.deadline)
  const settlementDay = end?.date ?? sameOrNextTradingDay(formatPktDate(new Date(call.deadline)))
  const waitingForClose = Date.now() < Math.max(Date.parse(call.deadline), Date.parse(pktCloseIso(settlementDay)))
  if (score.result !== 'DEMO' && (waitingForClose || (score.endClose !== null && !end))) {
    return { ...publicPrices, result: 'PENDING', targetPct: call.targetPct }
  }
  return {
    ...publicPrices, ...score, targetPct: call.targetPct,
    startDate: score.startClose === null ? null : publicPrices.startDate,
    endDate: score.endClose === null ? null : end?.date ?? null,
  }
}

export function callOutcome(call: PublicCall) {
  if (call.status === 'EXPIRED') return 'WRONG'
  const { result } = getCallScore(call)
  return result === 'CORRECT' || result === 'WRONG' ? result : null
}

export function getCallChart(call: MarketCall, score: CallScore, direction?: Prediction['direction']) {
  const rows = rowsFor(call.stock)
  const computedDeadline = sameOrNextTradingDay(formatPktDate(new Date(call.deadline)))
  const startIndex = score.startDate ? rows.findIndex((row) => row.date === score.startDate) : -1
  const lastDate = addTradingDays(score.endDate ?? computedDeadline, 3)
  const today = lastClosedTradingDayBefore(new Date())
  const closes = rows.slice(Math.max(0, startIndex - 9))
    .filter((row) => row.date <= lastDate && row.date <= today)
    .map(({ date, close }) => ({ date, close }))

  return {
    stock: call.stock, sealedAt: call.createdAt, deadline: call.deadline, score, closes,
    targetClose: direction && score.startClose !== null && score.targetPct !== null
      ? score.startClose * (1 + (direction === 'UP' ? 1 : -1) * score.targetPct / 100)
      : null,
  }
}

export type CallChart = ReturnType<typeof getCallChart>
