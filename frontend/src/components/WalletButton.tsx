import { LoaderCircle, Wallet } from 'lucide-react'
import { useWallet } from '../context/WalletContext'
import { isChainMode } from '../lib/chain'
import { Button, Sheet } from './ui'

export function WalletButton({
  variant = 'primary',
}: {
  variant?: 'primary' | 'outline'
}) {
  const { connect, connecting, choices, connectionError } = useWallet()
  const hasChoices = Boolean(choices && choices.length > 1)
  const label = connecting
    ? 'Signing in…'
    : isChainMode
      ? 'Sign in'
      : 'Try demo'
  const action = (
    <Button
      variant={variant}
      disabled={connecting}
      onClick={hasChoices ? undefined : () => void connect()}
    >
      {connecting ? (
        <LoaderCircle className="animate-spin" size={17} aria-hidden="true" />
      ) : (
        <Wallet size={17} aria-hidden="true" />
      )}
      {label}
    </Button>
  )
  return (
    <div className="wallet-picker">
      {hasChoices ? (
        <Sheet
          trigger={action}
          title="Choose an account"
          description="Use an available wallet account to sign in. Your wallet will ask you to approve any transaction separately."
          modal
        >
          <div className="draft-form">
            {choices?.map(({ id, name }) => (
              <Button
                key={id}
                variant="outline"
                disabled={connecting}
                onClick={() => void connect(id)}
              >
                {name}
              </Button>
            ))}
            {connectionError && (
              <p className="field-error" role="alert">
                {connectionError}
              </p>
            )}
          </div>
        </Sheet>
      ) : (
        action
      )}
      {!hasChoices && connectionError && (
        <p className="surface field-error wallet-choices" role="alert">
          {connectionError}
        </p>
      )}
    </div>
  )
}
