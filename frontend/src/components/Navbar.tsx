import { FlaskConical, LayoutList, Plus, Wallet } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { NETWORK_NAME } from '../config'
import { useWallet } from '../context/WalletContext'
import { shortAddress } from '../lib/format'
import { Brand } from './Brand'
import { WalletButton } from './WalletButton'

const navItems = [
  { to: '/', label: 'Leaderboard', icon: LayoutList },
  { to: '/new', label: 'New Call', icon: Plus },
  { to: '/my-calls', label: 'My Calls', icon: Wallet },
  { to: '/simulate', label: 'Simulation', icon: FlaskConical },
]

export function Navbar() {
  const { address, disconnect } = useWallet()

  return (
    <header className="site-header">
      <div className="container-wide nav-layout">
        <Brand />
        <nav aria-label="Main navigation" className="main-nav">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className="nav-link">
              <Icon size={16} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="nav-wallet">
          {address ? (
            <>
              <span className="network-badge"><span aria-hidden="true" />{NETWORK_NAME}</span>
              <button
                type="button"
                className="button button-outline connected-wallet"
                onClick={disconnect}
                title="Disconnect demo wallet"
                aria-label={`Disconnect wallet ${shortAddress(address)}`}
              >
                <Wallet size={16} aria-hidden="true" />
                <code>{shortAddress(address)}</code>
              </button>
            </>
          ) : <WalletButton />}
        </div>
      </div>
    </header>
  )
}
