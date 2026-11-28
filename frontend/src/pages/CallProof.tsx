import { ArrowDownRight, ArrowLeft, ArrowUpRight, ExternalLink, Fingerprint, ShieldCheck } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AIBadge } from '../components/AIBadge'
import { CallPriceSummary, ScoreVerdict } from '../components/CallScore'
import { CopyButton } from '../components/CopyButton'
import { HashBadge } from '../components/HashBadge'
import { LoadingState } from '../components/LoadingState'
import { glide, itemMotion, listMotion } from '../components/motion'
import { PriceChart } from '../components/PriceChart'
import { StatusChip } from '../components/StatusChip'
import { getCall, getCallPriceChart, getCallTransactions, subscribeToCallChanges, verifyCall } from '../lib/api'
import { isChainMode } from '../lib/chain'
import { shortAddress } from '../lib/format'
import { callProofPath, callShareText } from '../lib/proof'
import { formatCountdown, formatMarketDate } from '../lib/time'
import { useRequest } from '../lib/useRequest'
import type { CallProofDetails } from '../types'

const verificationMessage = {
  match: '✅ Matches the seal: this call was made before the deadline and never edited',
  contract: 'Verified by the contract at reveal',
  mismatch: 'The transaction data did not match the seal.',
  demo: '✅ Matches the seal (mock verification)',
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
            <ShieldCheck size={16} aria-hidden="true" />
            {result === 'pending' ? 'Verifying…' : 'Verify it yourself'}
          </button>
          <p role="status" className={result === 'mismatch' ? 'proof-verification tone-red' : 'proof-verification tone-green'}>
            <AnimatePresence mode="wait">
              {result && result !== 'pending' && (
                <motion.span
                  key={result}
                  style={{ display: 'inline-block' }}
                  initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0 }}
                  transition={glide}
                >
                  {verificationMessage[result]}
                </motion.span>
              )}
            </AnimatePresence>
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

  return (
    <motion.article
      className="surface glass-light form-panel proof-page"
      variants={listMotion}
      initial="hidden"
      animate="show"
    >
      <motion.header className="proof-page-heading" variants={itemMotion}>
        <span className="large-icon glass-tile"><Fingerprint size={26} aria-hidden="true" /></span>
        <div>
          <h1>{call.stock} call proof</h1>
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/tipster/${call.tipsterAddress}`} className="proof-tipster">{tipsterName ?? shortAddress(call.tipsterAddress)}</Link>
            <AIBadge address={call.tipsterAddress} isAI={proof.tipsterIsAI} />
          </div>
        </div>
        {revealed ? <ScoreVerdict result={chart.score.result} stock={call.stock} /> : <StatusChip status={call.status} />}
      </motion.header>
      <motion.dl className="proof-meta" variants={itemMotion}>
        <div><dt className="field-label">Sealed at</dt><dd><time dateTime={call.createdAt}>{formatMarketDate(call.createdAt, isChainMode)}</time></dd></div>
        <div><dt className="field-label">Deadline</dt><dd><time dateTime={call.deadline}>{deadline}</time></dd></div>
        {revealed && <div><dt className="field-label">Prediction</dt><dd className="proof-direction">{call.direction === 'UP' ? <ArrowUpRight size={17} aria-hidden="true" /> : <ArrowDownRight size={17} aria-hidden="true" />}{call.direction === 'UP' ? 'Up' : 'Down'} {call.targetPct}%</dd></div>}
      </motion.dl>
      <motion.p className="text-sm text-muted" variants={itemMotion}>Sealed {formatCountdown(lead)} before the deadline</motion.p>
      <motion.section className="proof-record" aria-label="Closing prices" variants={itemMotion}>
        <CallPriceSummary score={chart.score} />
        <PriceChart chart={chart} />
        <p className="form-hint">{chart.score.source === 'Real PSX'
          ? 'Prices from PSX daily closes; anyone can re-check them.'
          : 'This proof uses synthetic closing prices from the sample dataset.'}</p>
      </motion.section>
      <motion.section className="proof-record" aria-label="Cryptographic record" variants={itemMotion}>
        {!isChainMode && <p className="form-hint">Simulated demo proof</p>}
        <div><span className="field-label">Commit hash</span><HashBadge hash={call.commitHash} /></div>
        <ProofTransactions key={call.status} proof={proof} />
      </motion.section>
      <motion.div className="form-actions proof-share" variants={itemMotion}>
        <CopyButton value={url} label="Copy link" withText />
        <a className="button button-primary button-compact" href={whatsapp} target="_blank" rel="noopener noreferrer">
          Share on WhatsApp <ExternalLink size={15} aria-hidden="true" />
        </a>
      </motion.div>
    </motion.article>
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
      <Link to="/" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Back to leaderboard</Link>
      {loading && <div className="surface"><LoadingState>Loading call proof…</LoadingState></div>}
      {error && <p className="surface panel-message text-danger" role="alert">{error}</p>}
      {data === null && <div className="surface empty-state"><h1>Call not found</h1><p>No call matches this proof link.</p></div>}
      {data && <ProofDetails key={id} proof={data} />}
    </main>
  )
}
