import { FlaskConical, LayoutList, Plus, Wallet } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { spring } from './ui'
import { useWallet } from '../context/WalletContext'
import { shortAddress } from '../lib/format'
import { Brand } from './Brand'
import { GlassReflection, useGlassLight } from './GlassReflection'
import { WalletButton } from './WalletButton'

const navItems = [
  { to: '/', label: 'Leaderboard', icon: LayoutList },
  { to: '/new', label: 'New Call', icon: Plus },
  { to: '/my-calls', label: 'My Calls', icon: Wallet },
  { to: '/simulate', label: 'Simulation', icon: FlaskConical },
]

export function Navbar() {
  const reduce = useReducedMotion()
  const toolbarLight = useGlassLight()
  const selectionLight = useGlassLight()
  const { address, disconnect, networkName } = useWallet()

  return (
    <header className="site-header">
      <div
        className="container-wide nav-layout"
        {...toolbarLight.pointerHandlers}
      >
        <GlassReflection light={toolbarLight} horizontal={96} vertical={8} />
        <Brand />
        <nav aria-label="Main navigation" className="main-nav">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className="nav-link"
              {...selectionLight.pointerHandlers}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      className="nav-highlight"
                      layoutId={reduce ? undefined : 'navigation-selection'}
                      transition={spring}
                      aria-hidden="true"
                    >
                      <GlassReflection light={selectionLight} />
                    </motion.span>
                  )}
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="nav-wallet">
          {address ? (
            <>
              <span className="network-badge">
                <span aria-hidden="true" />
                {networkName}
              </span>
              <button
                type="button"
                className="button button-outline connected-wallet"
                onClick={disconnect}
                title="Disconnect wallet"
                aria-label={`Disconnect wallet ${shortAddress(address)}`}
              >
                <Wallet size={16} aria-hidden="true" />
                <span>Signed in</span>
              </button>
            </>
          ) : (
            <WalletButton />
          )}
        </div>
      </div>
    </header>
  )
}
