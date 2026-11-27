import { createContext, useContext, useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAccount, useConnect, useDisconnect, useSwitchChain, WagmiProvider } from 'wagmi'
import { NETWORK_NAME } from '../config'
import { connectDemoWallet } from '../lib/api'
import { chainId, isChainMode, isLocalChain, wagmiConfig } from '../lib/chain'

interface Wallet {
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
const WalletContext = createContext<Wallet | null>(null)
const queryClient = new QueryClient()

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

function ChainWalletProvider({ children }: { children: ReactNode }) {
  const account = useAccount()
  const connection = useConnect()
  const { disconnect } = useDisconnect()
  const network = useSwitchChain()
  const [connectionError, setConnectionError] = useState('')
  const [switchError, setSwitchError] = useState('')
  const discovered = connection.connectors.filter((connector) => connector.id !== 'injected')
  const choices = discovered.length ? discovered : connection.connectors
  const walletChainId = account.isConnected ? account.chainId : undefined

  async function connect(id?: string) {
    const connector = id ? choices.find((choice) => choice.id === id) : choices[0]
    if (!connector) return
    setConnectionError('')
    setSwitchError('')
    try {
      if (connector.id === 'injected' && !(await connector.getProvider())) {
        throw new Error('Install Core or MetaMask to connect your wallet.')
      }
      await connection.connectAsync({ connector })
    } catch (reason) {
      setConnectionError(isLocalChain
        ? 'Could not connect to the Hardhat dev account. Check that the local node is running.'
        : reason instanceof Error && reason.message.startsWith('Install Core')
          ? reason.message
          : 'Could not connect. Open your wallet and approve the connection, then try again.')
    }
  }

  async function switchNetwork() {
    setSwitchError('')
    try {
      // The wagmi injected connector adds Fuji if the wallet returns an unknown-chain error.
      await network.switchChainAsync({ chainId })
    } catch {
      setSwitchError(`Switch to ${isLocalChain ? 'Local Hardhat' : NETWORK_NAME} in your wallet and try again.`)
    }
  }

  return (
    <WalletContext.Provider value={{
      address: account.isConnected ? account.address ?? null : null,
      connecting: connection.isPending || account.isReconnecting,
      connect,
      disconnect,
      choices,
      connectionError,
      networkName: walletChainId !== undefined && walletChainId !== chainId ? 'Wrong network' : isLocalChain ? 'Local Hardhat' : NETWORK_NAME,
      walletChainId,
      switchNetwork,
      switching: network.isPending,
      switchError,
    }}>
      {children}
    </WalletContext.Provider>
  )
}

export function WalletProvider({ children }: { children: ReactNode }) {
  if (!isChainMode) return <DemoWalletProvider>{children}</DemoWalletProvider>
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <ChainWalletProvider>{children}</ChainWalletProvider>
      </QueryClientProvider>
    </WagmiProvider>
  )
}

export function useWallet() {
  const wallet = useContext(WalletContext)
  if (!wallet) throw new Error('WalletProvider is missing.')
  return wallet
}
