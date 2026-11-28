import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAccount, useConnect, useDisconnect, useSwitchChain, WagmiProvider } from 'wagmi'
import { NETWORK_NAME } from '../config'
import { chainId, isLocalChain, wagmiConfig } from '../lib/chain'
import { WalletContext } from './WalletContext'

const queryClient = new QueryClient()

function ChainWalletInner({ children }: { children: ReactNode }) {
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

export function ChainWalletProvider({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <ChainWalletInner>{children}</ChainWalletInner>
      </QueryClientProvider>
    </WagmiProvider>
  )
}
