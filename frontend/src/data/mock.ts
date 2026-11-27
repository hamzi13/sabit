import { HOUR_MS } from '../lib/time'
import type { Call, Tipster } from '../types'

export const DEMO_WALLET = '0x12abe5882d26a0184794a3880f2450694c349f3c'

type Profile = Pick<Tipster, 'address' | 'name' | 'isAI'>

export const mockTipsters: Profile[] = [
  { address: '0xa1f6c140d792ad87b51638edd5648fa02bf4437a', name: 'Sabit AI', isAI: true },
  { address: DEMO_WALLET, name: 'PSX Guru 786', isAI: false },
  { address: '0x8bd4a7191d9708ee4998569f77b73f7644a371dc', name: 'Bull Run Bhai', isAI: false },
  { address: '0x9e54fc757b336ab1eeb20ac78492119653262e11', name: 'Karachi Trader', isAI: false },
  { address: '0x2adb86a51acfc645ee04bd35997dbc1c54760c4e', name: 'Sasta Warren Buffett', isAI: false },
  { address: '0x608f53940f85caf3212685c8d47d8d961edf72b3', name: 'Lahore Charts', isAI: false },
]

export interface StoredCall {
  call: Call
  sealTxHash?: string
  revealSecret?: string
}

type HistoricalCall = [stock: string, tradingDay: string, direction: Call['direction'], targetPct: number]

// In mockTipsters order. The market adapter scores these against that day's
// close and the previous session's close, which was available at the seal.
const history: HistoricalCall[][] = [
  [['LUCK', '2026-11-27', 'DOWN', 1], ['ENGROH', '2026-11-24', 'UP', 1], ['OGDC', '2026-11-23', 'UP', 0.5]],
  [['LUCK', '2026-11-27', 'DOWN', 0.8], ['ENGROH', '2026-11-25', 'UP', 1], ['HUBC', '2026-11-23', 'UP', 1]],
  [['MARI', '2026-11-27', 'DOWN', 0.5], ['HBL', '2026-11-25', 'UP', 0.5], ['PPL', '2026-11-24', 'UP', 1]],
  [['UBL', '2026-11-26', 'DOWN', 0.3], ['MCB', '2026-11-25', 'UP', 0.5], ['FFC', '2026-11-24', 'UP', 0.5]],
  [['ENGROH', '2026-11-26', 'UP', 0.8], ['HUBC', '2026-11-25', 'UP', 0.5], ['MARI', '2026-11-23', 'UP', 1]],
  [['PPL', '2026-11-27', 'UP', 0.5], ['LUCK', '2026-11-25', 'DOWN', 0.5], ['OGDC', '2026-11-24', 'UP', 0.5]],
]

function fixtureHash(index: number) {
  let state = index
  const bytes = Array.from({ length: 8 }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state.toString(16).padStart(8, '0')
  })
  return `0x${bytes.join('')}`
}

function fixture(serial: number, tipsterAddress: string, prediction: Pick<Call, 'stock' | 'direction' | 'targetPct'>,
  status: Call['status'], createdAt: number, deadline: number): StoredCall {
  const revealed = status === 'REVEALED_PENDING_SCORE'
  return {
    call: {
      id: serial === 0 ? '0' : `fixture-${serial}`,
      tipsterAddress,
      ...prediction,
      status,
      createdAt: new Date(createdAt).toISOString(),
      deadline: new Date(deadline).toISOString(),
      commitHash: fixtureHash(serial + 100),
      txHash: fixtureHash(serial + (revealed ? 300 : 200)),
    },
    sealTxHash: revealed ? fixtureHash(serial + 200) : undefined,
  }
}

export function makeMockCalls(now = Date.now()): StoredCall[] {
  const revealed = history.flatMap((calls, tipsterIndex) => calls.map(([stock, tradingDay, direction, targetPct], index) =>
    fixture(tipsterIndex === 1 && index === 0 ? 0 : tipsterIndex * 10 + index + 1,
      mockTipsters[tipsterIndex].address, { stock, direction, targetPct }, 'REVEALED_PENDING_SCORE',
      Date.parse(`${tradingDay}T09:30:00+05:00`), Date.parse(`${tradingDay}T15:30:00+05:00`))))

  return [
    ...revealed,
    fixture(4, mockTipsters[0].address, { stock: 'OGDC', direction: 'DOWN', targetPct: 0.5 }, 'SEALED', now - HOUR_MS, now + 3 * HOUR_MS),
    fixture(14, DEMO_WALLET, { stock: 'ENGROH', direction: 'UP', targetPct: 1 }, 'SEALED', now - HOUR_MS, now + 4 * HOUR_MS),
    fixture(15, DEMO_WALLET, { stock: 'HUBC', direction: 'UP', targetPct: 0.5 }, 'SEALED', now - 2 * HOUR_MS, now - HOUR_MS),
    fixture(16, DEMO_WALLET, { stock: 'PPL', direction: 'UP', targetPct: 1 }, 'EXPIRED',
      Date.parse('2026-11-25T09:30:00+05:00'), Date.parse('2026-11-25T15:30:00+05:00')),
  ]
}
