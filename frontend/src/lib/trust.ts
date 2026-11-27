import type { PublicCall } from '../types'
import { getCallScore } from './marketPrices'
import { DAY_MS } from './time'

export type Trust = ReturnType<typeof computeTrust>

export function computeTrust(calls: readonly PublicCall[], now: number) {
  let revealed = 0
  let expired = 0
  let scored = 0
  let wins = 0
  let firstSeal = now

  for (const call of calls) {
    firstSeal = Math.min(firstSeal, Date.parse(call.createdAt))
    if (call.status === 'SEALED') continue
    if (call.status === 'EXPIRED') {
      expired++
      continue
    }
    revealed++
    const { result } = getCallScore(call)
    if (result === 'CORRECT' || result === 'WRONG') scored++
    if (result === 'CORRECT') wins++
  }

  const resolved = revealed + expired
  const daysActive = (now - firstSeal) / DAY_MS
  const breakdown = {
    reveals: 40 * (resolved === 0 ? 1 : revealed / resolved),
    calls: 20 * Math.min(calls.length / 30, 1),
    history: 20 * Math.min(daysActive / 30, 1),
    accuracy: 20 * (scored === 0 ? 0.5 : wins / scored),
  }
  const isNew = calls.length < 5
  const score = Math.min(isNew ? 50 : 100, Object.values(breakdown).reduce((sum, points) => sum + points, 0))
  const badges = []
  if (expired === 0 && resolved >= 3) badges.push('Never skipped a reveal')
  if (daysActive >= 30) badges.push('30-day history')
  if (calls.length >= 50) badges.push('50+ calls')
  const hidesLosses = resolved > 0 && expired / resolved > 0.2

  return { score, isNew, badges, hidesLosses, breakdown }
}
