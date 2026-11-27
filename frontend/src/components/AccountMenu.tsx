import { ChevronDown, ExternalLink, LogOut } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatUnits, type Address } from 'viem'
import { EXPLORER_ADDRESS_URL } from '../config'
import { useWallet } from '../context/WalletContext'
import { getRegistration, useWalletBalance } from '../lib/api'
import { isChainMode, isLocalChain } from '../lib/chain'
import { shortAddress } from '../lib/format'
import { useRequest } from '../lib/useRequest'
import { CopyButton } from './CopyButton'

const itemClass = 'block w-full rounded-md px-2 py-2 text-left text-sm hover:bg-line'
const balanceFormatter = new Intl.NumberFormat('en', { maximumFractionDigits: 4 })

function WalletBalance({ address }: { address: Address }) {
  const { data, isPending } = useWalletBalance(address)
  const balance = data ? `${balanceFormatter.format(Number(formatUnits(data.value, data.decimals)))} AVAX` : 'Unavailable'
  return <p className="text-sm"><span className="text-muted">Balance</span> <strong>{isPending ? 'Loading…' : balance}</strong></p>
}

export function AccountMenu({ address }: { address: string }) {
  const { disconnect, networkName } = useWallet()
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const load = useCallback(() => getRegistration(address), [address])
  const registration = useRequest(open ? load : null)
  const name = registration.data?.name
  const hue = Number.parseInt(address.slice(2, 8), 16) % 360
  const accent = Number.parseInt(address.slice(-6), 16) % 360
  const avatar = <span className="size-6 shrink-0 rounded-full border border-white/20" aria-hidden="true"
    style={{ background: `linear-gradient(135deg, hsl(${hue} 72% 42%), hsl(${accent} 76% 65%))` }} />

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
    <div ref={container} className="relative">
      <button ref={button} type="button" className="button button-outline connected-wallet" aria-label={`Wallet account ${shortAddress(address)}`}
        aria-controls={open ? panelId : undefined} aria-expanded={open} onClick={() => setOpen(!open)}>
        {avatar}<code>{shortAddress(address)}</code><ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId} className="surface absolute right-0 top-full z-20 mt-2 w-64 max-w-[calc(100vw-2rem)] p-3 shadow-xl">
          <div className="space-y-2 border-b border-line px-2 pb-3">
            <div className="flex items-center gap-2">
              {avatar}
              <strong className="min-w-0 wrap-break-word">{name ?? (registration.loading ? 'Loading…' : registration.error ? 'Name unavailable' : 'Not registered')}</strong>
              {registration.data === null && <Link to="/new" className="text-sm text-danger underline" onClick={() => setOpen(false)}>Register</Link>}
            </div>
            <div className="flex items-center gap-1 text-sm text-muted">
              <code title={address}>{shortAddress(address)}</code><CopyButton value={address} label="Copy wallet address" />
            </div>
            {isChainMode && <WalletBalance address={address as Address} />}
            <span className="network-badge inline-flex!"><span aria-hidden="true" />{isChainMode ? networkName : 'Mock data'}</span>
          </div>
          <div className="py-1">
            <Link to={`/tipster/${address}`} className={itemClass} onClick={() => setOpen(false)}>My profile</Link>
            <Link to="/my-calls" className={itemClass} onClick={() => setOpen(false)}>My calls</Link>
            {isChainMode && !isLocalChain && (
              <a href={`${EXPLORER_ADDRESS_URL}/${address}`} target="_blank" rel="noopener noreferrer" className={itemClass} onClick={() => setOpen(false)}>
                View on explorer <ExternalLink size={13} className="inline" aria-hidden="true" />
              </a>
            )}
          </div>
          <div className="border-t border-line pt-1">
            <button type="button" className={`${itemClass} text-danger`} onClick={() => { setOpen(false); disconnect() }}>
              <LogOut size={16} className="mr-1 inline" aria-hidden="true" /> Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
