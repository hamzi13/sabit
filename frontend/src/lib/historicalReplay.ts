import { DEFAULT_SIM_TICKERS, runSimulation, type LeaderboardEntry, type SimulationEvent } from '@ai/simulate'
import { closeAtDeadline, ensureMarketPrices, getCallChart, getCallScore, getMarketData, priceSource } from './marketPrices'

const REPLAY_DAYS = 30
const REPLAY_DAY_OPTIONS = [10, 20, 30, 60, 90] as const

function getTickers() {
  return [...getMarketData().priceIndex.bySymbol.keys()].sort()
}

export async function getSimulationOptions() {
  await ensureMarketPrices()
  const { priceIndex } = getMarketData()
  const tickers = getTickers()
  const defaults = DEFAULT_SIM_TICKERS.filter((ticker) => priceIndex.bySymbol.has(ticker))
  return { tickers, defaults, days: REPLAY_DAYS, dayOptions: REPLAY_DAY_OPTIONS, source: priceSource }
}

function replayDates(symbols: string[]) {
  if (!symbols.length) return []
  const { priceIndex } = getMarketData()
  const rows = symbols.map((symbol) => priceIndex.bySymbol.get(symbol) ?? [])
  // The model needs its 20th close by the first replay day, including that day's close.
  if (rows.some((history) => history.length < 20)) return []
  const firstDate = rows.map((history) => history[19].date).sort().at(-1)!
  return [...new Set(rows.flatMap((history) => history.map(({ date }) => date)))].sort().filter((date) => date >= firstDate)
}

export function getSupportedSimulationDays(symbols: string[]): number[] {
  const available = replayDates(symbols).length
  return REPLAY_DAY_OPTIONS.filter((days) => days <= available)
}

export async function startSimulation(symbols: string[], duration: number) {
  await ensureMarketPrices()
  const tickers = getTickers()
  if (!symbols.length || symbols.some((symbol) => !tickers.includes(symbol))) {
    throw new Error('Select at least one PSX ticker.')
  }
  const dates = replayDates(symbols)
  if (!REPLAY_DAY_OPTIONS.some((days) => days === duration && days <= dates.length)) {
    throw new Error('There is not enough PSX history for that replay.')
  }
  // Keep up to three later closes available for the chart.
  const start = Math.max(0, dates.length - duration - 3)
  const { prices } = getMarketData()
  const run = runSimulation({ prices, symbols, startDate: dates[start], days: duration })
  const totals = run.leaderboard.map((entry) => ({ ...entry, calls: 0, correct: 0, wrong: 0, directionRight: 0 }))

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
      if (event.type === 'SCORED' && (event.result === 'CORRECT' || event.result === 'WRONG')) {
        if (event.result === 'CORRECT') total.correct++
        else total.wrong++
        const { startClose, endClose } = event
        if (startClose != null && endClose != null && (event.direction === 'UP' ? endClose > startClose : endClose < startClose)) {
          total.directionRight++
        }
      }
      events.push(event)
    }
    const leaderboard = totals.map(withAccuracy).sort(compareAccuracy)
    return { date, dayIndex, events, leaderboard }
  })

  return { days }
}

function withAccuracy(entry: LeaderboardEntry & { directionRight: number }) {
  const scored = entry.correct + entry.wrong
  const percentage = (count: number) => scored ? Math.round(1000 * count / scored) / 10 : 0
  return {
    ...entry, pending: entry.calls - scored,
    accuracy: percentage(entry.correct), directionAccuracy: percentage(entry.directionRight),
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
