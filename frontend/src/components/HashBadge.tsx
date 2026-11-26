import { ExternalLink } from 'lucide-react'
import { EXPLORER_TX_URL } from '../config'
import { isChainMode, isLocalChain } from '../lib/chain'
import { shortHash } from '../lib/format'
import { CopyButton } from './CopyButton'

interface HashBadgeProps {
  hash: string
  txHash?: string
  label?: string
}

export function HashBadge({ hash, txHash, label = 'Commit hash' }: HashBadgeProps) {
  return (
    <span className="hash-badge">
      <code title={hash} aria-label={`${label} ${hash}`}>{shortHash(hash)}</code>
      <CopyButton value={hash} label={`Copy ${label.toLowerCase()}`} />
      {txHash && (!isChainMode || !isLocalChain) && (
        <a
          className="icon-button"
          href={`${EXPLORER_TX_URL}/tx/${encodeURIComponent(txHash)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="View transaction on Avalanche explorer"
          title="View transaction on Avalanche explorer"
        >
          <ExternalLink size={15} aria-hidden="true" />
        </a>
      )}
    </span>
  )
}
