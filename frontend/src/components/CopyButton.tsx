import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Tooltip } from './ui'

interface CopyButtonProps {
  value: string
  label: string
  withText?: boolean
}

export function CopyButton({ value, label, withText = false }: CopyButtonProps) {
  const [feedback, setFeedback] = useState<'ready' | 'copied' | 'failed'>('ready')

  useEffect(() => {
    if (feedback === 'ready') return
    const timeout = window.setTimeout(() => setFeedback('ready'), 1800)
    return () => window.clearTimeout(timeout)
  }, [feedback])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setFeedback('copied')
    } catch {
      setFeedback('failed')
    }
  }

  const Icon = feedback === 'copied' ? Check : Copy
  const title = feedback === 'copied' ? 'Copied' : feedback === 'failed' ? 'Could not copy' : label

  const action = (
    <button
      type="button"
      className={withText ? 'button button-outline button-compact' : 'icon-button'}
      data-feedback={feedback}
      onClick={copy}
      aria-label={label}
    >
      <Icon size={15} aria-hidden="true" />
      {withText && title}
      <span className="sr-only" role="status">{feedback !== 'ready' && title}</span>
    </button>
  )
  return withText ? action : <Tooltip label={title}>{action}</Tooltip>
}
