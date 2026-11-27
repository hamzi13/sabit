import type { Trust } from './lib/trust'

export interface Tipster {
  address: string
  name: string
  isAI: boolean
  totalCalls: number
  wins: number
  losses: number
  accuracy: number
  streak: number
  trust: Trust
  chainStats?: { revealed: number; expired: number }
}

export interface Call {
  id: string
  tipsterAddress: string
  stock: string
  direction: 'UP' | 'DOWN'
  targetPct: number
  deadline: string
  status: 'SEALED' | 'CORRECT' | 'WRONG' | 'EXPIRED' | 'REVEALED_PENDING_SCORE'
  commitHash: string
  txHash: string
  createdAt: string
  originalText?: string
}

export type TipsterFilter = 'all' | 'humans' | 'ai'
export type Prediction = Pick<Call, 'stock' | 'direction' | 'targetPct' | 'deadline'>
export type SealInput = Prediction & Pick<Call, 'tipsterAddress' | 'originalText'>
export type SealReceipt = Pick<Call, 'commitHash' | 'txHash' | 'deadline'> & {
  callId: string
  secret: string
  revealBy: string
  backup: CallBackup | MockCallBackup
  savedOnDevice: boolean
}

export interface CallBackup {
  version: 1
  chainId: number
  contractAddress: string
  tipsterAddress: string
  callId: string
  stock: string
  direction: Prediction['direction']
  targetBps: number
  salt: `0x${string}`
}

export interface MockCallBackup {
  version: 1
  kind: 'sabit-mock-backup'
  callId: string
  secret: string
  call: Omit<Call, 'id' | 'status' | 'originalText'>
}

type Commit = Pick<Call, 'id' | 'tipsterAddress' | 'deadline' | 'commitHash' | 'createdAt'>

export type PublicCall = Commit & (
  | { status: 'SEALED'; stock: string }
  | { status: 'EXPIRED'; stock?: string }
  | (Pick<Call, 'stock' | 'direction' | 'targetPct'> & { status: 'CORRECT' | 'WRONG' | 'REVEALED_PENDING_SCORE'; txHash?: string })
)

export interface CallProofDetails {
  call: PublicCall
  tipsterName?: string
  tipsterIsAI?: boolean
  revealBy: string
}

export interface CallTransactions {
  seal?: string
  reveal?: string
}

export interface WalletCall {
  call: PublicCall
  revealBy: string
  hasSavedSecret: boolean
}
