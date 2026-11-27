import { LoaderCircle, UnlockKeyhole } from 'lucide-react'
import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { useWallet } from '../context/WalletContext'
import { revealCall } from '../lib/api'
import { errorMessage } from '../lib/format'
import type { PublicCall, WalletCall } from '../types'
import { BackupImport } from './BackupImport'
import { useChainGuard } from './ChainGuard'

interface RevealState {
  address: string
  pendingId: string | null
  revealedCall?: PublicCall
  errors: { id: string; stock?: string; message: string }[]
  batch?: { total: number; revealed: number; checked: number }
}

const RevealContext = createContext<{
  state?: RevealState
  busy: boolean
  run: (calls: PublicCall[], batch: boolean) => Promise<void>
  dismiss: () => void
} | null>(null)

export function RevealProvider({ children }: { children: ReactNode }) {
  const { address } = useWallet()
  const blockedReason = useChainGuard()
  const active = useRef(false)
  const [state, setState] = useState<RevealState>()

  async function run(calls: PublicCall[], batch: boolean) {
    if (!address || !calls.length || active.current || blockedReason) return
    active.current = true
    let next: RevealState = {
      address, pendingId: null, errors: [],
      batch: batch ? { total: calls.length, revealed: 0, checked: 0 } : undefined,
    }
    try {
      for (const call of calls) {
        next = { ...next, pendingId: call.id }
        setState(next)
        let succeeded = false
        try {
          next = { ...next, revealedCall: await revealCall(call.id, address) }
          succeeded = true
        } catch (reason) {
          const error = { id: call.id, stock: call.stock, message: errorMessage(reason) }
          next = { ...next, errors: [...next.errors, error] }
        }
        if (next.batch) {
          next = { ...next, batch: {
            ...next.batch, checked: next.batch.checked + 1,
            revealed: next.batch.revealed + Number(succeeded),
          } }
        }
      }
    } finally {
      active.current = false
      setState({ ...next, pendingId: null })
    }
  }

  return (
    <RevealContext.Provider value={{
      state: state?.address === address ? state : undefined,
      busy: Boolean(state?.pendingId),
      run,
      dismiss: () => { if (!active.current) setState(undefined) },
    }}>
      {children}
    </RevealContext.Provider>
  )
}

export function useRevealBatch() {
  const context = useContext(RevealContext)
  if (!context) throw new Error('RevealProvider is missing.')
  return context
}

export function RevealAll({ saved }: { saved: WalletCall[] }) {
  const { state, busy, run, dismiss } = useRevealBatch()
  const blockedReason = useChainGuard()
  if (!saved.length && !state?.batch) return null
  return (
    <div className="min-w-0">
      {saved.length > 0 && (
        <button type="button" className="button button-primary button-compact" disabled={busy || !!blockedReason}
          title={blockedReason || undefined} onClick={() => void run(saved.map(({ call }) => call), true)}>
          {busy && state?.batch ? <LoaderCircle className="animate-spin" size={16} aria-hidden="true" /> : <UnlockKeyhole size={16} aria-hidden="true" />}
          Reveal all ({state?.batch && busy ? state.batch.total : saved.length})
        </button>
      )}
      {state?.batch && (
        <div className="text-sm mt-2">
          <p role="status">{state.batch.revealed} of {state.batch.total} revealed
            {busy && ` · Checking call ${Math.min(state.batch.checked + 1, state.batch.total)}`}
          </p>
          {state.errors.length > 0 && (
            <ul className="field-error" aria-label="Reveal errors">
              {state.errors.map(({ id, stock, message }) => <li key={id}>{stock ?? 'Call'} · {message}</li>)}
            </ul>
          )}
          {!busy && <button type="button" className="text-button" onClick={dismiss}>Dismiss</button>}
        </div>
      )}
    </div>
  )
}

export function MissingRevealBackups({ address, calls }: { address: string; calls: WalletCall[] }) {
  if (!calls.length) return null
  return (
    <ul className="grid gap-2" aria-label="Calls missing a backup">
      {calls.map(({ call }) => (
        <li key={call.id} className="flex flex-wrap items-center gap-2">
          <strong className="text-sm">{call.stock}</strong>
          <BackupImport address={address} className="button-compact" />
        </li>
      ))}
    </ul>
  )
}
