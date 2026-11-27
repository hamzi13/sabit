import { isKnownTicker } from '@ai/tickers'
import { DEMO_WALLET } from '../data/mock'
import type { Call, MockCallBackup } from '../types'

export function makeMockBackup(call: Call, secret: string): MockCallBackup {
  const { tipsterAddress, stock, direction, targetPct, deadline, commitHash, txHash, createdAt } = call
  return {
    version: 1, kind: 'sabit-mock-backup', callId: call.id, secret,
    call: { tipsterAddress, stock, direction, targetPct, deadline, commitHash, txHash, createdAt },
  }
}

export function parseMockBackup(text: string): MockCallBackup {
  const invalid = 'Choose a valid Sabit demo backup JSON file.'
  let backup: Partial<MockCallBackup> | undefined
  try {
    backup = JSON.parse(text)
  } catch {
    throw new Error(invalid)
  }
  const call = backup?.call
  const hash = /^0x[0-9a-f]{64}$/
  if (backup?.kind !== 'sabit-mock-backup' || backup.version !== 1 || !call ||
    call.tipsterAddress !== DEMO_WALLET || typeof call.stock !== 'string' ||
    (call.stock !== 'ENGRO' && !isKnownTicker(call.stock)) ||
    (call.direction !== 'UP' && call.direction !== 'DOWN') || !Number.isFinite(call.targetPct) || call.targetPct <= 0 ||
    typeof call.commitHash !== 'string' || !hash.test(call.commitHash) || typeof call.txHash !== 'string' || !hash.test(call.txHash) ||
    typeof call.deadline !== 'string' || !Number.isFinite(Date.parse(call.deadline)) ||
    typeof call.createdAt !== 'string' || !Number.isFinite(Date.parse(call.createdAt)) ||
    backup.callId !== `demo-${call.commitHash.slice(2)}` ||
    typeof backup.secret !== 'string' || !/^sabit_demo_[0-9a-f]{32}$/.test(backup.secret)) {
    throw new Error(invalid)
  }
  return { version: 1, kind: 'sabit-mock-backup', callId: backup.callId, secret: backup.secret, call }
}
