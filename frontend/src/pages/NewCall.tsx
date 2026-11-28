import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  LoaderCircle,
  LockKeyhole,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useChainGuard } from '../components/ChainGuard'
import { easeOut, glide, panelMotion } from '../components/motion'
import { SealConfirmation } from '../components/SealConfirmation'
import { SealReceiptPanel } from '../components/SealReceiptPanel'
import { ProofDetails } from '../components/ProofDetails'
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
import { isChainMode } from '../lib/chain'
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
  const reduce = useReducedMotion()
  const { address } = useWallet()
  const blockedReason = useChainGuard()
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
      setSealError('Choose a future market cutoff in Pakistan Standard Time.')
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
            <span className="wizard-bar" aria-hidden="true">
              <motion.span
                initial={false}
                animate={{ scaleX: index <= currentStep ? 1 : 0 }}
                transition={{ duration: 0.6, ease: easeOut }}
              />
            </span>
            <span className="wizard-label">
              <span>
                {index < currentStep ? (
                  <Check size={13} strokeWidth={2.8} aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              {step}
            </span>
          </li>
        ))}
      </ol>

      <AnimatePresence mode="wait" initial={false}>
      {receipt ? (
        <motion.div key={`receipt-${receipt.callId}`} {...panelMotion}>
          <SealReceiptPanel receipt={receipt} onReady={setBackupReady} onReset={reset} />
        </motion.div>
      ) : confirmation ? (
        <motion.div key="confirmation" {...panelMotion}>
          <SealConfirmation {...confirmation} sealing={sealing} error={sealError} blockedReason={blockedReason}
            onBack={() => { setConfirmation(null); setSealError('') }} onSeal={handleSeal} />
        </motion.div>
      ) : needsRegistration ? (
        <motion.form
          key={`register-${address}`}
          {...panelMotion}
          className="surface glass-light form-panel draft-form"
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
        <motion.div key="draft" className="form-flow" {...panelMotion}>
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
          <section className="surface glass-light form-panel" aria-label="Draft your tip">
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

          {showDraft && draft && options && (
            <motion.form
              className="surface glass-light form-panel draft-review"
              onSubmit={reviewSeal}
              aria-labelledby="draft-title"
              initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
              transition={{ duration: 0.45, ease: easeOut }}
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
                    {(['UP', 'DOWN'] as const).map((direction) => (
                      <button
                        key={direction}
                        type="button"
                        data-direction={direction}
                        aria-pressed={draft.direction === direction}
                        onClick={() => setDraft({ ...draft, direction })}
                      >
                        {draft.direction === direction && (
                          <motion.span
                            className="direction-highlight"
                            data-direction={direction}
                            layoutId={reduce ? undefined : 'direction-selection'}
                            transition={glide}
                            aria-hidden="true"
                          />
                        )}
                        {direction === 'UP'
                          ? <><ArrowUpRight size={19} aria-hidden="true" /> Up</>
                          : <><ArrowDownRight size={19} aria-hidden="true" /> Down</>}
                      </button>
                    ))}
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
                    aria-invalid={missingTarget}
                    aria-describedby={missingTarget ? 'tip-missing-target' : undefined}
                  />
                  {missingTarget && (
                    <span id="tip-missing-target" className="field-error">No target in the tip. Add one.</span>
                  )}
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
        </motion.div>
      )}
      </AnimatePresence>
    </main>
  )
}
