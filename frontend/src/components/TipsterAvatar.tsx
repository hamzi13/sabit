import { Bot } from 'lucide-react'
import type { Tipster } from '../types'

export function TipsterAvatar({ tipster, size = 'normal' }: {
  tipster: Pick<Tipster, 'name' | 'isAI' | 'address'>
  size?: 'normal' | 'large'
}) {
  const initials = tipster.name.split(' ').filter((word) => /^[A-Z]/i.test(word)).slice(0, 2).map((word) => word[0]).join('')
  const tone = tipster.isAI ? 'ai' : Number.parseInt(tipster.address.slice(2, 4), 16) % 5
  return (
    <span className={`avatar avatar-${tone} avatar-${size}`} aria-hidden="true">
      {tipster.isAI ? <Bot size={size === 'large' ? 29 : 19} /> : initials}
    </span>
  )
}
