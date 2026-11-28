import { LoaderCircle, Wallet } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useWallet } from '../context/WalletContext'
import { isChainMode } from '../lib/chainEnv'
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
    <Popover.Root open={!hasChoices && Boolean(connectionError)}>
      <Popover.Anchor>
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
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          className="wallet-choices liquid-glass"
          aria-label="Wallet connection"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <p className="text-danger" role="alert">{connectionError}</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
