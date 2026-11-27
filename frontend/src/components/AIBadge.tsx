import { BadgeCheck } from 'lucide-react'
import { OFFICIAL_AI_ADDRESSES } from '../config'
import { Tooltip } from './ui'

const officialExplanation = 'Official = the address published by the Sabit team.'

export function AIBadge({ address, isAI }: { address: string; isAI?: boolean }) {
  if (OFFICIAL_AI_ADDRESSES.has(address.toLowerCase())) {
    return (
      <Tooltip label={officialExplanation}>
        <span className="ai-badge ai-badge-official">
          <BadgeCheck size={14} aria-hidden="true" /> Official Sabit AI
          <span className="sr-only">. {officialExplanation}</span>
        </span>
      </Tooltip>
    )
  }
  return isAI ? <span className="ai-badge">AI (self-declared)</span> : null
}
