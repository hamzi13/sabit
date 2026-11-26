import { createContext, useContext, useState, type ReactNode } from 'react'
import { connectDemoWallet } from '../lib/api'

interface Wallet {
  address: string | null
  connecting: boolean
  connect: () => Promise<void>
  disconnect: () => void
}

const WALLET_KEY = 'sabit:demo-wallet'
const WalletContext = createContext<Wallet | null>(null)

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

export function WalletProvider({ children }: { children: ReactNode }) {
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

  return <WalletContext.Provider value={{ address, connecting, connect, disconnect }}>{children}</WalletContext.Provider>
}

export function useWallet() {
  const wallet = useContext(WalletContext)
  if (!wallet) throw new Error('WalletProvider is missing.')
  return wallet
}
