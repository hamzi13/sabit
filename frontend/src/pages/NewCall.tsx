import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  LoaderCircle,
  LockKeyhole,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useChainGuard } from '../components/ChainGuard'
import { SealConfirmation } from '../components/SealConfirmation'
import { SealReceiptPanel } from '../components/SealReceiptPanel'
import { GlassSelect } from '../components/GlassSelect'
import { MarketCutoffPicker } from '../components/MarketCutoffPicker'
import { ProofDetails } from '../components/ProofDetails'
import { ScoringExplainer } from '../components/ScoringExplainer'
import { WalletButton } from '../components/WalletButton'
import { TipParserFeedback, WhatsAppTip, type AppliedTip } from '../components/WhatsAppTip'
import { useWallet } from '../context/WalletContext'
import {
  getCallFormOptions,
  getRegistration,
  getRevealDeadline,
  isNameAvailable,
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
import { isChainMode } from '../lib/chainEnv'
import { errorMessage } from '../lib/format'
import {
  fromMarketInput,
  HOUR_MS,
  mockMarketDeadline,
  toMarketInput,
} from '../lib/time'
import { useRequest } from '../lib/useRequest'
import { useSealExitGuard } from '../lib/useSealExitGuard'
import type { Prediction, SealInput, SealReceipt } from '../types'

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
  { label: 'Tomorrow 3:30 PM PKT', choose: () => mockMarketDeadline() },
]

