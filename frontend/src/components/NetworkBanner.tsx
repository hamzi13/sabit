import { AlertTriangle } from 'lucide-react'
import { useWallet } from '../context/WalletContext'

export function NetworkBanner() {
  const { wrongNetwork, switchNetwork, switching, switchError } = useWallet()
  if (!wrongNetwork) return null

  return (
    <div className="container-wide network-banner">
      <div className="notice notice-amber liquid-glass glass-wash" data-glass>
        <AlertTriangle size={20} aria-hidden="true" />
        <div>
          <p>Switch your wallet to Avalanche Fuji to send transactions.</p>
          {switchError && <p className="field-error" role="alert">{switchError}</p>}
        </div>
        <button type="button" className="button button-outline button-compact" disabled={switching} onClick={switchNetwork}>
          {switching ? 'Switching…' : 'Switch to Fuji'}
        </button>
      </div>
    </div>
  )
}
