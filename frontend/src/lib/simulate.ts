import type { Call, Tipster } from '../types'

type Participant = Pick<Tipster, 'address' | 'name' | 'isAI'>
type Result = 'CORRECT' | 'WRONG' | 'EXPIRED'

export interface SimulationSettings {
  tickers: string[]
  days: number
}

export interface SimulationEvent {
  id: string
  day: number
  tipster: Participant
  stock: string
  direction: Call['direction']
  targetPct: number
  status: Result
}

export type SimulationScore = Participant & Pick<Tipster, 'totalCalls' | 'wins' | 'losses' | 'accuracy'>

export interface SimulationRun {
  initialLeaderboard: SimulationScore[]
  days: { events: SimulationEvent[]; leaderboard: SimulationScore[] }[]
}

export function simulateMarket(
  { tickers, days }: SimulationSettings,
  tipsters: Participant[],
  random = Math.random,
): SimulationRun {
  const scores = new Map(tipsters.map((tipster) => [tipster.address, { wins: 0, losses: 0 }]))

  function leaderboard() {
    return tipsters.map((tipster) => {
      const { wins, losses } = scores.get(tipster.address)!
      const totalCalls = wins + losses
      const accuracy = totalCalls === 0 ? 0 : Math.round(1000 * wins / totalCalls) / 10
      return { ...tipster, wins, losses, totalCalls, accuracy }
    }).sort((a, b) => b.accuracy - a.accuracy || b.wins - a.wins)
  }

  const initialLeaderboard = leaderboard()
  const replay = Array.from({ length: days }, (_, dayIndex) => {
    const day = dayIndex + 1
    const commitments = tipsters.flatMap((tipster, index) => {
      const stockPicks = tipster.isAI ? tickers : [tickers[(dayIndex + index) % tickers.length]]
      return stockPicks.map((stock) => ({
        id: `${day}-${tipster.address}-${stock}`,
        day,
        tipster,
        stock,
        direction: random() > 0.5 ? 'UP' as const : 'DOWN' as const,
        targetPct: (Math.floor(random() * 8) + 2) / 2,
      }))
    })

    // Draw one shared move per ticker after the day's calls have been sealed.
    const moves = new Map(tickers.map((ticker) => [ticker, (random() - 0.5) * 14]))
    const events = commitments.map((commitment): SimulationEvent => {
      const move = moves.get(commitment.stock)!
      const expectedMove = commitment.direction === 'UP' ? move : -move
      const status = random() < 0.06 ? 'EXPIRED' : expectedMove >= commitment.targetPct ? 'CORRECT' : 'WRONG'
      const score = scores.get(commitment.tipster.address)!
      if (status === 'CORRECT') score.wins += 1
      else score.losses += 1
      return { ...commitment, status }
    })

    return { events, leaderboard: leaderboard() }
  })

  return { initialLeaderboard, days: replay }
}
