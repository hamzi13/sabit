import { Fingerprint } from 'lucide-react'
import { HashBadge } from './HashBadge'
import { isChainMode, isLocalChain } from '../lib/chainEnv'
import { Button, Sheet } from './ui'

export function ProofDetails({
  hash,
  txHash,
  label = 'Commitment hash',
}: {
  hash: string
  txHash?: string
  label?: string
}) {
  return (
    <Sheet
      trigger={
        <Button variant="outline" className="button-compact proof-trigger">
          <Fingerprint size={16} aria-hidden="true" /> Cryptographic details
        </Button>
      }
      title="Cryptographic proof"
      description={
        isChainMode
          ? 'Inspect the recorded commitment and available transaction details.'
          : 'Demo proof only. These values are simulated and are not recorded on a blockchain.'
      }
    >
      <dl className="proof-list">
        <div>
          <dt>Environment</dt>
          <dd>
            {!isChainMode
              ? 'Simulated demo'
              : isLocalChain
                ? 'Hardhat local network'
                : 'Avalanche Fuji test network'}
          </dd>
        </div>
        <div>
          <dt>{label}</dt>
          <dd>
            <HashBadge hash={hash} txHash={isChainMode && txHash === hash ? txHash : undefined} label={label} />
          </dd>
        </div>
        {txHash && txHash !== hash && (
          <div>
            <dt>Transaction</dt>
            <dd>
              <HashBadge
                hash={txHash}
                txHash={isChainMode ? txHash : undefined}
                label="Transaction hash"
              />
            </dd>
          </div>
        )}
      </dl>
      <p className="form-hint">
        The commitment records a sealed prediction. It does not establish
        whether the prediction was correct.
      </p>
    </Sheet>
  )
}
