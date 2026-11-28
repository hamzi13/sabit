import { Check, Copy, X } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { easeOut } from './motion'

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

  const Icon = feedback === 'copied' ? Check : feedback === 'failed' ? X : Copy
  const title = feedback === 'copied' ? 'Copied' : feedback === 'failed' ? 'Could not copy' : label

  return (
    <button
      type="button"
      className={withText ? 'button button-outline button-compact' : 'icon-button'}
      onClick={copy}
      title={title}
      aria-label={label}
    >
      <span className={`icon-swap${feedback === 'copied' ? ' text-success' : feedback === 'failed' ? ' text-danger' : ''}`}>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={feedback}
            initial={{ opacity: 0, scale: 0.4, filter: 'blur(3px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.4, filter: 'blur(3px)' }}
            transition={{ duration: 0.22, ease: easeOut }}
            style={{ display: 'grid' }}
          >
            <Icon size={15} aria-hidden="true" />
          </motion.span>
        </AnimatePresence>
      </span>
      {withText && title}
      <span className="sr-only" role="status">{feedback !== 'ready' && title}</span>
    </button>
  )
}
