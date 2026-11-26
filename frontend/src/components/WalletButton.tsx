import { LoaderCircle, Wallet } from 'lucide-react'
import { useWallet } from '../context/WalletContext'

export function WalletButton({ variant = 'primary' }: { variant?: 'primary' | 'outline' }) {
  const { connect, connecting } = useWallet()

  return (
    <button type="button" className={`button button-${variant}`} onClick={connect} disabled={connecting}>
      {connecting ? <LoaderCircle className="animate-spin" size={17} aria-hidden="true" /> : <Wallet size={17} aria-hidden="true" />}
      {connecting ? 'Connecting…' : 'Connect Wallet'}
    </button>
  )
}
