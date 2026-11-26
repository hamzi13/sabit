import { LoaderCircle, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useWallet } from '../context/WalletContext'

export function WalletButton({ variant = 'primary' }: { variant?: 'primary' | 'outline' }) {
  const { connect, connecting, choices, connectionError } = useWallet()
  const [expanded, setExpanded] = useState(false)
  const hasChoices = Boolean(choices && choices.length > 1)

  return (
    <div className="wallet-picker">
      <button
        type="button"
        className={`button button-${variant}`}
        onClick={() => hasChoices ? setExpanded(!expanded) : void connect()}
        disabled={connecting}
        aria-expanded={hasChoices ? expanded : undefined}
      >
        {connecting ? <LoaderCircle className="animate-spin" size={17} aria-hidden="true" /> : <Wallet size={17} aria-hidden="true" />}
        {connecting ? 'Connecting…' : 'Connect Wallet'}
      </button>
      {hasChoices && expanded && (
        <div className="surface wallet-choices">
          {choices?.map(({ id, name }) => (
            <button key={id} type="button" className="button button-outline button-compact" disabled={connecting} onClick={() => void connect(id)}>
              {name}
            </button>
          ))}
          {connectionError && <p className="field-error" role="alert">{connectionError}</p>}
        </div>
      )}
      {!hasChoices && connectionError && <p className="surface field-error wallet-choices" role="alert">{connectionError}</p>}
    </div>
  )
}
