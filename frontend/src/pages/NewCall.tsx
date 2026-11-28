import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CircleCheck,
  Download,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
} from 'lucide-react'
import { useCallback, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CopyButton } from '../components/CopyButton'
import { GlassSelect } from '../components/GlassSelect'
import { MarketCutoffPicker } from '../components/MarketCutoffPicker'
import { ProofDetails } from '../components/ProofDetails'
import { WalletButton } from '../components/WalletButton'
import { useWallet } from '../context/WalletContext'
import {
  getCallFormOptions,
  getRegistration,
  parseTip,
  registerTipster,
  sealCall,
} from '../lib/api'
import { isChainMode } from '../lib/chain'
import { errorMessage } from '../lib/format'
import {
  formatMarketDate,
  fromMarketInput,
  HOUR_MS,
  mockMarketDeadline,
  toMarketInput,
} from '../lib/time'
import { useRequest } from '../lib/useRequest'
import type { Prediction, SealReceipt } from '../types'

interface Draft {
  stock: string
  direction: Prediction['direction']
  target: string
  cutoff: string
}

const steps = ['Draft tip', 'Review & seal', 'Save secret']
const cutoffError = 'Choose a future market cutoff in Pakistan Standard Time.'
const quickDeadlines = [
  {
    label: 'Demo: +2 min',
    choose: () => new Date(Date.now() + 120_000).toISOString(),
  },
  {
    label: '+1 hour',
    choose: () => new Date(Date.now() + HOUR_MS).toISOString(),
  },
  { label: 'Tomorrow 3:30 PM (PSX close)', choose: () => mockMarketDeadline() },
]

