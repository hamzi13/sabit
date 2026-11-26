import { AlertTriangle, ArrowDownRight, ArrowUpRight, Check, ChevronDown, CircleCheck, KeyRound, LoaderCircle, LockKeyhole, Sparkles } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CopyButton } from '../components/CopyButton'
import { HashBadge } from '../components/HashBadge'
import { WalletButton } from '../components/WalletButton'
import { useWallet } from '../context/WalletContext'
import { getCallFormOptions, parseTip, sealCall } from '../lib/api'
import { errorMessage } from '../lib/format'
import { formatMarketDate, fromMarketInput, toMarketInput } from '../lib/time'
import { useRequest } from '../lib/useRequest'
import type { Prediction, SealReceipt } from '../types'

interface Draft {
  stock: string
  direction: Prediction['direction']
  target: string
  cutoff: string
}

const steps = ['Draft tip', 'Review & seal', 'Save secret']

export function NewCall() {
  const { address } = useWallet()
  const { data: options, error: optionsError } = useRequest(getCallFormOptions)
  const [mode, setMode] = useState<'paste' | 'manual'>('paste')
  const [text, setText] = useState('')
  const [originalText, setOriginalText] = useState<string>()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [receipt, setReceipt] = useState<SealReceipt | null>(null)
  const [parsing, setParsing] = useState(false)
  const [sealing, setSealing] = useState(false)
  const [parseError, setParseError] = useState('')
  const [sealError, setSealError] = useState('')
  const showDraft = draft && (mode === 'manual' || originalText)
  const currentStep = receipt ? 2 : showDraft ? 1 : 0

  async function handleParse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!text.trim() || parsing || sealing) return
    setParsing(true)
    setParseError('')
    try {
      const result = await parseTip(text.trim())
      setDraft({ stock: result.stock, direction: result.direction, target: String(result.targetPct), cutoff: toMarketInput(result.deadline) })
      setOriginalText(text.trim())
      setSealError('')
    } catch (error) {
      setParseError(errorMessage(error))
    } finally {
      setParsing(false)
    }
  }

  function toggleManual() {
    if (!options) return
    if (mode === 'manual') {
      setMode('paste')
    } else {
      setMode('manual')
      setParseError('')
      if (!draft) setDraft({ stock: '', direction: 'UP', target: '', cutoff: toMarketInput(options.deadline) })
    }
  }

  async function handleSeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!address || !draft || sealing || parsing) return
    const cutoff = fromMarketInput(draft.cutoff)
    if (!Number.isFinite(cutoff) || cutoff <= Date.now()) {
      setSealError('Choose a future market cutoff in Pakistan Standard Time.')
      return
    }
    setSealing(true)
    setSealError('')
    try {
      setReceipt(await sealCall({
        tipsterAddress: address,
        stock: draft.stock,
        direction: draft.direction,
        targetPct: Number(draft.target),
        deadline: new Date(cutoff).toISOString(),
        originalText,
      }))
    } catch (error) {
      setSealError(errorMessage(error))
    } finally {
      setSealing(false)
    }
  }

  function reset() {
    setReceipt(null)
    setDraft(null)
    setText('')
    setOriginalText(undefined)
    setMode('paste')
  }

  return (
    <main id="main" className="container-form inner-main">
      <header className="page-heading">
        <h1>New call</h1>
        <p>Make a PSX prediction and keep it sealed until the market cutoff.</p>
      </header>
      <ol className="wizard-steps" aria-label="Call creation steps">
        {steps.map((step, index) => (
          <li key={step} className={index <= currentStep ? 'wizard-step reached' : 'wizard-step'} aria-current={index === currentStep ? 'step' : undefined}>
            <span>{index < currentStep ? <Check size={15} aria-hidden="true" /> : index + 1}</span>
            {step}
          </li>
        ))}
      </ol>

      {receipt ? (
        <section className="surface form-panel receipt" aria-labelledby="receipt-title">
          <div className="receipt-heading">
            <span className="large-icon tone-green"><CircleCheck size={26} aria-hidden="true" /></span>
            <div><h2 id="receipt-title">Call sealed</h2><p>Reveal opens at {formatMarketDate(receipt.deadline)}.</p></div>
          </div>
          <div className="receipt-hash"><span className="field-label">Commit hash</span><HashBadge hash={receipt.commitHash} txHash={receipt.txHash} /></div>
          <div className="notice notice-amber">
            <AlertTriangle size={20} aria-hidden="true" />
            <div>
              <p>Save your secret key. You need it to reveal this call. If you don't reveal before the deadline, it counts as a loss.</p>
              <p className="notice-detail">Reveal by <time dateTime={receipt.revealBy}>{formatMarketDate(receipt.revealBy)}</time>.</p>
            </div>
          </div>
          <div>
            <p className="field-label">Secret key</p>
            <div className="secret-value"><KeyRound size={18} aria-hidden="true" /><code>{receipt.secret}</code><CopyButton value={receipt.secret} label="Copy secret key" withText /></div>
          </div>
          <div className="form-actions">
            <Link to="/my-calls" className="button button-primary">View my calls</Link>
            <button type="button" className="button button-outline" onClick={reset}>Make another call</button>
          </div>
        </section>
      ) : (
        <div className="form-flow">
          <section className="surface form-panel" aria-label="Draft your tip">
            {mode === 'paste' && (
              <form onSubmit={handleParse} className="draft-form">
                <label htmlFor="tip" className="field-label">Paste your tip <span>(English, Urdu or Roman Urdu)</span></label>
                <textarea id="tip" className="field tip-input" dir="auto" rows={4} value={text} onChange={(event) => setText(event.target.value)} placeholder="OGDC kal 5% upar jayega" disabled={parsing || sealing} />
                {parseError && <p className="field-error" role="alert">{parseError}</p>}
                <div className="form-actions">
                  <button type="submit" className="button button-primary" disabled={!text.trim() || parsing || sealing}>
                    {parsing ? <LoaderCircle className="animate-spin" size={17} aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
                    {parsing ? 'Parsing…' : 'Parse with AI'}
                  </button>
                  <button type="button" className="text-button" onClick={toggleManual} disabled={!options || parsing || sealing}>Fill manually</button>
                </div>
              </form>
            )}
            {mode === 'manual' && (
              <div className="manual-heading">
                <h2 className="subheading">Fill in your tip</h2>
                <button type="button" className="text-button" onClick={toggleManual} disabled={sealing}>Use a pasted tip</button>
              </div>
            )}
            {optionsError && <p className="field-error" role="alert">{optionsError}</p>}
          </section>

          {showDraft && draft && options && (
            <form className="surface form-panel draft-review" onSubmit={handleSeal} aria-labelledby="draft-title">
              <div>
                <h2 id="draft-title" className="subheading">Review and seal</h2>
                <p className="form-hint">Confirm the details before sealing your prediction.</p>
              </div>
              <fieldset className="input-grid" disabled={sealing || parsing}>
                <label>
                  <span className="field-label">PSX ticker</span>
                  <span className="select-wrap">
                    <select className="field" value={draft.stock} onChange={(event) => setDraft({ ...draft, stock: event.target.value })} required>
                      <option value="" disabled>Choose a ticker</option>
                      {options.tickers.map((ticker) => <option value={ticker} key={ticker}>{ticker}</option>)}
                    </select>
                    <ChevronDown size={16} aria-hidden="true" />
                  </span>
                </label>
                <div>
                  <p id="direction-label" className="field-label">Direction</p>
                  <div className="direction-toggle" role="group" aria-labelledby="direction-label">
                    <button type="button" aria-pressed={draft.direction === 'UP'} onClick={() => setDraft({ ...draft, direction: 'UP' })}><ArrowUpRight size={19} aria-hidden="true" /> Up</button>
                    <button type="button" aria-pressed={draft.direction === 'DOWN'} onClick={() => setDraft({ ...draft, direction: 'DOWN' })}><ArrowDownRight size={19} aria-hidden="true" /> Down</button>
                  </div>
                </div>
                <label>
                  <span className="field-label">Target (%)</span>
                  <input className="field" type="number" step="any" min="0" placeholder="5" value={draft.target} onChange={(event) => setDraft({ ...draft, target: event.target.value })} required />
                </label>
                <label>
                  <span className="field-label">Market cutoff <span>(PKT)</span></span>
                  <input className="field date-field" type="datetime-local" value={draft.cutoff} onChange={(event) => setDraft({ ...draft, cutoff: event.target.value })} required />
                </label>
              </fieldset>
              {sealError && <p className="field-error" role="alert">{sealError}</p>}
              {!address && (
                <div className="connect-inline"><p>Connect your demo wallet to seal this call.</p><WalletButton variant="outline" /></div>
              )}
              <div className="form-actions">
                <button type="submit" className="button button-primary" disabled={!address || sealing || parsing}>
                  {sealing ? <LoaderCircle className="animate-spin" size={17} aria-hidden="true" /> : <LockKeyhole size={17} aria-hidden="true" />}
                  {sealing ? 'Sealing…' : 'Seal on Avalanche'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </main>
  )
}