export function NewCall() {
  const { address } = useWallet()
  const blockedReason = useChainGuard()
  const reduce = Boolean(useReducedMotion())
  const loadRegistration = useCallback(
    () => getRegistration(address ?? ''),
    [address],
  )
  const registration = useRequest(
    isChainMode && address ? loadRegistration : null,
  )
  const { data: options, error: optionsError } = useRequest(getCallFormOptions)
  const [mode, setMode] = useState<'paste' | 'manual'>('paste')
  const [appliedTip, setAppliedTip] = useState<AppliedTip>()
  const [originalText, setOriginalText] = useState<string>()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [receipt, setReceipt] = useState<SealReceipt | null>(null)
  const [parsing, setParsing] = useState(false)
  const [confirmation, setConfirmation] = useState<{ input: SealInput; revealBy: string } | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [backupReady, setBackupReady] = useState(false)
  const [sealing, setSealing] = useState(false)
  const [sealError, setSealError] = useState('')
  const [name, setName] = useState('')
  const [checkedName, setCheckedName] = useState<{ name: string; available: boolean } | null>(null)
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
  useSealExitGuard(sealing || (receipt !== null && !backupReady))
  const validName = isValidTipsterName(name)
  const nameTaken = checkedName?.name === name && !checkedName.available
  const nameError = name && !validName
    ? callRuleMessages.BadName
    : nameTaken ? callRuleMessages.NameTaken : registrationError
  const stock = normalizeStock(draft?.stock ?? '')
  const stockError = stock && !isValidStock(stock) ? callRuleMessages.BadStock
    : stock && options && !options.tickers.includes(stock) ? 'Choose a listed PSX ticker.' : ''
  const missingTarget = appliedTip?.targetPct === null && !draft?.target
  const targetMessage = targetError || (missingTarget ? 'No target in the tip. Add one.' : '')
  const cutoff = fromMarketInput(draft?.cutoff ?? '')
  const deadlineError = cutoff - Date.now() > MAX_DEADLINE_AHEAD_MS ? callRuleMessages.BadDeadline : ''

  useEffect(() => {
    if (!needsRegistration || !validName || blockedReason) return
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
  }, [name, needsRegistration, validName, blockedReason])

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!address || registering || blockedReason || !validName || nameTaken) return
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

  function applyTip(tip: AppliedTip, original: string) {
    const stock = tip.stock === 'ENGRO' ? 'ENGROH' : tip.stock
    setDraft({
      stock, direction: tip.direction,
      target: tip.targetPct === null ? '' : String(tip.targetPct),
      cutoff: toMarketInput(tip.deadline),
    })
    setAppliedTip({ ...tip, stock })
    setOriginalText(original)
    setSealError('')
    setTargetError('')
    setTickerInvalid(false)
  }

  function toggleManual() {
    if (!options) return
    if (mode === 'manual') {
      setMode('paste')
    } else {
      setMode('manual')
      if (!draft)
        setDraft({
          stock: '',
          direction: 'UP',
          target: '',
          cutoff: toMarketInput(options.deadline),
        })
    }
  }

  async function reviewSeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!address || !draft || previewing || parsing || blockedReason || (isChainMode && !registration.data && !justRegistered)) return
    if (!stock || stockError || deadlineError) return
    if (!Number.isFinite(cutoff) || cutoff <= Date.now()) {
      setSealError(cutoffError)
      return
    }
    if (isChainMode && cutoff - Date.now() < 60_000) {
      setSealError('Choose a deadline at least 60 seconds away.')
      return
    }
    const input: SealInput = {
      tipsterAddress: address, stock, direction: draft.direction, targetPct: Number(draft.target),
      deadline: new Date(cutoff).toISOString(), originalText,
    }
    if (!Number.isFinite(input.targetPct) || input.targetPct <= 0) {
      setSealError('Enter a positive target percentage.')
      return
    }
    setSealError('')
    setPreviewing(true)
    try {
      setConfirmation({ input, revealBy: await getRevealDeadline(input.deadline) })
    } catch (reason) {
      setSealError(errorMessage(reason))
    } finally {
      setPreviewing(false)
    }
  }

  async function handleSeal() {
    if (!confirmation || sealing || blockedReason) return
    if (confirmation.input.tipsterAddress !== address) {
      setSealError('Switch back to the wallet that drafted this call or go back to edit.')
      return
    }
    setSealing(true)
    setSealError('')
    try {
      setReceipt(await sealCall(confirmation.input))
      setConfirmation(null)
    } catch (error) {
      setSealError(errorMessage(error))
    } finally {
      setSealing(false)
    }
  }

  function reset() {
    setReceipt(null)
    setBackupReady(false)
    setDraft(null)
    setAppliedTip(undefined)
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

      <AnimatePresence mode="wait" initial={false}>
        {receipt ? (
          <motion.div
            key="step-receipt"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            <SealReceiptPanel key={receipt.callId} receipt={receipt} onReady={setBackupReady} onReset={reset} />
          </motion.div>
        ) : confirmation ? (
          <motion.div
            key="step-confirm"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            <SealConfirmation {...confirmation} sealing={sealing} error={sealError} blockedReason={blockedReason}
              onBack={() => { setConfirmation(null); setSealError('') }} onSeal={handleSeal} />
          </motion.div>
        ) : needsRegistration ? (
          <motion.form
            key={`step-register-${address ?? 'none'}`}
            className="surface form-panel draft-form liquid-glass glass-wash"
            data-glass
            onSubmit={handleRegister}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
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
              aria-invalid={Boolean(nameError) || undefined}
              aria-describedby={nameError ? 'tipster-name-error' : undefined}
              onInvalid={(event) => {
                event.preventDefault()
                setRegistrationError(event.currentTarget.validationMessage)
                event.currentTarget.focus()
              }}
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
              disabled={registering || !!blockedReason || !validName || nameTaken}
              title={blockedReason || undefined}
              aria-describedby={blockedReason ? 'chain-guard-message' : undefined}
            >
              {registering ? 'Registering…' : 'Register'}
            </button>
            {registering && (
              <span className="text-muted text-sm" role="status">
                Transaction pending
              </span>
            )}
          </div>
          </motion.form>
        ) : (
          <motion.div
            key="step-draft"
            className="form-flow"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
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
              <WhatsAppTip disabled={!options || previewing} parsing={parsing}
                onParsing={setParsing} onParsed={applyTip} onManual={toggleManual} />
            )}
            {mode === 'manual' && (
              <div className="manual-heading">
                <h2 className="subheading">Fill in your tip</h2>
                <button
                  type="button"
                  className="text-button"
                  onClick={toggleManual}
                  disabled={previewing}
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

          <AnimatePresence initial={false}>
            {showDraft && draft && options && (
              <motion.form
                key="draft-review-form"
                className="surface form-panel draft-review liquid-glass glass-wash"
                data-glass
                onSubmit={reviewSeal}
                aria-labelledby="draft-title"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              >
              <div>
                <h2 id="draft-title" className="subheading">
                  Review and seal
                </h2>
                <p className="form-hint">
                  Confirm the details before previewing your prediction.
                </p>
              </div>
              {appliedTip && <TipParserFeedback tip={appliedTip} />}
              <fieldset className="input-grid" disabled={previewing || parsing}>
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
                    value={stockError ? '' : stock}
                    options={options.tickers.map((ticker) => ({
                      value: ticker,
                      label: ticker,
                    }))}
                    onValueChange={(stock) => {
                      setDraft({ ...draft, stock })
                      setTickerInvalid(false)
                    }}
                    placeholder="Choose a ticker"
                    disabled={previewing || parsing}
                    required
                    invalid={Boolean(stockError) || tickerInvalid}
                    describedBy={
                      stockError
                        ? 'stock-error'
                        : tickerInvalid
                          ? 'ticker-error'
                          : undefined
                    }
                  />
                  {stockError ? (
                    <p id="stock-error" className="field-error field-error-inline" role="alert">
                      {stockError}
                    </p>
                  ) : tickerInvalid ? (
                    <p className="field-error field-error-inline" id="ticker-error" role="alert">
                      Choose a PSX ticker.
                    </p>
                  ) : null}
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
                    aria-invalid={Boolean(targetMessage) || undefined}
                    aria-describedby={targetMessage ? 'target-error' : undefined}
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
                  {targetMessage && (
                    <span
                      className="field-error field-error-inline"
                      id="target-error"
                      role={targetError ? 'alert' : undefined}
                    >
                      {targetMessage}
                    </span>
                  )}
                </div>
                <div className="cutoff-field">
                  <MarketCutoffPicker
                    value={draft.cutoff}
                    withSeconds={isChainMode}
                    disabled={previewing || parsing}
                    invalid={Boolean(deadlineError) || sealError === cutoffError}
                    errorId={deadlineError ? 'deadline-error' : 'seal-error'}
                    onChange={(cutoff) => {
                      setDraft({ ...draft, cutoff })
                      if (sealError === cutoffError) setSealError('')
                    }}
                  />
                  {deadlineError && (
                    <span id="deadline-error" className="field-error field-error-inline" role="alert">
                      {deadlineError}
                    </span>
                  )}
                </div>
              </fieldset>
              <ScoringExplainer />
              {isChainMode && (
                <div className="form-actions">
                  {quickDeadlines.map(({ label, choose }) => (
                    <button
                      key={label}
                      type="button"
                      className="button button-outline button-compact"
                      disabled={previewing || parsing}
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
                    previewing ||
                    parsing ||
                    !!blockedReason ||
                    Boolean(stockError) ||
                    Boolean(deadlineError) ||
                    (isChainMode && !registration.data && !justRegistered)
                  }
                  title={blockedReason || undefined}
                  aria-describedby={blockedReason ? 'chain-guard-message' : undefined}
                >
                  {previewing ? (
                    <LoaderCircle
                      className="animate-spin"
                      size={17}
                      aria-hidden="true"
                    />
                  ) : (
                    <LockKeyhole size={17} aria-hidden="true" />
                  )}
                  {previewing ? 'Preparing confirmation…' : 'Seal prediction'}
                </button>
              </div>
              </motion.form>
            )}
          </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
