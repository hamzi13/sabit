import { runSimulation, type LeaderboardEntry, type SimulationEvent } from '@ai/simulate'
import { closeAtDeadline, getCallChart, getCallScore, priceIndex, prices, priceSource } from './marketPrices'

const REPLAY_DAYS = 30
const tickers = [...priceIndex.bySymbol.keys()].sort()

export async function getSimulationOptions() {
  return { tickers, days: REPLAY_DAYS, source: priceSource }
}

export async function startSimulation(symbols: string[]) {
  const selected = new Set(symbols)
  if (!selected.size || symbols.some((symbol) => !tickers.includes(symbol))) {
    throw new Error('Select at least one PSX ticker.')
  }
  const dates = [...new Set(prices.filter(({ symbol }) => selected.has(symbol)).map(({ date }) => date))]
  // Reserve up to three later closes for the chart, while keeping the model's 20-day lookback when possible.
  const start = Math.max(0, Math.min(dates.length - REPLAY_DAYS, Math.max(19, dates.length - REPLAY_DAYS - 3)))
  const run = runSimulation({ prices, symbols, startDate: dates[start], days: REPLAY_DAYS })
  const totals = run.leaderboard.map((entry) => ({ ...entry, calls: 0, correct: 0, wrong: 0, pending: 0, accuracy: 0 }))

  // The core emits each call's events together. Publish them on the replay day when each becomes observable.
  const scheduled = run.events.map((event) => {
    if (event.type === 'SEALED') return { event, date: event.date }
    if (event.type !== 'SCORED' || event.endClose == null) return { event, date: event.revealDate }
    const close = closeAtDeadline(event.stock, event.deadline)
    return close
      ? { event, date: close.date }
      : { event: { ...event, result: 'PENDING' as const, endClose: null, movePct: null }, date: event.revealDate }
  }).sort((a, b) => a.date.localeCompare(b.date))

  let cursor = 0
  const days = run.days.map(({ date, dayIndex }) => {
    const events: SimulationEvent[] = []
    while (cursor < scheduled.length && scheduled[cursor].date <= date) {
      const { event } = scheduled[cursor++]
      const total = totals.find((entry) => entry.tipsterId === event.tipsterId)!
      if (event.type === 'SEALED') total.calls++
      if (event.type === 'SCORED' && event.result === 'CORRECT') total.correct++
      if (event.type === 'SCORED' && event.result === 'WRONG') total.wrong++
      events.push(event)
    }
    const leaderboard = totals.map(withAccuracy).sort(compareAccuracy)
    return { date, dayIndex, events, leaderboard }
  })

  return { days }
}

function withAccuracy(entry: LeaderboardEntry) {
  const scored = entry.correct + entry.wrong
  return {
    ...entry, pending: entry.calls - scored,
    accuracy: scored ? Math.round(1000 * entry.correct / scored) / 10 : 0,
  }
}

function compareAccuracy(a: LeaderboardEntry, b: LeaderboardEntry) {
  return b.accuracy - a.accuracy || b.correct - a.correct || a.tipsterName.localeCompare(b.tipsterName)
}

export function getSimulationCallChart(event: SimulationEvent, through: string) {
  const call = {
    id: event.id, tipsterAddress: event.tipsterId, commitHash: '',
    stock: event.stock, createdAt: event.sealedAt, deadline: event.deadline,
  }
  if (event.type === 'SEALED') {
    const score = getCallScore({ ...call, status: 'SEALED' })
    const chart = getCallChart(call, score)
    return { ...chart, closes: chart.closes.filter(({ date }) => date <= event.date) }
  }
  const score = getCallScore({ ...call, status: 'REVEALED_PENDING_SCORE', direction: event.direction, targetPct: event.targetPct })
  const awaitingScore = event.type === 'REVEALED' || (score.endDate !== null && score.endDate > through)
  const chart = getCallChart(call, awaitingScore
    ? { ...score, endClose: null, endDate: null, movePct: null, result: 'PENDING' }
    : score, event.direction)
  return awaitingScore ? { ...chart, closes: chart.closes.filter(({ date }) => date <= through) } : chart
}

export type { SimulationEvent }
export type SimulationRun = Awaited<ReturnType<typeof startSimulation>>
