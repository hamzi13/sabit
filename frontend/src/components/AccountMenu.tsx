import { ChevronDown, ExternalLink, LogOut } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatUnits, type Address } from 'viem'
import { EXPLORER_ADDRESS_URL } from '../config'
import { useWallet } from '../context/WalletContext'
import { getRegistration, useWalletBalance } from '../lib/api'
import { isChainMode, isLocalChain } from '../lib/chain'
import { shortAddress } from '../lib/format'
import { useRequest } from '../lib/useRequest'
import { AIBadge } from './AIBadge'
import { CopyButton } from './CopyButton'

const balanceFormatter = new Intl.NumberFormat('en', { maximumFractionDigits: 4 })
const easeOut = [0.23, 1, 0.32, 1] as const

function WalletBalance({ address }: { address: Address }) {
  const { data, isPending } = useWalletBalance(address)
  const balance = data ? `${balanceFormatter.format(Number(formatUnits(data.value, data.decimals)))} AVAX` : 'Unavailable'
  return <p className="text-sm"><span className="text-muted">Balance</span> <strong>{isPending ? 'Loading…' : balance}</strong></p>
}

export function AccountMenu({ address }: { address: string }) {
  const { disconnect, networkName } = useWallet()
  const [open, setOpen] = useState(false)
  const reduce = Boolean(useReducedMotion())
  const container = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const load = useCallback(() => getRegistration(address), [address])
  const registration = useRequest(open ? load : null)
  const name = registration.data?.name
  const hue = Number.parseInt(address.slice(2, 8), 16) % 360
  const accent = Number.parseInt(address.slice(-6), 16) % 360
  const avatar = <span className="account-avatar" aria-hidden="true"
    style={{ background: `linear-gradient(135deg, hsl(${hue} 42% 46%), hsl(${accent} 48% 64%))` }} />

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={container} className="account-menu">
      <button ref={button} type="button" className="button button-outline connected-wallet liquid-glass glass-wash" data-glass aria-label={`Wallet account ${shortAddress(address)}`}
        aria-controls={open ? panelId : undefined} aria-expanded={open} onClick={() => setOpen(!open)}>
        {avatar}<code>{shortAddress(address)}</code><ChevronDown className="account-chevron" size={15} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            className="account-panel liquid-glass glass-wash"
            data-glass
            style={{ transformOrigin: 'top right' }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: open ? 0.18 : 0.12, ease: easeOut }}
          >
            <div className="account-summary">
              <div className="account-identity">
                {avatar}
                <strong className="min-w-0 wrap-break-word">{name ?? (registration.loading ? 'Loading…' : registration.error ? 'Name unavailable' : 'Not registered')}</strong>
                {registration.data === null && <Link to="/new" className="text-button" onClick={() => setOpen(false)}>Register</Link>}
              </div>
              <AIBadge address={address} isAI={registration.data?.isAI} />
              <div className="flex items-center gap-1 text-sm text-muted">
                <code title={address}>{shortAddress(address)}</code><CopyButton value={address} label="Copy wallet address" />
              </div>
              {isChainMode && <WalletBalance address={address as Address} />}
              <span className="account-network"><span aria-hidden="true" />{isChainMode ? networkName : 'Mock data'}</span>
            </div>
            <div className="account-actions">
              <Link to={`/tipster/${address}`} className="account-action" onClick={() => setOpen(false)}>My profile</Link>
              <Link to="/my-calls" className="account-action" onClick={() => setOpen(false)}>My calls</Link>
              {isChainMode && !isLocalChain && (
                <a href={`${EXPLORER_ADDRESS_URL}/${address}`} target="_blank" rel="noopener noreferrer" className="account-action" onClick={() => setOpen(false)}>
                  View on explorer <ExternalLink size={13} className="inline" aria-hidden="true" />
                </a>
              )}
            </div>
            <div className="account-actions">
              <button type="button" className="account-action text-danger" onClick={() => { setOpen(false); disconnect() }}>
                <LogOut size={16} aria-hidden="true" /> Disconnect
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
