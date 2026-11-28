import { AlertTriangle, CircleCheck, Download } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { encryptBackup, MIN_BACKUP_PASSWORD_LENGTH } from '../lib/backupCrypto'
import { isChainMode } from '../lib/chainEnv'
import { errorMessage } from '../lib/format'
import { formatMarketDate } from '../lib/time'
import type { SealReceipt } from '../types'
import { CallProofLink } from './CallProofLink'
import { CopyButton } from './CopyButton'
import { ProofDetails } from './ProofDetails'
import { RevealReminder } from './RevealReminder'
import { Button } from './ui'

function downloadBackup(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

export function SealReceiptPanel({ receipt, onReady, onReset }: {
  receipt: SealReceipt
  onReady: (ready: boolean) => void
  onReset: () => void
}) {
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  const reduce = Boolean(useReducedMotion())
  const [protect, setProtect] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState('')
  const ready = downloaded || acknowledged
  const backupText = JSON.stringify(receipt.backup, null, 2)

  useEffect(() => { heading.current?.focus() }, [])

  async function handleDownload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (downloading) return
    setError('')
    const form = event.currentTarget
    const fields = new FormData(form)
    const password = String(fields.get('password') ?? '')
    if (protect && password !== fields.get('confirm')) {
      setError('Passwords do not match.')
      return
    }

    setDownloading(true)
    try {
      const text = protect ? await encryptBackup(backupText, password) : backupText
      downloadBackup(`sabit-call-${receipt.callId}${protect ? '.encrypted' : ''}.json`, text)
      form.reset()
      setDownloaded(true)
      onReady(true)
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <section className="surface form-panel receipt liquid-glass glass-wash" data-glass aria-labelledby="receipt-title">
      <div className="receipt-heading">
        <span className="large-icon tone-green"><CircleCheck size={26} aria-hidden="true" /></span>
        <div>
          <h2 ref={heading} tabIndex={-1} id="receipt-title">Call sealed</h2>
          {isChainMode && <p role="status">Transaction confirmed</p>}
          <p>Reveal opens at {formatMarketDate(receipt.deadline, isChainMode)}.</p>
        </div>
      </div>
      <div className="notice notice-amber liquid-glass glass-wash" data-glass>
        <AlertTriangle size={20} aria-hidden="true" />
        <div>
          <p>{receipt.savedOnDevice
            ? 'Your secret is saved in this browser. Keep a backup so you can reveal from another device.'
            : 'This browser could not save your secret. Download the backup so you can reveal later.'}
          </p>
          <p className="notice-detail">Reveal by <time dateTime={receipt.revealBy}>{formatMarketDate(receipt.revealBy, isChainMode)}</time>.</p>
        </div>
      </div>
      <form className="draft-form" onSubmit={handleDownload}>
        <label className="checkbox-label">
          <input type="checkbox" checked={protect} disabled={downloading} onChange={(event) => { setProtect(event.target.checked); setError('') }} />
          Protect with a password
        </label>
        <AnimatePresence initial={false}>
          {protect && (
            <motion.div
              key="backup-password-fields"
              className="input-grid"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            >
              <label>
                <span className="field-label">Password (at least 8 characters)</span>
                <input name="password" className="field" type="password" autoComplete="new-password" minLength={MIN_BACKUP_PASSWORD_LENGTH} required />
              </label>
              <label>
                <span className="field-label">Confirm password</span>
                <input name="confirm" className="field" type="password" autoComplete="new-password" required />
              </label>
            </motion.div>
          )}
        </AnimatePresence>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="form-actions">
          <Button type="submit" disabled={downloading}><Download size={16} aria-hidden="true" />{downloading ? 'Protecting backup…' : 'Download backup'}</Button>
          {!protect && <CopyButton value={backupText} label="Copy backup" withText />}
          {downloaded && <span className="text-success text-sm" role="status">Backup download started.</span>}
        </div>
      </form>
      <label className="checkbox-label items-start">
        <input type="checkbox" checked={acknowledged} disabled={!receipt.savedOnDevice} onChange={(event) => {
          setAcknowledged(event.target.checked)
          onReady(downloaded || event.target.checked)
        }} />
        <span>I'll reveal from this browser. If I clear its data without a backup, I can't reveal and the call counts as a loss.</span>
      </label>
      <ProofDetails hash={receipt.commitHash} txHash={receipt.txHash} />
      <div className="form-actions">
        <RevealReminder stock={'stock' in receipt.backup ? receipt.backup.stock : receipt.backup.call.stock}
          commitHash={receipt.commitHash} deadline={receipt.deadline} revealBy={receipt.revealBy} />
        <Button variant="outline" type="button" disabled={!ready} onClick={() => navigate('/my-calls')}>Done</Button>
        <CallProofLink id={receipt.callId} button newTab={!ready} />
        <Button variant="outline" type="button" onClick={onReset} disabled={!ready}>Make another call</Button>
      </div>
    </section>
  )
}
