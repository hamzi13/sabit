import { FlaskConical, LayoutList, Plus, Wallet } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useWallet } from '../context/WalletContext'
import { prefetchRoute } from '../lib/routes'
import { AccountMenu } from './AccountMenu'
import { Appearance } from './Appearance'
import { Brand } from './Brand'
import { SelectionPill } from './SelectionPill'
import { WalletButton } from './WalletButton'

const navItems = [
  { to: '/', label: 'Leaderboard', icon: LayoutList },
  { to: '/new', label: 'New Call', icon: Plus },
  { to: '/my-calls', label: 'My Calls', icon: Wallet },
  { to: '/simulate', label: 'Simulation', icon: FlaskConical },
]

export function Navbar() {
  const { pathname } = useLocation()
  const { address, networkName } = useWallet()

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
              onPointerEnter={() => prefetchRoute(to)}
              onFocus={() => prefetchRoute(to)}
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
              <AccountMenu key={address} address={address} />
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
