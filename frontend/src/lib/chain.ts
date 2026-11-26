import { createPublicClient, createWalletClient, getAddress, http, isAddress, zeroAddress, type Address } from 'viem'
import { avalancheFuji, hardhat } from 'viem/chains'
import { createConfig, createConnector } from 'wagmi'
import { injected, mock } from 'wagmi/connectors'

export const isChainMode = import.meta.env.VITE_DATA_MODE === 'chain'
export const isLocalChain = import.meta.env.VITE_CHAIN !== 'fuji'
const chain = isLocalChain ? hardhat : avalancheFuji
const rpcUrl = isLocalChain ? 'http://127.0.0.1:8545' : 'https://api.avax-test.network/ext/bc/C/rpc'

export const chainId = chain.id
export const chainClient = createPublicClient({ chain, transport: http(rpcUrl) })

export function getSabitAddress(): Address {
  const address = import.meta.env.VITE_SABIT_ADDRESS
  if (!address || !isAddress(address) || address === zeroAddress) {
    throw new Error('Set VITE_SABIT_ADDRESS to the deployed Sabit contract address.')
  }
  return getAddress(address)
}

const localWallet = createWalletClient({ chain: hardhat, transport: http(rpcUrl) })
const devAccountKey = 'sabit.devAccount'

function devAccount(index: number, role: string) {
  const accounts: [Address] = [zeroAddress]
  const connector = mock({ accounts })
  return createConnector((config) => {
    const base = connector(config)
    return {
      ...base,
      id: `sabit-dev-${index}`,
      name: `Dev account #${index} (${role})`,
      async connect(parameters) {
        const [unlocked, actualChainId] = await Promise.all([localWallet.getAddresses(), localWallet.getChainId()])
        if (actualChainId !== hardhat.id || !unlocked[index]) {
          throw new Error(`Hardhat dev account #${index} is unavailable on the local node.`)
        }
        accounts[0] = unlocked[index]
        const result = await base.connect(parameters)
        await config.storage?.setItem(devAccountKey, index)
        return result
      },
      async disconnect() {
        await base.disconnect()
        await config.storage?.removeItem(devAccountKey)
      },
      async isAuthorized() {
        return (await config.storage?.getItem(devAccountKey)) === index
      },
    }
  })
}

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors: isLocalChain ? [devAccount(0, 'human'), devAccount(1, 'AI')] : [injected()],
  multiInjectedProviderDiscovery: !isLocalChain,
  transports: { [hardhat.id]: http(rpcUrl), [avalancheFuji.id]: http(rpcUrl) },
})
