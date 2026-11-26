import { Clock3, Info, LoaderCircle, Plus, UnlockKeyhole, Wallet } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CallCard } from '../components/CallCard'
import { LoadingState } from '../components/LoadingState'
import { WalletButton } from '../components/WalletButton'
import { useWallet } from '../context/WalletContext'
import { getMyCalls, revealCall } from '../lib/api'
import { errorMessage } from '../lib/format'
import { formatCountdown, formatMarketDate, REVEAL_WINDOW_HOURS } from '../lib/time'
import { useRequest } from '../lib/useRequest'
import type { PublicCall } from '../types'

export function MyCalls() {
  const { address } = useWallet()
  const load = useCallback(() => getMyCalls(address ?? ''), [address])
  const { data: calls, error, loading, reload } = useRequest(address ? load : null)
  const [now, setNow] = useState(Date.now)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [revealedCall, setRevealedCall] = useState<PublicCall | null>(null)
  const [revealError, setRevealError] = useState<{ id: string; message: string } | null>(null)
  const expiresNext = Math.min(...(calls ?? []).filter(({ call }) => call.status === 'SEALED').map(({ revealBy }) => Date.parse(revealBy)))
  const hasSealedCalls = Number.isFinite(expiresNext)

  useEffect(() => {
    if (!hasSealedCalls) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [hasSealedCalls])

  useEffect(() => {
    if (hasSealedCalls && now >= expiresNext) reload()
  }, [expiresNext, hasSealedCalls, now, reload])

  async function handleReveal(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    if (pendingId || !address) return
    const secret = new FormData(event.currentTarget).get('secret')
    setPendingId(id)
    setRevealError(null)
    try {
      setRevealedCall(await revealCall(id, typeof secret === 'string' ? secret : undefined))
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
        <div><h1>My calls</h1><p>Track your sealed calls and reveal them when the market cutoff passes.</p></div>
        {address && <Link to="/new" className="button button-primary"><Plus size={18} aria-hidden="true" /> New call</Link>}
      </header>

      <div className="notice notice-amber calls-notice">
        <Info size={20} aria-hidden="true" />
        <div><p>Unrevealed calls count as losses.</p><p className="notice-detail">You have {REVEAL_WINDOW_HOURS} hours to reveal a call after its market cutoff.</p></div>
      </div>

      {!address && (
        <section className="surface empty-state" aria-labelledby="connect-title">
          <span className="large-icon tone-red"><Wallet size={25} aria-hidden="true" /></span>
          <h2 id="connect-title">Connect your wallet</h2>
          <p>Use the demo wallet to see your call history and try a reveal.</p>
          <WalletButton />
        </section>
      )}
      {address && loading && <div className="surface"><LoadingState>Loading your calls…</LoadingState></div>}
      {address && error && <p className="surface panel-message text-danger" role="alert">{error}</p>}
      {address && calls?.length === 0 && <p className="surface panel-message">Your sealed calls will appear here.</p>}
      <div className="sr-only" role="status">
        {revealedCall?.status === 'CORRECT' && 'Call revealed. The prediction was correct.'}
        {revealedCall?.status === 'WRONG' && 'Call revealed. The prediction was wrong.'}
      </div>
      {address && calls && calls.length > 0 && (
        <section className="call-list" aria-label="Your calls">
          {calls.map(({ call, revealBy, requiresSecret }) => {
            const justRevealed = revealedCall?.id === call.id
            if (justRevealed || call.status !== 'SEALED') {
              return <CallCard key={call.id} call={justRevealed ? revealedCall : call} justRevealed={justRevealed} />
            }
            const remainingMs = Date.parse(call.deadline) - now
            const canReveal = remainingMs <= 0 && now < Date.parse(revealBy)
            const pending = pendingId === call.id
            return (
              <CallCard key={call.id} call={call} actions={
                remainingMs > 0 ? (
                  <span className="countdown"><Clock3 size={16} aria-hidden="true" /><span>Opens in</span><strong>{formatCountdown(remainingMs)}</strong></span>
                ) : canReveal ? (
                  <form className="reveal-form" onSubmit={(event) => handleReveal(event, call.id)}>
                    <p className="call-date">Reveal by <time dateTime={revealBy}>{formatMarketDate(revealBy)}</time></p>
                    <div className="reveal-controls">
                      {requiresSecret && <input className="field secret-input" name="secret" type="password" placeholder="Secret key" aria-label="Secret key" autoComplete="off" required />}
                      <button type="submit" className="button button-primary button-compact" disabled={pendingId !== null}>
                        {pending ? <LoaderCircle className="animate-spin" size={16} aria-hidden="true" /> : <UnlockKeyhole size={16} aria-hidden="true" />}
                        {pending ? 'Revealing…' : 'Reveal'}
                      </button>
                    </div>
                    {revealError?.id === call.id && <p className="field-error" role="alert">{revealError.message}</p>}
                  </form>
                ) : <span className="text-muted text-sm">Reveal window closed</span>
              } />
            )
          })}
        </section>
      )}
    </main>
  )
}
