import { FlaskConical, LayoutList, Plus, Wallet } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { useRef } from 'react'
import { useWallet } from '../context/WalletContext'
import { isChainMode } from '../lib/chain'
import { AccountMenu } from './AccountMenu'
import { Brand } from './Brand'
import { GlassReflection, useGlassLight } from './GlassReflection'
import { glide } from './motion'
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
  const { address, networkName } = useWallet()
  const header = useRef<HTMLElement>(null)
  const { scrollY } = useScroll()

  // Strengthen the glass once content scrolls beneath it; no React state per frame.
  useMotionValueEvent(scrollY, 'change', (y) => {
    const element = header.current
    if (!element) return
    if (y > 8) element.dataset.scrolled = ''
    else delete element.dataset.scrolled
  })

  return (
    <header ref={header} className="site-header">
      <div className="nav-layout" {...toolbarLight.pointerHandlers}>
        <GlassReflection light={toolbarLight} horizontal={120} vertical={10} />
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
                      transition={glide}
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
              <span className="network-badge" data-demo={isChainMode ? undefined : ''}>
                <span aria-hidden="true" />
                {isChainMode ? networkName : 'Demo data'}
              </span>
              <AccountMenu key={address} address={address} />
            </>
          ) : (
            <WalletButton />
          )}
        </div>
      </div>
    </header>
  )
}
