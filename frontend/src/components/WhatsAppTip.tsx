import { LoaderCircle, Sparkles } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { MAX_TIP_LENGTH, parseTip, type TipParseResponse } from '../lib/api'
import { errorMessage } from '../lib/format'

const examples = [
  { language: 'English', text: 'HBL down 3% tomorrow' },
  { language: 'Roman Urdu', text: 'OGDC kal 5% upar jayega' },
  { language: 'Urdu', text: 'او جی ڈی سی کل ۵ فیصد اوپر جائے گا' },
]

const fields = { stock: 'stock', direction: 'direction', targetPct: 'target percentage', deadline: 'deadline' }
export type AppliedTip = Extract<TipParseResponse, { source: string }>

export function WhatsAppTip({ disabled, parsing, onParsing, onParsed, onManual }: {
  disabled: boolean
  parsing: boolean
  onParsing: (value: boolean) => void
  onParsed: (tip: AppliedTip, original: string) => void
  onManual: () => void
}) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  async function handleParse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const tip = text.trim()
    if (!tip || parsing || disabled) return
    onParsing(true)
    setError('')
    try {
      const result = await parseTip(tip)
      if ('error' in result) {
        const missing = result.missing.map((field) => fields[field]).join(', ')
        setError(missing ? `${result.error} Check the ${missing}, or fill in the form manually.` : result.error)
      } else {
        onParsed(result, tip)
      }
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      onParsing(false)
    }
  }

  return (
    <form onSubmit={handleParse} className="draft-form">
      <label htmlFor="tip" className="field-label">Paste a WhatsApp tip</label>
      <textarea id="tip" className="field tip-input" dir="auto" rows={4}
        value={text} maxLength={MAX_TIP_LENGTH} onChange={(event) => setText(event.target.value)}
        placeholder={examples[1].text} disabled={parsing || disabled} />
      <div className="ticker-picker" role="group" aria-label="Example tips">
        {examples.map(({ language, text: example }) => (
          <button key={language} type="button" className="ticker-choice" dir="auto"
            aria-label={`${language} example: ${example}`}
            disabled={parsing || disabled} onClick={() => { setText(example); setError('') }}>
            {example}
          </button>
        ))}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="submit" className="button button-primary" disabled={!text.trim() || parsing || disabled}>
          {parsing ? <LoaderCircle className="animate-spin" size={17} aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
          {parsing ? 'Parsing…' : 'Review prediction'}
        </button>
        <button type="button" className="text-button" onClick={onManual} disabled={parsing || disabled}>Fill manually</button>
      </div>
    </form>
  )
}

export function TipParserFeedback({ tip }: { tip: AppliedTip }) {
  const notes = tip.notes.filter((note) => note !== 'no target given')
  return (
    <div className="text-sm" role="status">
      <div className="form-actions">
        <span className="badge">{tip.source === 'gemini' ? 'Gemini' : 'Rules'}</span>
        {tip.offline && <span className="text-muted">Parsed offline</span>}
      </div>
      {notes.length > 0 && <ul className="text-muted list-disc pl-5 pt-2">{notes.map((note) => <li key={note}>{note}</li>)}</ul>}
    </div>
  )
}
