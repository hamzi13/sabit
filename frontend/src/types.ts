export interface Tipster {
  address: string
  name: string
  isAI: boolean
  totalCalls: number
  wins: number
  losses: number
  accuracy: number
  streak: number
}

export interface Call {
  id: string
  tipsterAddress: string
  stock: string
  direction: 'UP' | 'DOWN'
  targetPct: number
  deadline: string
  status: 'SEALED' | 'CORRECT' | 'WRONG' | 'EXPIRED'
  commitHash: string
  txHash: string
  createdAt: string
  originalText?: string
}

export type TipsterFilter = 'all' | 'humans' | 'ai'
export type Prediction = Pick<Call, 'stock' | 'direction' | 'targetPct' | 'deadline'>
export type SealInput = Prediction & Pick<Call, 'tipsterAddress' | 'originalText'>
export type SealReceipt = Pick<Call, 'commitHash' | 'txHash' | 'deadline'> & {
  secret: string
  revealBy: string
}

type Commit = Pick<Call, 'id' | 'tipsterAddress' | 'deadline' | 'commitHash' | 'createdAt'>

export type PublicCall = Commit & (
  | { status: 'SEALED' }
  | { status: 'EXPIRED' }
  | (Pick<Call, 'stock' | 'direction' | 'targetPct' | 'txHash'> & { status: 'CORRECT' | 'WRONG' })
)

export interface WalletCall {
  call: PublicCall
  revealBy: string
  requiresSecret: boolean
}
