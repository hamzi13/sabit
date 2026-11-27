import {
  Clock3,
  Info,
  LoaderCircle,
  Plus,
  UnlockKeyhole,
  Wallet,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react'
import { Link } from 'react-router-dom'
import { BackupImport } from '../components/BackupImport'
import { useChainGuard } from '../components/ChainGuard'
import { CallCard } from '../components/CallCard'
import { LoadingState } from '../components/LoadingState'
import { WalletButton } from '../components/WalletButton'
import { useWallet } from '../context/WalletContext'
import { getMyCalls, revealCall, subscribeToCallChanges } from '../lib/api'
import { isChainMode } from '../lib/chain'
import { errorMessage } from '../lib/format'
import {
  formatCountdown,
  formatMarketDate,
  REVEAL_WINDOW_HOURS,
} from '../lib/time'
import { useRequest } from '../lib/useRequest'
import type { PublicCall } from '../types'

export function MyCalls() {
  const { address } = useWallet()
  const blockedReason = useChainGuard()
  const load = useCallback(() => getMyCalls(address ?? ''), [address])
  const {
    data: calls,
    error,
    loading,
    reload,
  } = useRequest(address ? load : null)
  const [now, setNow] = useState(Date.now)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [revealedCall, setRevealedCall] = useState<PublicCall | null>(null)
  const [revealError, setRevealError] = useState<{
    id: string
    message: string
  } | null>(null)
  const expiresNext = Math.min(
    ...(calls ?? [])
      .filter(({ call }) => call.status === 'SEALED')
      .map(({ revealBy }) => Date.parse(revealBy)),
  )
  const hasSealedCalls = Number.isFinite(expiresNext)

  useEffect(() => {
    if (!hasSealedCalls) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [hasSealedCalls])

  useEffect(() => {
    if (
      hasSealedCalls &&
      (isChainMode ? now >= expiresNext + 1000 : now >= expiresNext)
    )
      reload()
  }, [expiresNext, hasSealedCalls, now, reload])

  useEffect(() => {
    if (address) return subscribeToCallChanges(reload)
  }, [address, reload])

  async function handleReveal(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    if (pendingId || !address || blockedReason) return
    setPendingId(id)
    setRevealError(null)
    try {
      setRevealedCall(await revealCall(id, address))
    } catch (reason) {
      setRevealError({ id, message: errorMessage(reason) })
    } finally {
      setPendingId(null)
    }
  }

  return (
    <main id="main" className="container-narrow inner-main">
      <header className="page-heading split-heading">
        <div>
          <h1>My calls</h1>
          <p>
            Track your sealed calls and reveal them when the market cutoff
            passes.
          </p>
        </div>
        {address && (
          <div className="form-actions">
            <BackupImport key={address} address={address} />
            <Link to="/new" className="button button-primary">
              <Plus size={18} aria-hidden="true" /> New call
            </Link>
          </div>
        )}
      </header>

      <div className="notice notice-amber calls-notice">
        <Info size={20} aria-hidden="true" />
        <div>
          <p>Unrevealed calls count as losses.</p>
          <p className="notice-detail">
            {isChainMode
              ? 'Reveal each call after its deadline and before its reveal window closes.'
              : `You have ${REVEAL_WINDOW_HOURS} hours to reveal a call after its market cutoff.`}
          </p>
        </div>
      </div>

      {!address && (
        <section
          className="surface empty-state"
          aria-labelledby="connect-title"
        >
          <span className="large-icon tone-red">
            <Wallet size={25} aria-hidden="true" />
          </span>
          <h2 id="connect-title">Sign in to see your calls</h2>
          <p>
            {isChainMode
              ? 'Connect the wallet that sealed your calls.'
              : 'Use the demo wallet to see your call history and try a reveal.'}
          </p>
          <WalletButton />
        </section>
      )}
      {address && loading && (
        <div className="surface">
          <LoadingState>Loading your calls…</LoadingState>
        </div>
      )}
      {address && error && (
        <p className="surface panel-message text-danger" role="alert">
          {error}
        </p>
      )}
      {address && calls?.length === 0 && (
        <p className="surface panel-message">
          Your sealed calls will appear here.
        </p>
      )}
      <div className="sr-only" role="status">
        {revealedCall?.status === 'CORRECT' &&
          'Call revealed. The prediction was correct.'}
        {revealedCall?.status === 'WRONG' &&
          'Call revealed. The prediction was wrong.'}
        {revealedCall?.status === 'REVEALED_PENDING_SCORE' &&
          'Reveal transaction confirmed.'}
      </div>
      {address && calls && calls.length > 0 && (
        <section className="call-list" aria-label="Your calls">
          {calls.map(({ call, revealBy, hasSavedSecret }) => {
            const justRevealed = revealedCall?.id === call.id
            if (justRevealed || call.status !== 'SEALED') {
              const expiredActions = isChainMode &&
                call.status === 'EXPIRED' && (
                  <button
                    type="button"
                    className="button button-outline button-compact"
                    disabled
                  >
                    Reveal window closed
                  </button>
                )
              return (
                <CallCard
                  key={call.id}
                  call={justRevealed ? revealedCall : call}
                  justRevealed={justRevealed}
                  actions={expiredActions}
                />
              )
            }
            const remainingMs = Date.parse(call.deadline) - now
            const windowClosed = now >= Date.parse(revealBy) + (isChainMode ? 1000 : 0)
            const canReveal = remainingMs <= 0 && !windowClosed
            const pending = pendingId === call.id
            return (
              <CallCard
                key={call.id}
                call={call}
                actions={
                  <form className="reveal-form" onSubmit={(event) => handleReveal(event, call.id)}>
                    {remainingMs > 0 && (
                      <span className="countdown">
                        <Clock3 size={16} aria-hidden="true" />
                        <span>Reveal opens in</span>
                        <strong>{formatCountdown(remainingMs)}</strong>
                      </span>
                    )}
                    {windowClosed ? (
                      <p className="text-muted text-sm">Reveal window closed — this call counts as a loss</p>
                    ) : (
                      <p className="call-date">
                        Reveal by <time dateTime={revealBy}>{formatMarketDate(revealBy, isChainMode)}</time>
                      </p>
                    )}
                    {!hasSavedSecret && <p className="field-error">Secret not on this device — import your backup to reveal</p>}
                    <div className="reveal-controls">
                      <button
                        type="submit"
                        className="button button-primary button-compact"
                        disabled={!canReveal || !hasSavedSecret || pendingId !== null || !!blockedReason}
                        title={blockedReason || undefined}
                        aria-describedby={blockedReason ? 'chain-guard-message' : undefined}
                      >
                        {pending ? <LoaderCircle className="animate-spin" size={16} aria-hidden="true" /> : <UnlockKeyhole size={16} aria-hidden="true" />}
                        {pending ? 'Revealing…' : 'Reveal'}
                      </button>
                      {pending && isChainMode && <span className="text-muted text-sm" role="status">Transaction pending</span>}
                    </div>
                    {revealError?.id === call.id && <p className="field-error" role="alert">{revealError.message}</p>}
                  </form>
                }
              />
            )
          })}
        </section>
      )}
    </main>
  )
}
