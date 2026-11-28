import { Check, LockKeyhole, TimerOff, UnlockKeyhole, X } from 'lucide-react'
import { motion } from 'framer-motion'
import type { Call } from '../types'
import { glide } from './motion'

const names = {
  SEALED: { label: 'Sealed', icon: LockKeyhole },
  CORRECT: { label: 'Correct', icon: Check },
  WRONG: { label: 'Wrong', icon: X },
  EXPIRED: { label: 'Expired', icon: TimerOff },
  REVEALED_PENDING_SCORE: { label: 'Revealed · awaiting scoring', icon: UnlockKeyhole },
}

export function StatusChip({ status }: { status: Call['status'] }) {
  const { label, icon: Icon } = names[status]

  return (
    <motion.span
      key={status}
      className={`status-chip status-${status.toLowerCase()}`}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={glide}
    >
      <Icon size={14} strokeWidth={2.4} aria-hidden="true" />
      {label}
    </motion.span>
  )
}
