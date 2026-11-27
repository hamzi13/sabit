import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleCheck,
  Download,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
} from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CallProofLink } from '../components/CallProofLink'
import { CopyButton } from '../components/CopyButton'
import { ProofDetails } from '../components/ProofDetails'
import { WalletButton } from '../components/WalletButton'
import { useWallet } from '../context/WalletContext'
import {
  getCallFormOptions,
  getRegistration,
  isNameAvailable,
  parseTip,
  registerTipster,
  sealCall,
} from '../lib/api'
import {
  callRuleMessages,
  isValidStock,
  isValidTipsterName,
  MAX_DEADLINE_AHEAD_MS,
  normalizeStock,
} from '../lib/callRules'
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
  const [name, setName] = useState('')
  const [checkedName, setCheckedName] = useState<{ name: string; available: boolean } | null>(null)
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
  const validName = isValidTipsterName(name)
  const nameTaken = checkedName?.name === name && !checkedName.available
  const nameError = name && !validName
    ? callRuleMessages.BadName
    : nameTaken ? callRuleMessages.NameTaken : registrationError
  const stock = normalizeStock(draft?.stock ?? '')
  const stockError = draft?.stock && !isValidStock(stock) ? callRuleMessages.BadStock : ''
  const cutoff = fromMarketInput(draft?.cutoff ?? '')
  const deadlineError = cutoff - Date.now() > MAX_DEADLINE_AHEAD_MS ? callRuleMessages.BadDeadline : ''

  useEffect(() => {
    if (!needsRegistration || !validName || wrongNetwork) return
    let active = true
    const timer = window.setTimeout(() => {
      isNameAvailable(name).then(
        (available) => { if (active) setCheckedName({ name, available }) },
        () => { if (active) setCheckedName(null) },
      )
    }, 300)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [name, needsRegistration, validName, wrongNetwork])

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!address || registering || wrongNetwork || !validName || nameTaken) return
    const form = new FormData(event.currentTarget)
    setRegistering(true)
    setRegistrationError('')
    try {
      if (checkedName?.name !== name && !(await isNameAvailable(name))) {
        setCheckedName({ name, available: false })
        return
      }
      const hash = await registerTipster(address, name, form.has('isAI'))
      setRegistrationTx({ address, hash })
      setName('')
      setCheckedName(null)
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
    if (!isValidStock(stock) || deadlineError) return
    if (!Number.isFinite(cutoff) || cutoff <= Date.now()) {
      setSealError('Choose a future market cutoff in Pakistan Standard Time.')
      return
    }
    setSealing(true)
    setSealError('')
    try {
      setReceipt(
        await sealCall({
          tipsterAddress: address,
          stock,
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
          className="surface form-panel receipt"
          aria-labelledby="receipt-title"
        >
          <div className="receipt-heading">
            <span className="large-icon tone-green">
              <CircleCheck size={26} aria-hidden="true" />
            </span>
            <div>
              <h2 id="receipt-title">Call sealed</h2>
              {isChainMode && <p role="status">Transaction confirmed</p>}
              <p>
                Reveal opens at{' '}
                {formatMarketDate(receipt.deadline, isChainMode)}.
              </p>
            </div>
          </div>
          <ProofDetails hash={receipt.commitHash} txHash={receipt.txHash} />
          <div className="notice notice-amber">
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
            <CallProofLink id={receipt.callId} button />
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
          className="surface form-panel draft-form"
          onSubmit={handleRegister}
        >
          <h2 className="subheading">Pick your tipster name</h2>
          <label>
            <span className="field-label">Tipster name</span>
            <input
              className="field"
              name="name"
              autoComplete="nickname"
              value={name}
              required
              disabled={registering}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? 'tipster-name-error' : undefined}
              onChange={(event) => {
                setName(event.target.value)
                setCheckedName(null)
                setRegistrationError('')
              }}
            />
          </label>
          <label className="checkbox-label">
            <input type="checkbox" name="isAI" disabled={registering} /> I’m an
            AI tipster
          </label>
          {nameError && (
            <p id="tipster-name-error" className="field-error" role="alert">
              {nameError}
            </p>
          )}
          <div className="form-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={registering || wrongNetwork || !validName || nameTaken}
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
            <div className="surface panel-message" role="status">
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
          <section className="surface form-panel" aria-label="Draft your tip">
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
                  disabled={parsing || sealing}
                />
                {parseError && (
                  <p className="field-error" role="alert">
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
              className="surface form-panel draft-review"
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
                <label>
                  <span className="field-label">PSX ticker</span>
                  <span className="select-wrap">
                    <select
                      className="field"
                      value={stock}
                      onChange={(event) =>
                        setDraft({ ...draft, stock: event.target.value })
                      }
                      required
                      aria-invalid={Boolean(stockError)}
                      aria-describedby={stockError ? 'stock-error' : undefined}
                    >
                      <option value="" disabled>
                        Choose a ticker
                      </option>
                      {options.tickers.map((ticker) => (
                        <option value={ticker} key={ticker}>
                          {ticker}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={16} aria-hidden="true" />
                  </span>
                  {stockError && <span id="stock-error" className="field-error" role="alert">{stockError}</span>}
                </label>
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
                <label>
                  <span className="field-label">Target (%)</span>
                  <input
                    className="field"
                    type="number"
                    step="any"
                    min="0"
                    placeholder="5"
                    value={draft.target}
                    onChange={(event) =>
                      setDraft({ ...draft, target: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  <span className="field-label">
                    Market cutoff <span>(PKT)</span>
                  </span>
                  <input
                    className="field date-field"
                    type="datetime-local"
                    step={isChainMode ? 1 : undefined}
                    max={toMarketInput(new Date(Date.now() + MAX_DEADLINE_AHEAD_MS).toISOString(), isChainMode)}
                    value={draft.cutoff}
                    onChange={(event) =>
                      setDraft({ ...draft, cutoff: event.target.value })
                    }
                    required
                    aria-invalid={Boolean(deadlineError)}
                    aria-describedby={deadlineError ? 'deadline-error' : undefined}
                  />
                  {deadlineError && <span id="deadline-error" className="field-error" role="alert">{deadlineError}</span>}
                </label>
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
                <p className="field-error" role="alert">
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
                    Boolean(stockError) ||
                    Boolean(deadlineError) ||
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
