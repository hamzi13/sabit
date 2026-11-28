import { FlaskConical, LayoutList, Plus, Wallet } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { Tooltip } from './ui'
import { useWallet } from '../context/WalletContext'
import { shortAddress } from '../lib/format'
import { Brand } from './Brand'
import { WalletButton } from './WalletButton'
import { Appearance } from './Appearance'
import { SelectionPill } from './SelectionPill'

const navItems = [
  { to: '/', label: 'Leaderboard', icon: LayoutList },
  { to: '/new', label: 'New Call', icon: Plus },
  { to: '/my-calls', label: 'My Calls', icon: Wallet },
  { to: '/simulate', label: 'Simulation', icon: FlaskConical },
]

export function Navbar() {
  const { pathname } = useLocation()
  const { address, disconnect, networkName } = useWallet()

  return (
    <header className="site-header">
      <div className="nav-layout liquid-glass">
        <Brand />
        <nav aria-label="Main navigation" className="main-nav">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className="nav-link glass-rimmed"
              data-glass
            >
              <span className="nav-label">
                <Icon size={16} aria-hidden="true" />
                {label}
              </span>
            </NavLink>
          ))}
          <SelectionPill
            value={pathname}
            activeSelector=".nav-link[aria-current='page']"
          />
        </nav>
        <div className="nav-wallet">
          {address ? (
            <>
              <span className="network-badge">
                <span aria-hidden="true" />
                {networkName}
              </span>
              <Tooltip label="Disconnect wallet">
                <button
                  type="button"
                  className="button button-outline connected-wallet"
                  onClick={disconnect}
                  aria-label={`Disconnect wallet ${shortAddress(address)}`}
                >
                  <Wallet size={16} aria-hidden="true" />
                  <span>Signed in</span>
                </button>
              </Tooltip>
            </>
          ) : (
            <WalletButton />
          )}
        </div>
      </div>
      <Appearance />
    </header>
  )
}
