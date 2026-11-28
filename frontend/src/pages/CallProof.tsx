import { AlertCircle, CircleCheck, ExternalLink, Fingerprint } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AIBadge } from '../components/AIBadge'
import { CallPriceSummary, scoreBreakdown, ScoreVerdict } from '../components/CallScore'
import { CopyButton } from '../components/CopyButton'
import { HashBadge } from '../components/HashBadge'
import { LoadingState } from '../components/LoadingState'
import { PriceChart } from '../components/PriceChart'
import { ScoringExplainer } from '../components/ScoringExplainer'
import { StatusChip } from '../components/StatusChip'
import { getCall, getCallPriceChart, getCallTransactions, subscribeToCallChanges, verifyCall } from '../lib/api'
import { isChainMode } from '../lib/chainEnv'
import { shortAddress } from '../lib/format'
import { callProofPath, callShareText } from '../lib/proof'
import { formatCountdown, formatMarketDate } from '../lib/time'
import { useRequest } from '../lib/useRequest'
import type { CallProofDetails } from '../types'

const verificationMessage = {
  match: 'Matches the seal: this call was made before the deadline and never edited.',
  contract: 'Verified by the contract at reveal.',
  mismatch: 'The transaction data did not match the seal.',
  demo: 'Matches the seal (mock verification).',
}

function ProofTransactions({ proof }: { proof: CallProofDetails }) {
  const { call } = proof
  const load = useCallback(() => getCallTransactions(proof), [proof])
  const { data, loading } = useRequest(load)
  const [result, setResult] = useState<keyof typeof verificationMessage | 'pending' | null>(null)
  const revealed = call.status !== 'SEALED' && call.status !== 'EXPIRED'

  async function verify() {
    setResult('pending')
    setResult(await verifyCall(call, data?.reveal))
  }

  return (
    <div className="proof-transactions">
      <dl className="proof-meta">
        <div>
          <dt className="field-label">Seal transaction</dt>
          <dd>{data?.seal ? <HashBadge hash={data.seal} txHash={isChainMode ? data.seal : undefined} label="Seal transaction hash" />
            : <span className="text-sm text-muted">{loading ? 'Looking up transaction…' : 'Unavailable'}</span>}</dd>
        </div>
        {revealed && <div>
          <dt className="field-label">Reveal transaction</dt>
          <dd>{data?.reveal ? <HashBadge hash={data.reveal} txHash={isChainMode ? data.reveal : undefined} label="Reveal transaction hash" />
            : <span className="text-sm text-muted">{loading ? 'Looking up transaction…' : 'Unavailable'}</span>}</dd>
        </div>}
      </dl>
      {revealed && (
        <>
          <button className="button button-outline" type="button" onClick={() => void verify()} disabled={loading || result === 'pending'}>
            {result === 'pending' ? 'Verifying…' : 'Verify it yourself'}
          </button>
          <p role="status" className={result === 'mismatch' ? 'proof-verification tone-red' : 'proof-verification tone-green'}>
            {result && result !== 'pending' && (
              <>
                {result === 'mismatch'
                  ? <AlertCircle size={16} aria-hidden="true" />
                  : <CircleCheck size={16} aria-hidden="true" />}
                <span>{verificationMessage[result]}</span>
              </>
            )}
          </p>
        </>
      )}
    </div>
  )
}

function ProofDetails({ proof }: { proof: CallProofDetails }) {
  const { call, tipsterName } = proof
  const deadline = formatMarketDate(call.deadline, isChainMode)
  const lead = Date.parse(call.deadline) - Date.parse(call.createdAt)
  const url = new URL(callProofPath(call.id), window.location.origin).href
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(callShareText(call, deadline, url))}`
  const revealed = call.status !== 'SEALED' && call.status !== 'EXPIRED'
  const chart = getCallPriceChart(call)
  const breakdown = revealed ? scoreBreakdown(call, chart.score) : null

  return (
    <article className="surface form-panel proof-page liquid-glass glass-wash" data-glass>
      <header className="proof-page-heading">
        <span className="large-icon tone-neutral"><Fingerprint size={26} aria-hidden="true" /></span>
        <div>
          <h1>{call.stock} call proof</h1>
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/tipster/${call.tipsterAddress}`} className="proof-tipster">{tipsterName ?? shortAddress(call.tipsterAddress)}</Link>
            <AIBadge address={call.tipsterAddress} isAI={proof.tipsterIsAI} />
          </div>
        </div>
        {revealed ? <ScoreVerdict result={chart.score.result} stock={call.stock} /> : <StatusChip status={call.status} />}
      </header>
      <dl className="proof-meta">
        <div><dt className="field-label">Sealed at</dt><dd><time dateTime={call.createdAt}>{formatMarketDate(call.createdAt, isChainMode)}</time></dd></div>
        <div><dt className="field-label">Deadline</dt><dd><time dateTime={call.deadline}>{deadline}</time></dd></div>
        {revealed && <div><dt className="field-label">Prediction</dt><dd>{call.direction === 'UP' ? 'Up' : 'Down'} {call.targetPct}%</dd></div>}
      </dl>
      <p className="text-sm text-muted">Sealed {formatCountdown(lead)} before the deadline</p>
      {call.status === 'EXPIRED' && <p className="text-sm">The reveal window closed before this call was revealed. It counts as a loss.</p>}
      <section className="proof-record" aria-label="Closing prices">
        {breakdown ?? <CallPriceSummary score={chart.score} />}
        <PriceChart chart={chart} />
        <p className="form-hint">{chart.score.source === 'Real PSX'
          ? 'Prices from PSX daily closes; anyone can re-check them.'
          : 'This proof uses synthetic closing prices from the sample dataset.'}</p>
      </section>
      <ScoringExplainer />
      <section className="proof-record" aria-label="Cryptographic record">
        {!isChainMode && <p className="form-hint">Simulated demo proof</p>}
        <div><span className="field-label">Commit hash</span><HashBadge hash={call.commitHash} /></div>
        <ProofTransactions key={call.status} proof={proof} />
      </section>
      <div className="form-actions proof-share">
        <CopyButton value={url} label="Copy link" withText />
        <a className="button button-primary button-compact" href={whatsapp} target="_blank" rel="noopener noreferrer">
          Share on WhatsApp <ExternalLink size={15} aria-hidden="true" />
        </a>
      </div>
    </article>
  )
}

export function CallProof() {
  const { id = '' } = useParams()
  const load = useCallback(() => getCall(id), [id])
  const { data, error, loading, reload } = useRequest(load)
  const status = data?.call.status

  useEffect(() => {
    if (status !== 'SEALED') return
    window.addEventListener('focus', reload)
    const unsubscribe = subscribeToCallChanges(reload)
    return () => { window.removeEventListener('focus', reload); unsubscribe() }
  }, [status, reload])

  return (
    <main id="main" className="container-narrow inner-main">
      <Link to="/" className="back-link">Back to leaderboard</Link>
      {loading && <div className="surface liquid-glass glass-wash" data-glass><LoadingState>Loading call proof…</LoadingState></div>}
      {error && <p className="surface panel-message text-danger liquid-glass glass-wash" data-glass role="alert">{error}</p>}
      {data === null && <div className="surface panel-message liquid-glass glass-wash" data-glass><h1 className="subheading">Call not found</h1></div>}
      {data && <ProofDetails key={id} proof={data} />}
    </main>
  )
}
