import { DAY_MS, HOUR_MS } from '../lib/time'
import type { Call, Tipster } from '../types'

export const PSX_TICKERS = ['OGDC', 'HBL', 'LUCK', 'ENGRO', 'PSO', 'MCB', 'SYS', 'TRG', 'UBL', 'FFC']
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
  demoResult?: 'CORRECT' | 'WRONG'
}

// Newest first. The connected account has a call on either side of its cutoff.
const statusHistory: Call['status'][][] = [
  ['SEALED', 'CORRECT', 'CORRECT', 'CORRECT', 'WRONG', 'CORRECT', 'CORRECT', 'CORRECT'],
  ['SEALED', 'SEALED', 'CORRECT', 'CORRECT', 'WRONG', 'CORRECT', 'EXPIRED', 'CORRECT'],
  ['CORRECT', 'CORRECT', 'WRONG', 'CORRECT', 'WRONG', 'CORRECT'],
  ['CORRECT', 'CORRECT', 'CORRECT', 'WRONG', 'CORRECT', 'CORRECT', 'EXPIRED'],
  ['WRONG', 'CORRECT', 'EXPIRED', 'CORRECT', 'WRONG', 'EXPIRED'],
  ['CORRECT', 'WRONG', 'CORRECT', 'EXPIRED', 'CORRECT'],
]

function fixtureHash(index: number) {
  let state = index
  const bytes = Array.from({ length: 8 }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state.toString(16).padStart(8, '0')
  })
  return `0x${bytes.join('')}`
}

export function makeMockCalls(now = Date.now()): StoredCall[] {
  return mockTipsters.flatMap((tipster, tipsterIndex) => (
    statusHistory[tipsterIndex].map((status, index) => {
      const serial = tipsterIndex * 10 + index + 1
      const createdAt = now - index * 2 * DAY_MS - (tipsterIndex + 2) * HOUR_MS
      let deadline = createdAt + DAY_MS
      if (status === 'SEALED') {
        deadline = index === 0 ? now + (3 + tipsterIndex) * HOUR_MS : now - HOUR_MS
      } else if (index === 0) {
        deadline = createdAt + HOUR_MS
      }

      return {
        call: {
          id: `fixture-${serial}`,
          tipsterAddress: tipster.address,
          stock: PSX_TICKERS[(tipsterIndex * 3 + index) % PSX_TICKERS.length],
          direction: (tipsterIndex + index) % 3 === 0 ? 'DOWN' : 'UP',
          targetPct: [2, 1.5, 3, 4, 2.5, 5, 1, 3.5][(index + tipsterIndex) % 8],
          deadline: new Date(deadline).toISOString(),
          status,
          commitHash: fixtureHash(serial),
          txHash: fixtureHash(serial + 200),
          createdAt: new Date(createdAt).toISOString(),
        },
        demoResult: index === 1 ? 'CORRECT' : 'WRONG',
      }
    })
  ))
}