function downloadBackup(name: string, content: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function NewCall() {
  const { address, wrongNetwork } = useWallet()
  const loadRegistration = useCallback(
    () => getRegistration(address ?? ''),
    [address],
  )
  const registration = useRequest(
    isChainMode && address ? loadRegistration : null,
  )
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
  const [targetError, setTargetError] = useState('')
  const [tickerInvalid, setTickerInvalid] = useState(false)
  const [registering, setRegistering] = useState(false)
  const [registrationError, setRegistrationError] = useState('')
  const [registrationTx, setRegistrationTx] = useState<{
    address: string
    hash: string
  } | null>(null)
  const justRegistered = Boolean(address && registrationTx?.address === address)
  const needsRegistration = registration.data === null && !justRegistered
  const showDraft = draft && (mode === 'manual' || originalText)
  const currentStep = receipt ? 2 : showDraft ? 1 : 0
  const backupText = receipt?.backup
    ? JSON.stringify(receipt.backup, null, 2)
    : ''

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!address || registering || wrongNetwork) return
    const form = new FormData(event.currentTarget)
    setRegistering(true)
    setRegistrationError('')
    try {
      const hash = await registerTipster(
        address,
        String(form.get('name')),
        form.has('isAI'),
      )
      setRegistrationTx({ address, hash })
      registration.reload()
    } catch (error) {
      setRegistrationError(errorMessage(error))
    } finally {
      setRegistering(false)
    }
  }

  async function handleParse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!text.trim() || parsing || sealing) return
    setParsing(true)
    setParseError('')
    try {
      const result = await parseTip(text.trim())
      setDraft({
        stock: result.stock,
        direction: result.direction,
        target: String(result.targetPct),
        cutoff: toMarketInput(result.deadline),
      })
      setOriginalText(text.trim())
      setSealError('')
      setTargetError('')
      setTickerInvalid(false)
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
      if (!draft)
        setDraft({
          stock: '',
          direction: 'UP',
          target: '',
          cutoff: toMarketInput(options.deadline),
        })
    }
  }

  async function handleSeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (
      !address ||
      !draft ||
      sealing ||
      parsing ||
      wrongNetwork ||
      (isChainMode && !registration.data && !justRegistered)
    )
      return
    const cutoff = fromMarketInput(draft.cutoff)
    if (!Number.isFinite(cutoff) || cutoff <= Date.now()) {
      setSealError(cutoffError)
      return
    }
    setSealing(true)
    setSealError('')
    try {
      setReceipt(
        await sealCall({
          tipsterAddress: address,
          stock: draft.stock,
          direction: draft.direction,
          targetPct: Number(draft.target),
          deadline: new Date(cutoff).toISOString(),
          originalText,
        }),
      )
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
    setTargetError('')
    setTickerInvalid(false)
  }

  return (
    <main id="main" className="container-form inner-main">
      <header className="page-heading">
        <h1>New call</h1>
        <p>Make a PSX prediction and keep it sealed until the market cutoff.</p>
      </header>
      <ol className="wizard-steps" aria-label="Call creation steps">
        {steps.map((step, index) => (
          <li
            key={step}
            className={
              index <= currentStep ? 'wizard-step reached' : 'wizard-step'
            }
            aria-current={index === currentStep ? 'step' : undefined}
          >
            <span>
              {index < currentStep ? (
                <Check size={15} aria-hidden="true" />
              ) : (
                index + 1
              )}
            </span>
            {step}
          </li>
        ))}
      </ol>

      {receipt ? (
        <section
          className="surface form-panel receipt liquid-glass glass-wash"
          data-glass
          aria-labelledby="receipt-title"
        >
          <div className="receipt-heading">
            <span className="large-icon tone-green">
              <CircleCheck size={26} aria-hidden="true" />
            </span>
            <div>
              <h2 id="receipt-title">Call sealed</h2>
              <p>
                Reveal opens at{' '}
                {formatMarketDate(receipt.deadline, isChainMode)}.
              </p>
            </div>
          </div>
          <ProofDetails hash={receipt.commitHash} txHash={receipt.txHash} />
          <div className="notice notice-amber liquid-glass glass-wash" data-glass>
            <AlertTriangle size={20} aria-hidden="true" />
            <div>
              <p>
                {receipt.backup
                  ? receipt.savedOnDevice
                    ? 'Your secret is saved in this browser. Keep a backup so you can reveal from another device.'
                    : 'This browser could not save your secret. Download the backup so you can reveal later.'
                  : "Save your secret key. You need it to reveal this call. If you don't reveal before the deadline, it counts as a loss."}
              </p>
              <p className="notice-detail">
                Reveal by{' '}
                <time dateTime={receipt.revealBy}>
                  {formatMarketDate(receipt.revealBy, isChainMode)}
                </time>
                .
              </p>
            </div>
          </div>
          {receipt.backup ? (
            <div className="form-actions">
              <button
                type="button"
                className="button button-outline button-compact"
                onClick={() =>
                  downloadBackup(
                    `sabit-call-${receipt.backup?.callId}.json`,
                    backupText,
                  )
                }
              >
                <Download size={16} aria-hidden="true" /> Download backup
                (.json)
              </button>
              <CopyButton value={backupText} label="Copy backup" withText />
            </div>
          ) : (
            <div>
              <p className="field-label">Secret key</p>
              <div className="secret-value">
                <KeyRound size={18} aria-hidden="true" />
                <code>{receipt.secret}</code>
                <CopyButton
                  value={receipt.secret}
                  label="Copy secret key"
                  withText
                />
              </div>
            </div>
          )}
          <div className="form-actions">
            <Link to="/my-calls" className="button button-primary">
              View my calls
            </Link>
            <button
              type="button"
              className="button button-outline"
              onClick={reset}
            >
              Make another call
            </button>
          </div>
        </section>
      ) : needsRegistration ? (
        <form
          key={address}
          className="surface form-panel draft-form liquid-glass glass-wash"
          data-glass
          onSubmit={handleRegister}
        >
          <h2 className="subheading">Pick your tipster name</h2>
          <label>
            <span className="field-label">Tipster name</span>
            <input
              className="field"
              name="name"
              autoComplete="nickname"
              aria-describedby={registrationError ? 'registration-error' : undefined}
              onInvalid={(event) => {
                event.preventDefault()
                setRegistrationError(event.currentTarget.validationMessage)
                event.currentTarget.focus()
              }}
              onChange={() => setRegistrationError('')}
              required
              disabled={registering}
            />
          </label>
          <label className="checkbox-label">
            <input type="checkbox" name="isAI" disabled={registering} /> I’m an
            AI tipster
          </label>
          {registrationError && (
            <p id="registration-error" className="field-error" role="alert">
              {registrationError}
            </p>
          )}
          <div className="form-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={registering || wrongNetwork}
            >
              {registering ? 'Registering…' : 'Register'}
            </button>
            {registering && (
              <span className="text-muted text-sm" role="status">
                Transaction pending
              </span>
            )}
          </div>
        </form>
      ) : (
        <div className="form-flow">
          {justRegistered && registrationTx && (
            <div className="surface panel-message liquid-glass glass-wash" role="status" data-glass>
              <p>Registration confirmed</p>
              <ProofDetails
                hash={registrationTx.hash}
                txHash={registrationTx.hash}
                label="Registration transaction"
              />
            </div>
          )}
          {registration.loading && (
            <p className="text-muted text-sm" role="status">
              Checking tipster registration…
            </p>
          )}
          {registration.error && (
            <p className="field-error" role="alert">
              {registration.error}{' '}
              <button
                className="text-button"
                type="button"
                onClick={registration.reload}
              >
                Retry
              </button>
            </p>
          )}
          <section
            className="surface form-panel liquid-glass glass-wash"
            aria-label="Draft your tip"
            data-glass
          >
            {mode === 'paste' && (
              <form onSubmit={handleParse} className="draft-form">
                <label htmlFor="tip" className="field-label">
                  Paste your tip <span>(English, Urdu or Roman Urdu)</span>
                </label>
                <textarea
                  id="tip"
                  className="field tip-input"
                  dir="auto"
                  rows={4}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="OGDC kal 5% upar jayega"
                  aria-describedby={parseError ? 'parse-error' : undefined}
                  disabled={parsing || sealing}
                />
                {parseError && (
                  <p id="parse-error" className="field-error" role="alert">
                    {parseError}
                  </p>
                )}
                <div className="form-actions">
                  <button
                    type="submit"
                    className="button button-primary"
                    disabled={!text.trim() || parsing || sealing}
                  >
                    {parsing ? (
                      <LoaderCircle
                        className="animate-spin"
                        size={17}
                        aria-hidden="true"
                      />
                    ) : (
                      <Sparkles size={17} aria-hidden="true" />
                    )}
                    {parsing ? 'Preparing…' : 'Review prediction'}
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={toggleManual}
                    disabled={!options || parsing || sealing}
                  >
                    Fill manually
                  </button>
                </div>
              </form>
            )}
            {mode === 'manual' && (
              <div className="manual-heading">
                <h2 className="subheading">Fill in your tip</h2>
                <button
                  type="button"
                  className="text-button"
                  onClick={toggleManual}
                  disabled={sealing}
                >
                  Use a pasted tip
                </button>
              </div>
            )}
            {optionsError && (
              <p className="field-error" role="alert">
                {optionsError}
              </p>
            )}
          </section>

          {showDraft && draft && options && (
            <form
              className="surface form-panel draft-review liquid-glass glass-wash"
              data-glass
              onSubmit={handleSeal}
              aria-labelledby="draft-title"
            >
              <div>
                <h2 id="draft-title" className="subheading">
                  Review and seal
                </h2>
                <p className="form-hint">
                  Confirm the details before sealing your prediction.
                </p>
              </div>
              <fieldset className="input-grid" disabled={sealing || parsing}>
                <div
                  className="call-ticker-control"
                  onInvalid={(event) => {
                    event.preventDefault()
                    setTickerInvalid(true)
                    event.currentTarget.querySelector('button')?.focus()
                  }}
                >
                  <label className="field-label" htmlFor="call-ticker">
                    PSX ticker
                  </label>
                  <GlassSelect
                    id="call-ticker"
                    value={draft.stock}
                    options={options.tickers.map((ticker) => ({
                      value: ticker,
                      label: ticker,
                    }))}
                    onValueChange={(stock) => {
                      setDraft({ ...draft, stock })
                      setTickerInvalid(false)
                    }}
                    placeholder="Choose a ticker"
                    disabled={sealing || parsing}
                    errorId={tickerInvalid ? 'ticker-error' : undefined}
                    required
                  />
                  {tickerInvalid && (
                    <p className="field-error field-error-inline" id="ticker-error" role="alert">
                      Choose a PSX ticker.
                    </p>
                  )}
                </div>
                <div>
                  <p id="direction-label" className="field-label">
                    Direction
                  </p>
                  <div
                    className="direction-toggle"
                    role="group"
                    aria-labelledby="direction-label"
                  >
                    <button
                      type="button"
                      aria-pressed={draft.direction === 'UP'}
                      onClick={() => setDraft({ ...draft, direction: 'UP' })}
                    >
                      <ArrowUpRight size={19} aria-hidden="true" /> Up
                    </button>
                    <button
                      type="button"
                      aria-pressed={draft.direction === 'DOWN'}
                      onClick={() => setDraft({ ...draft, direction: 'DOWN' })}
                    >
                      <ArrowDownRight size={19} aria-hidden="true" /> Down
                    </button>
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="call-target">Target (%)</label>
                  <input
                    id="call-target"
                    className="field call-target-control"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    placeholder="5"
                    value={draft.target}
                    aria-invalid={Boolean(targetError) || undefined}
                    aria-describedby={targetError ? 'target-error' : undefined}
                    onInvalid={(event) => {
                      event.preventDefault()
                      setTargetError(event.currentTarget.validationMessage)
                      event.currentTarget.focus()
                    }}
                    onChange={(event) => {
                      setDraft({ ...draft, target: event.target.value })
                      setTargetError('')
                    }}
                    required
                  />
                  {targetError && (
                    <span className="field-error field-error-inline" id="target-error" role="alert">
                      {targetError}
                    </span>
                  )}
                </div>
                <MarketCutoffPicker
                  value={draft.cutoff}
                  withSeconds={isChainMode}
                  disabled={sealing || parsing}
                  invalid={sealError === cutoffError}
                  errorId="seal-error"
                  onChange={(cutoff) => {
                    setDraft({ ...draft, cutoff })
                    if (sealError === cutoffError) setSealError('')
                  }}
                />
              </fieldset>
              {isChainMode && (
                <div className="form-actions">
                  {quickDeadlines.map(({ label, choose }) => (
                    <button
                      key={label}
                      type="button"
                      className="button button-outline button-compact"
                      disabled={sealing || parsing}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          cutoff: toMarketInput(choose(), true),
                        })
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {sealError && (
                <p className="field-error" id="seal-error" role="alert">
                  {sealError}
                </p>
              )}
              {!address && (
                <div className="connect-inline">
                  <p>
                    {isChainMode
                      ? 'Connect your wallet to seal this call.'
                      : 'Connect your demo wallet to seal this call.'}
                  </p>
                  <WalletButton variant="outline" />
                </div>
              )}
              <div className="form-actions">
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={
                    !address ||
                    sealing ||
                    parsing ||
                    wrongNetwork ||
                    (isChainMode && !registration.data && !justRegistered)
                  }
                >
                  {sealing ? (
                    <LoaderCircle
                      className="animate-spin"
                      size={17}
                      aria-hidden="true"
                    />
                  ) : (
                    <LockKeyhole size={17} aria-hidden="true" />
                  )}
                  {sealing ? 'Sealing…' : 'Seal prediction'}
                </button>
                {sealing && isChainMode && (
                  <span className="text-muted text-sm" role="status">
                    Transaction pending
                  </span>
                )}
              </div>
            </form>
          )}
        </div>
      )}
    </main>
  )
}
