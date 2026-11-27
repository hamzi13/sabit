import { DEMO_WALLET, makeMockCalls, mockTipsters, PSX_TICKERS, type StoredCall } from '../data/mock'
import type { Call, Prediction, PublicCall, SealInput, SealReceipt, Tipster, TipsterFilter, WalletCall } from '../types'
import { isChainMode } from './chain'
import * as chain from './chainApi'
import { simulateMarket, type SimulationRun, type SimulationSettings } from './simulate'
import { fromMarketInput, mockMarketDeadline, revealDeadline } from './time'

const STORAGE_KEY = 'sabit:demo-calls:v1'
export const { getRegistration, isNameAvailable, registerTipster, importBackup } = chain
const wait = (ms = 180) => new Promise<void>((resolve) => setTimeout(resolve, ms))
let sessionCalls: StoredCall[] | undefined
let canPersist = typeof window !== 'undefined'

function saveCalls(calls: StoredCall[]) {
  sessionCalls = calls
  if (canPersist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(calls))
    } catch {
      canPersist = false
    }
  }
}

function readCalls() {
  if (canPersist) {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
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

  if (sessionCalls) return sessionCalls
  const seed = makeMockCalls()
  saveCalls(seed)
  return seed
}

function getStatus(call: Call, now: number): Call['status'] {
  if (call.status === 'SEALED' && now >= Date.parse(revealDeadline(call.deadline))) return 'EXPIRED'
  return call.status
}

function toPublicCall(call: Call, now: number): PublicCall {
  const { id, tipsterAddress, deadline, commitHash, createdAt } = call
  const commit = { id, tipsterAddress, deadline, commitHash, createdAt }
  const status = getStatus(call, now)
  if (status === 'SEALED') return { ...commit, status, stock: call.stock }
  if (status === 'EXPIRED') return { ...commit, status }
  const { stock, direction, targetPct, txHash } = call
  return { ...commit, status, stock, direction, targetPct, txHash }
}

function forTipster(calls: StoredCall[], address: string) {
  return calls
    .filter(({ call }) => call.tipsterAddress.toLowerCase() === address.toLowerCase())
    .sort((a, b) => Date.parse(b.call.createdAt) - Date.parse(a.call.createdAt))
}

function withStats(profile: typeof mockTipsters[number], calls: StoredCall[], now: number): Tipster {
  const history = forTipster(calls, profile.address)
  const results = history.map(({ call }) => getStatus(call, now)).filter((status) => status !== 'SEALED')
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
  }
}

function randomHex(length: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return `0x${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`
}

export async function getLeaderboard(filter: TipsterFilter = 'all'): Promise<Tipster[]> {
  if (isChainMode) return chain.getLeaderboard(filter)
  await wait()
  const calls = readCalls()
  const now = Date.now()
  return mockTipsters
    .filter((tipster) => filter === 'all' || tipster.isAI === (filter === 'ai'))
    .map((tipster) => withStats(tipster, calls, now))
    .sort((a, b) => b.accuracy - a.accuracy || b.wins - a.wins || b.totalCalls - a.totalCalls)
}

export async function getTipster(address: string): Promise<Tipster | null> {
  if (isChainMode) return chain.getTipster(address)
  await wait()
  const profile = mockTipsters.find((tipster) => tipster.address.toLowerCase() === address.toLowerCase())
  return profile ? withStats(profile, readCalls(), Date.now()) : null
}

export async function getCallsByTipster(address: string): Promise<PublicCall[]> {
  if (isChainMode) return chain.getCallsByTipster(address)
  await wait()
  const now = Date.now()
  return forTipster(readCalls(), address).map(({ call }) => toPublicCall(call, now))
}

export async function getCallFormOptions() {
  await wait()
  return { tickers: [...PSX_TICKERS], deadline: mockMarketDeadline() }
}

export async function connectDemoWallet() {
  await wait(260)
  return DEMO_WALLET
}

