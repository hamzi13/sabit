import { createContext, lazy, Suspense, useContext, useState, type ReactNode } from 'react'
import { NETWORK_NAME } from '../config'
import { connectDemoWallet } from '../lib/api'
import { isChainMode } from '../lib/chainEnv'

export interface Wallet {
  address: string | null
  connecting: boolean
  connect: (id?: string) => Promise<void>
  disconnect: () => void
  choices?: readonly { id: string; name: string }[]
  connectionError?: string
  networkName: string
  walletChainId?: number
  switchNetwork?: () => Promise<void>
  switching?: boolean
  switchError?: string
}

const WALLET_KEY = 'sabit:demo-wallet'
export const WalletContext = createContext<Wallet | null>(null)
const LazyChainWalletProvider = lazy(() =>
  import('./ChainWalletProvider').then((module) => ({ default: module.ChainWalletProvider })),
)

function savedAddress() {
  try {
    return window.localStorage.getItem(WALLET_KEY)
  } catch {
    return null
  }
}

function saveAddress(address: string | null) {
  try {
    if (address) window.localStorage.setItem(WALLET_KEY, address)
    else window.localStorage.removeItem(WALLET_KEY)
  } catch {
    // The demo can still connect for the current tab if storage is disabled.
  }
}

function DemoWalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState(savedAddress)
  const [connecting, setConnecting] = useState(false)

  async function connect() {
    if (address || connecting) return
    setConnecting(true)
    try {
      const demoAddress = await connectDemoWallet()
      setAddress(demoAddress)
      saveAddress(demoAddress)
    } finally {
      setConnecting(false)
    }
  }

  function disconnect() {
    setAddress(null)
    saveAddress(null)
  }

  return <WalletContext.Provider value={{ address, connecting, connect, disconnect, networkName: NETWORK_NAME }}>{children}</WalletContext.Provider>
}

export function WalletProvider({ children }: { children: ReactNode }) {
  if (!isChainMode) return <DemoWalletProvider>{children}</DemoWalletProvider>
  return (
    <Suspense fallback={<div className="app-shell" aria-busy="true" />}>
      <LazyChainWalletProvider>{children}</LazyChainWalletProvider>
    </Suspense>
  )
}

export function useWallet() {
  const wallet = useContext(WalletContext)
  if (!wallet) throw new Error('WalletProvider is missing.')
  return wallet
}
