import { PSX_TICKERS } from '@ai/tickers'
import { DEMO_WALLET, makeMockCalls, mockTipsters, type StoredCall } from '../data/mock'
import type { Call, CallProofDetails, CallTransactions, PublicCall, SealInput, SealReceipt, Tipster, TipsterFilter, WalletCall } from '../types'
import { isChainMode } from './chainEnv'
import { callOutcome, ensureMarketPrices, getCallChart, getCallScore } from './marketPrices'
import { makeMockBackup, parseMockBackup } from './mockBackup'
import { mockMarketDeadline, revealDeadline } from './time'
import { computeTrust } from './trust'

export { getCallScore }
export type { CallChart, CallScore } from './marketPrices'
export type { SimulationEvent, SimulationRun } from './historicalReplay'
export { MAX_TIP_LENGTH, parseTip, type TipParseResponse } from './tipParser'

// The current registry still lists ENGRO without a delisted flag.
const callTickers = PSX_TICKERS
  .filter((entry: typeof PSX_TICKERS[number] & { delisted?: boolean }) => entry.ticker !== 'ENGRO' && !entry.delisted)
  .map(({ ticker }) => ticker)
  .sort()

const STORAGE_KEY = 'sabit:demo-calls:v2'
const LEGACY_STORAGE_KEY = 'sabit:demo-calls:v1'
const wait = (ms = 180) => new Promise<void>((resolve) => setTimeout(resolve, ms))
let sessionCalls: StoredCall[] | undefined
let canPersist = typeof window !== 'undefined'
const callChanges = new EventTarget()

const loadChainApi = () => import('./chainApi')
const loadChainProof = () => import('./chainProof')

export async function isNameAvailable(name: string) {
  return (await loadChainApi()).isNameAvailable(name)
}

export async function registerTipster(address: string, name: string, isAI: boolean) {
  return (await loadChainApi()).registerTipster(address, name, isAI)
}

export function subscribeToCallChanges(listener: () => void) {
  callChanges.addEventListener('change', listener)
  return () => callChanges.removeEventListener('change', listener)
}

function saveCalls(calls: StoredCall[]) {
  sessionCalls = calls
  if (canPersist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(calls))
      return true
    } catch {
      canPersist = false
    }
  }
  return false
}

function readStoredCalls(key: string): StoredCall[] | undefined {
  if (canPersist) {
    try {
      const stored = window.localStorage.getItem(key)
      if (stored) {
        const records: StoredCall[] = JSON.parse(stored)
        if (Array.isArray(records) && records.length > 0 && records.every((record) => record?.call?.id)) {
          return records
        }
      }
    } catch {
      canPersist = false
    }
  }
}

function readCalls() {
  const stored = readStoredCalls(STORAGE_KEY)
  if (stored) return stored
  if (sessionCalls) return sessionCalls
  const legacy = readStoredCalls(LEGACY_STORAGE_KEY) ?? []
  const seed = [...legacy.filter(({ call }) => !call.id.startsWith('fixture-')), ...makeMockCalls()]
  saveCalls(seed)
  return seed
}

function getStatus(call: Call, now: number): Call['status'] {
  if (call.status === 'SEALED' && now >= Date.parse(revealDeadline(call.deadline))) return 'EXPIRED'
  return call.status
}

function toPublicCall(call: Call, now: number): PublicCall {
  const { id, tipsterAddress, deadline, commitHash, createdAt, stock } = call
  const commit = { id, tipsterAddress, deadline, commitHash, createdAt, stock }
  const status = getStatus(call, now)
  if (status === 'SEALED' || status === 'EXPIRED') return { ...commit, status }
  const { direction, targetPct, txHash } = call
  return { ...commit, status: 'REVEALED_PENDING_SCORE', direction, targetPct, txHash }
}

function forTipster(calls: StoredCall[], address: string) {
  return calls
    .filter(({ call }) => call.tipsterAddress.toLowerCase() === address.toLowerCase())
    .sort((a, b) => Date.parse(b.call.createdAt) - Date.parse(a.call.createdAt))
}

function withStats(profile: typeof mockTipsters[number], calls: StoredCall[], now: number): Tipster {
  const history = forTipster(calls, profile.address)
  const publicCalls = history.map(({ call }) => toPublicCall(call, now))
  const results = publicCalls.map(callOutcome).filter((result) => result !== null)
  const wins = results.filter((status) => status === 'CORRECT').length
  const losses = results.length - wins
  const recentWin = results[0] === 'CORRECT'
  let streak = 0
  for (const status of results) {
    if ((status === 'CORRECT') !== recentWin) break
    streak += recentWin ? 1 : -1
  }

  return {
    ...profile,
    totalCalls: history.length,
    wins,
    losses,
    accuracy: results.length === 0 ? 0 : Math.round(1000 * wins / results.length) / 10,
    streak,
    trust: computeTrust(publicCalls, now),
  }
}

