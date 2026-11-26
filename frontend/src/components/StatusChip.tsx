import { Check, LockKeyhole, TimerOff, X } from 'lucide-react'
import type { Call } from '../types'

const names = {
  SEALED: { label: 'Sealed', icon: LockKeyhole },
  CORRECT: { label: 'Correct', icon: Check },
  WRONG: { label: 'Wrong', icon: X },
  EXPIRED: { label: 'Expired', icon: TimerOff },
}

export function StatusChip({ status }: { status: Call['status'] }) {
  const { label, icon: Icon } = names[status]

  return (
    <span className={`status-chip status-${status.toLowerCase()}`}>
      <Icon size={14} strokeWidth={2.4} aria-hidden="true" />
      {label}
    </span>
  )
}
