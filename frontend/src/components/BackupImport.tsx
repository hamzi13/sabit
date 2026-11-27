import { Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { importBackup } from '../lib/api'
import { decryptBackup, isEncryptedBackup } from '../lib/backupCrypto'
import { errorMessage } from '../lib/format'
import { Button, Sheet } from './ui'

export function BackupImport({ address, className }: { address: string; className?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [encrypted, setEncrypted] = useState('')
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState('')
  const [error, setError] = useState('')

  async function save(text: string) {
    const stored = await importBackup(address, text)
    setResult(stored ? 'Backup imported.' : 'Backup imported for this tab. Keep the file to use again later.')
    setEncrypted('')
    button.current?.focus()
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || importing) return
    setError('')
    setResult('')
    setImporting(true)
    try {
      const text = await file.text()
      if (isEncryptedBackup(text)) setEncrypted(text)
      else await save(text)
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setImporting(false)
    }
  }

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (importing) return
    const password = String(new FormData(event.currentTarget).get('password') ?? '')
    event.currentTarget.reset()
    setImporting(true)
    setError('')
    try {
      await save(await decryptBackup(encrypted, password))
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setImporting(false)
    }
  }

  return (
    <div>
      <Button ref={button} type="button" variant="outline" className={className} disabled={importing}
        onClick={() => input.current?.click()}>
        <Upload size={17} aria-hidden="true" /> {importing ? 'Importing…' : 'Import backup'}
      </Button>
      <input ref={input} type="file" hidden accept=".json,application/json" aria-label="Choose backup file" onChange={chooseFile} />
      {!encrypted && error && <p className="field-error" role="alert">{error}</p>}
      {result && <p className="text-success text-sm" role="status">{result}</p>}
      <Sheet modal open={!!encrypted} onOpenChange={(open) => {
        if (!open && !importing) { setEncrypted(''); setError(''); button.current?.focus() }
      }} title="Unlock backup" description="Enter the password you used to protect this backup.">
        <form className="draft-form" onSubmit={unlock}>
          <label>
            <span className="field-label">Password</span>
            <input className="field" name="password" type="password" autoComplete="off" required disabled={importing} />
          </label>
          {error && <p className="field-error" role="alert">{error}</p>}
          <Button type="submit" disabled={importing}>
            {importing ? 'Importing…' : 'Unlock and import'}
          </Button>
        </form>
      </Sheet>
    </div>
  )
}