function randomHex(length: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return `0x${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
}

export async function getLeaderboard(filter: TipsterFilter = 'all'): Promise<Tipster[]> {
  if (isChainMode) return (await loadChainApi()).getLeaderboard(filter)
  await Promise.all([wait(), ensureMarketPrices()])
  const calls = readCalls()
  const now = Date.now()
  return mockTipsters
    .filter((tipster) => filter === 'all' || tipster.isAI === (filter === 'ai'))
    .map((tipster) => withStats(tipster, calls, now))
    .sort((a, b) => b.accuracy - a.accuracy || b.wins - a.wins || b.totalCalls - a.totalCalls)
}

export async function getTipster(address: string): Promise<Tipster | null> {
  if (isChainMode) return (await loadChainApi()).getTipster(address)
  await Promise.all([wait(), ensureMarketPrices()])
  const profile = mockTipsters.find((tipster) => tipster.address.toLowerCase() === address.toLowerCase())
  return profile ? withStats(profile, readCalls(), Date.now()) : null
}

export async function getRegistration(address: string) {
  if (isChainMode) return (await loadChainApi()).getRegistration(address)
  return mockTipsters.find((tipster) => tipster.address.toLowerCase() === address.toLowerCase()) ?? null
}

export async function getCallsByTipster(address: string): Promise<PublicCall[]> {
  if (isChainMode) {
    const [, result] = await Promise.all([
      ensureMarketPrices(),
      loadChainApi().then((chain) => chain.getCallsByTipster(address)),
    ])
    return result
  }
  await Promise.all([wait(), ensureMarketPrices()])
  const now = Date.now()
  return forTipster(readCalls(), address).map(({ call }) => toPublicCall(call, now))
}

export async function getCall(id: string): Promise<CallProofDetails | null> {
  if (isChainMode) {
    const [, result] = await Promise.all([
      ensureMarketPrices(),
      loadChainApi().then((chain) => chain.getCall(id)),
    ])
    return result
  }
  await Promise.all([wait(), ensureMarketPrices()])
  const record = readCalls().find(({ call }) => call.id === id)
  if (!record) return null
  const call = toPublicCall(record.call, Date.now())
  const profile = await getRegistration(call.tipsterAddress)
  return { call, tipsterName: profile?.name, tipsterIsAI: profile?.isAI, revealBy: revealDeadline(call.deadline) }
}

export async function getCallTransactions(proof: CallProofDetails): Promise<CallTransactions> {
  if (isChainMode) return (await loadChainProof()).getCallTransactions(proof)
  const record = readCalls().find(({ call }) => call.id === proof.call.id)
  if (!record) return {}
  return record.call.status === 'SEALED' || record.call.status === 'EXPIRED'
    ? { seal: record.call.txHash }
    : { seal: record.sealTxHash, reveal: record.call.txHash }
}

export function getCallPriceChart(call: PublicCall) {
  const score = getCallScore(call)
  return getCallChart(call, score, 'direction' in call ? call.direction : undefined)
}

export async function verifyCall(call: PublicCall, revealTx?: string) {
  return isChainMode ? (await loadChainProof()).verifyCall(call, revealTx) : 'demo'
}

export async function getCallFormOptions() {
  await wait()
  return { tickers: callTickers, deadline: mockMarketDeadline() }
}

export async function getRevealDeadline(deadline: string) {
  return isChainMode ? (await loadChainApi()).getRevealDeadline(deadline) : revealDeadline(deadline)
}

export async function connectDemoWallet() {
  await wait(260)
  return DEMO_WALLET
}

export async function sealCall(input: SealInput): Promise<SealReceipt> {
  if (isChainMode) return (await loadChainApi()).sealCall(input)
  await wait(520)
  const now = Date.now()
  if (input.tipsterAddress.toLowerCase() !== DEMO_WALLET) throw new Error('Connect the demo wallet to seal a call.')
  if (!callTickers.includes(input.stock) || !['UP', 'DOWN'].includes(input.direction)) {
    throw new Error('Choose a PSX ticker and direction.')
  }
  if (!Number.isFinite(input.targetPct) || input.targetPct <= 0) throw new Error('Enter a positive target percentage.')
  const deadlineMs = Date.parse(input.deadline)
  if (!Number.isFinite(deadlineMs) || deadlineMs <= now) throw new Error('Choose a future market cutoff.')

  const deadline = new Date(deadlineMs).toISOString()
  const commitHash = randomHex(32)
  const txHash = randomHex(32)
  const secret = `sabit_demo_${randomHex(16).slice(2)}`
  const call: Call = {
    ...input,
    id: `demo-${commitHash.slice(2)}`,
    tipsterAddress: DEMO_WALLET,
    deadline,
    commitHash,
    txHash,
    status: 'SEALED',
    createdAt: new Date(now).toISOString(),
  }

  const savedOnDevice = saveCalls([{ call, revealSecret: secret }, ...readCalls()])
  return { callId: call.id, commitHash, txHash, secret, deadline, revealBy: revealDeadline(deadline), backup: makeMockBackup(call, secret), savedOnDevice }
}

async function revealMockCall(id: string, address: string): Promise<PublicCall> {
  await wait(460)
  const calls = readCalls()
  const record = calls.find(({ call }) => call.id === id && call.tipsterAddress === address.toLowerCase())
  if (!record) throw new Error('This call does not belong to the demo wallet.')

  const { call } = record
  const now = Date.now()
  const status = getStatus(call, now)
  if (status === 'EXPIRED') throw new Error('The reveal window has closed. This call counts as a loss.')
  if (status !== 'SEALED') return toPublicCall(call, now)
  if (now < Date.parse(call.deadline)) throw new Error('The reveal window opens at the market cutoff.')
  if (!hasMockSecret(record)) throw new Error('Secret not on this device — import your backup to reveal')

  const revealed: Call = { ...call, status: 'REVEALED_PENDING_SCORE', txHash: randomHex(32) }
  saveCalls(calls.map((entry) => entry === record ? { call: revealed, sealTxHash: call.txHash } : entry))
  return toPublicCall(revealed, now)
}

export async function revealCall(id: string, address: string): Promise<PublicCall> {
  const call = await (isChainMode ? (await loadChainApi()).revealCall(id, address) : revealMockCall(id, address))
  callChanges.dispatchEvent(new Event('change'))
  return call
}

export async function importBackup(address: string, text: string): Promise<boolean> {
  const stored = await (isChainMode ? (await loadChainApi()).importBackup(address, text) : importMockBackup(address, text))
  callChanges.dispatchEvent(new Event('change'))
  return stored
}

function importMockBackup(address: string, text: string) {
  const backup = parseMockBackup(text)
  if (address.toLowerCase() !== backup.call.tipsterAddress) throw new Error('This backup belongs to a different wallet.')
  const calls = readCalls()
  const existing = calls.find(({ call }) => call.id === backup.callId)
  if (!existing) {
    return saveCalls([{ call: { ...backup.call, id: backup.callId, status: 'SEALED' }, revealSecret: backup.secret }, ...calls])
  }
  if (existing.revealSecret && existing.revealSecret !== backup.secret) throw new Error("Secret doesn't match this call")
  return saveCalls(calls.map((record) => record === existing ? { ...record, revealSecret: backup.secret } : record))
}

function hasMockSecret({ call, revealSecret }: StoredCall) {
  return call.id.startsWith('fixture-') || Boolean(revealSecret)
}

export async function getMyCalls(address: string): Promise<WalletCall[]> {
  if (isChainMode) {
    const [, result] = await Promise.all([
      ensureMarketPrices(),
      loadChainApi().then((chain) => chain.getMyCalls(address)),
    ])
    return result
  }
  await Promise.all([wait(), ensureMarketPrices()])
  const now = Date.now()
  return forTipster(readCalls(), address).map((record) => ({
    call: toPublicCall(record.call, now),
    revealBy: revealDeadline(record.call.deadline),
    hasSavedSecret: hasMockSecret(record),
  }))
}

export function getRevealTiming(call: PublicCall, revealBy: string, now: number) {
  // Leave time for a block at the cutoff before offering a chain write.
  const remainingMs = Date.parse(call.deadline) + (isChainMode ? 2000 : 0) - now
  const windowClosed = now >= Date.parse(revealBy) + (isChainMode ? 1000 : 0)
  return { remainingMs, windowClosed, canReveal: call.status === 'SEALED' && remainingMs <= 0 && !windowClosed }
}

export function getReadyCalls(calls: WalletCall[], now: number) {
  const saved: WalletCall[] = []
  const missing: WalletCall[] = []
  for (const entry of calls) {
    if (getRevealTiming(entry.call, entry.revealBy, now).canReveal) {
      (entry.hasSavedSecret ? saved : missing).push(entry)
    }
  }
  return { saved, missing }
}
