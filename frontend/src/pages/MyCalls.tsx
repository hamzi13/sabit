import {
  Clock3,
  Info,
  LoaderCircle,
  Plus,
  UnlockKeyhole,
  Upload,
  Wallet,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { Link } from 'react-router-dom'
import { CallCard } from '../components/CallCard'
import { LoadingState } from '../components/LoadingState'
import { WalletButton } from '../components/WalletButton'
import { useWallet } from '../context/WalletContext'
import { getMyCalls, importBackup, revealCall } from '../lib/api'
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
  const { address, wrongNetwork } = useWallet()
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
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{
    address: string
    message: string
    error: boolean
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

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !address || importing) return
    setImporting(true)
    setImportResult(null)
    try {
      const stored = await importBackup(address, await file.text())
      setImportResult({
        address,
        error: false,
        message: stored
          ? 'Backup imported.'
          : 'Backup imported for this tab. Keep the file to use again later.',
      })
      reload()
    } catch (reason) {
      setImportResult({ address, error: true, message: errorMessage(reason) })
    } finally {
      setImporting(false)
    }
  }

  async function handleReveal(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    if (pendingId || !address || wrongNetwork) return
    const secret = new FormData(event.currentTarget).get('secret')
    setPendingId(id)
    setRevealError(null)
    try {
      setRevealedCall(
        await revealCall(
          id,
          address,
          typeof secret === 'string' ? secret : undefined,
        ),
      )
      reload()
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
            {isChainMode && (
              <label className="button button-outline file-button">
                <Upload size={17} aria-hidden="true" />{' '}
                {importing ? 'Importing…' : 'Import backup'}
                <input
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  disabled={importing}
                  onChange={handleImport}
                />
              </label>
            )}
            <Link to="/new" className="button button-primary">
              <Plus size={18} aria-hidden="true" /> New call
            </Link>
          </div>
        )}
      </header>

      {address && importResult?.address === address && (
        <p
          className={
            importResult.error ? 'field-error' : 'text-success text-sm'
          }
          role={importResult.error ? 'alert' : 'status'}
        >
          {importResult.message}
        </p>
      )}
      <div className="notice notice-amber calls-notice liquid-glass glass-wash" data-glass>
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
          className="surface empty-state liquid-glass glass-wash"
          aria-labelledby="connect-title"
          data-glass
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
        <div className="surface liquid-glass glass-wash" data-glass>
          <LoadingState>Loading your calls…</LoadingState>
        </div>
      )}
      {address && error && (
        <p className="surface panel-message text-danger liquid-glass glass-wash" role="alert" data-glass>
          {error}
        </p>
      )}
      {address && calls?.length === 0 && (
        <p className="surface panel-message liquid-glass glass-wash" data-glass>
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
          {calls.map(({ call, revealBy, requiresSecret, hasSavedSecret }) => {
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
            const windowClosed =
              now >= Date.parse(revealBy) + (isChainMode ? 1000 : 0)
            const canReveal = remainingMs <= 0 && !windowClosed
            const pending = pendingId === call.id
            if (isChainMode) {
              return (
                <CallCard
                  key={call.id}
                  call={call}
                  actions={
                    <form
                      className="reveal-form"
                      onSubmit={(event) => handleReveal(event, call.id)}
                    >
                      {remainingMs > 0 && (
                        <span className="countdown">
                          <Clock3 size={16} aria-hidden="true" />
                          <span>Reveal opens in</span>
                          <strong>{formatCountdown(remainingMs)}</strong>
                        </span>
                      )}
                      {windowClosed ? (
                        <p className="text-muted text-sm">
                          Reveal window closed — this call counts as a loss
                        </p>
                      ) : (
                        <p className="call-date">
                          Reveal by{' '}
                          <time dateTime={revealBy}>
                            {formatMarketDate(revealBy, true)}
                          </time>
                        </p>
                      )}
                      {!hasSavedSecret && (
                        <p className="field-error">
                          Secret not on this device — import your backup to
                          reveal
                        </p>
                      )}
                      <div className="reveal-controls">
                        <button
                          type="submit"
                          className="button button-primary button-compact"
                          disabled={
                            !canReveal ||
                            !hasSavedSecret ||
                            pendingId !== null ||
                            wrongNetwork
                          }
                        >
                          {pending ? (
                            <LoaderCircle
                              className="animate-spin"
                              size={16}
                              aria-hidden="true"
                            />
                          ) : (
                            <UnlockKeyhole size={16} aria-hidden="true" />
                          )}
                          {pending ? 'Revealing…' : 'Reveal'}
                        </button>
                        {pending && (
                          <span className="text-muted text-sm" role="status">
                            Transaction pending
                          </span>
                        )}
                      </div>
                      {revealError?.id === call.id && (
                        <p className="field-error" role="alert">
                          {revealError.message}
                        </p>
                      )}
                    </form>
                  }
                />
              )
            }
            return (
              <CallCard
                key={call.id}
                call={call}
                actions={
                  remainingMs > 0 ? (
                    <span className="countdown">
                      <Clock3 size={16} aria-hidden="true" />
                      <span>Opens in</span>
                      <strong>{formatCountdown(remainingMs)}</strong>
                    </span>
                  ) : canReveal ? (
                    <form
                      className="reveal-form"
                      onSubmit={(event) => handleReveal(event, call.id)}
                    >
                      <p className="call-date">
                        Reveal by{' '}
                        <time dateTime={revealBy}>
                          {formatMarketDate(revealBy)}
                        </time>
                      </p>
                      <div className="reveal-controls">
                        {requiresSecret && (
                          <input
                            className="field secret-input"
                            name="secret"
                            type="password"
                            placeholder="Secret key"
                            aria-label="Secret key"
                            aria-describedby={revealError?.id === call.id ? `reveal-error-${call.id}` : undefined}
                            autoComplete="off"
                            required
                            onInvalid={(event) => {
                              event.preventDefault()
                              setRevealError({ id: call.id, message: event.currentTarget.validationMessage })
                              event.currentTarget.focus()
                            }}
                            onChange={() => {
                              if (revealError?.id === call.id) setRevealError(null)
                            }}
                          />
                        )}
                        <button
                          type="submit"
                          className="button button-primary button-compact"
                          disabled={pendingId !== null}
                        >
                          {pending ? (
                            <LoaderCircle
                              className="animate-spin"
                              size={16}
                              aria-hidden="true"
                            />
                          ) : (
                            <UnlockKeyhole size={16} aria-hidden="true" />
                          )}
                          {pending ? 'Revealing…' : 'Reveal'}
                        </button>
                      </div>
                      {revealError?.id === call.id && (
                        <p className="field-error" id={`reveal-error-${call.id}`} role="alert">
                          {revealError.message}
                        </p>
                      )}
                    </form>
                  ) : (
                    <span className="text-muted text-sm">
                      Reveal window closed
                    </span>
                  )
                }
              />
            )
          })}
        </section>
      )}
    </main>
  )
}