export async function parseTip(text: string): Promise<Prediction> {
  await wait(440)
  const normalized = text.normalize('NFKC')
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))

  const stock = normalized.toUpperCase().match(/\b[A-Z]+\b/g)?.find((word) => PSX_TICKERS.includes(word))
  const target = normalized.match(/([+\-−])?\s*(\d+(?:[.,٫]\d+)?)\s*(?:[%٪]|percent\b|فیصد)/i)
  const targetPct = target ? Number(target[2].replace(/[,٫]/, '.')) : NaN
  const up = /\b(up|rise|higher|gain|upar|uper|barh\w*|badh\w*)\b|[↑▲]|اوپر|اضافہ|بڑھ/i.test(normalized)
  const down = /\b(down|fall|lower|drop|decline|neech\w*|nich\w*|gir\w*)\b|[↓▼]|نیچے|کم|گرے|گراوٹ/i.test(normalized)
  const direction = up !== down ? (up ? 'UP' : 'DOWN') : target?.[1] === '+' ? 'UP' : target?.[1] ? 'DOWN' : null

  if (!stock || !direction || !Number.isFinite(targetPct) || targetPct <= 0) {
    throw new Error('Include a PSX ticker, a direction, and a positive percentage, or fill in the fields manually.')
  }

  const isoDate = normalized.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]
  const isToday = /\b(today|aaj)\b|آج/i.test(normalized)
  const isInTwoDays = /\b(day after tomorrow|parso[n]?)\b|پرسوں/i.test(normalized)
  const explicitDeadline = isoDate ? fromMarketInput(`${isoDate}T15:30`) : NaN
  const deadline = Number.isFinite(explicitDeadline)
    ? new Date(explicitDeadline).toISOString()
    : mockMarketDeadline(isToday ? 0 : isInTwoDays ? 2 : 1)

  return { stock, direction, targetPct, deadline }
}

export async function sealCall(input: SealInput): Promise<SealReceipt> {
  if (isChainMode) return chain.sealCall(input)
  await wait(520)
  const now = Date.now()
  if (input.tipsterAddress.toLowerCase() !== DEMO_WALLET) throw new Error('Connect the demo wallet to seal a call.')
  if (!PSX_TICKERS.includes(input.stock) || !['UP', 'DOWN'].includes(input.direction)) {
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

  saveCalls([{ call, revealSecret: secret }, ...readCalls()])
  return { commitHash, txHash, secret, deadline, revealBy: revealDeadline(deadline) }
}

export async function revealCall(id: string, address: string, secret?: string): Promise<PublicCall> {
  if (isChainMode) return chain.revealCall(id, address)
  await wait(460)
  const calls = readCalls()
  const record = calls.find(({ call }) => call.id === id && call.tipsterAddress === DEMO_WALLET)
  if (!record) throw new Error('This call does not belong to the demo wallet.')

  const { call, revealSecret, demoResult } = record
  const now = Date.now()
  const status = getStatus(call, now)
  if (status === 'EXPIRED') throw new Error('The reveal window has closed. This call counts as a loss.')
  if (status !== 'SEALED') return toPublicCall(call, now)
  if (now < Date.parse(call.deadline)) throw new Error('The reveal window opens at the market cutoff.')
  if (revealSecret && revealSecret !== secret?.trim()) throw new Error('Enter the secret key saved when the call was sealed.')

  const outcome = demoResult ?? (Number.parseInt(call.commitHash.slice(-2), 16) % 2 === 0 ? 'CORRECT' : 'WRONG')
  const revealed = { ...call, status: outcome, txHash: randomHex(32) }
  saveCalls(calls.map((entry) => entry === record ? { call: revealed } : entry))
  return toPublicCall(revealed, now)
}

export async function getMyCalls(address: string): Promise<WalletCall[]> {
  if (isChainMode) return chain.getMyCalls(address)
  await wait()
  const now = Date.now()
  return forTipster(readCalls(), address).map(({ call, revealSecret }) => ({
    call: toPublicCall(call, now),
    revealBy: revealDeadline(call.deadline),
    requiresSecret: Boolean(revealSecret),
  }))
}

export async function getSimulationTickers() {
  await wait()
  return [...PSX_TICKERS]
}

export async function startSimulation(settings: SimulationSettings): Promise<SimulationRun> {
  await wait(260)
  const tickers = [...new Set(settings.tickers)]
  if (tickers.length === 0 || tickers.some((ticker) => !PSX_TICKERS.includes(ticker))) {
    throw new Error('Select at least one PSX ticker.')
  }
  if (!Number.isInteger(settings.days) || settings.days < 1 || settings.days > 90) {
    throw new Error('Choose a replay between 1 and 90 days.')
  }
  return simulateMarket({ ...settings, tickers }, mockTipsters)
}
