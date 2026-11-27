import { getAccount } from 'wagmi/actions'
import { mainnet, polygon, avalanche, avalancheFuji, hardhat, arbitrum, optimism, base, sepolia, bsc } from 'viem/chains'
import type { Address } from 'viem'
import { shortAddress } from './format'
import { chainClient, chainId, getSabitAddress, isLocalChain, wagmiConfig } from './chain'

const networkName = isLocalChain ? 'Local Hardhat' : 'Avalanche Fuji'
const knownChains = [mainnet, polygon, avalanche, avalancheFuji, hardhat, arbitrum, optimism, base, sepolia, bsc]

export type ChainIssue = { kind: 'address' | 'network' | 'code' | 'rpc'; message: string }

export function getChainIssue(walletChainId: number | undefined): ChainIssue | null {
  try {
    getSabitAddress()
  } catch {
    return { kind: 'address', message: "Sabit isn't configured: contract address missing." }
  }
  if (walletChainId !== undefined && walletChainId !== chainId) {
    const current = knownChains.find(({ id }) => id === walletChainId)?.name ?? `chain ${walletChainId}`
    return { kind: 'network', message: `You're on ${current}. Sabit runs on ${networkName}.` }
  }
  return null
}

export async function getContractIssue(walletChainId?: number): Promise<ChainIssue | null> {
  const issue = getChainIssue(walletChainId)
  if (issue) return issue
  const address = getSabitAddress()
  try {
    const code = await chainClient.getBytecode({ address })
    if (!code || code === '0x') {
      return { kind: 'code', message: `No Sabit contract found at ${shortAddress(address)} on ${networkName}.` }
    }
    return null
  } catch {
    return { kind: 'rpc', message: `Couldn't check the Sabit contract on ${networkName}. Try again.` }
  }
}

export function assertConnected(tipster: string): Address {
  const { address, chainId: walletChainId } = getAccount(wagmiConfig)
  const issue = getChainIssue(walletChainId)
  if (issue) throw new Error(issue.message)
  if (!address || address.toLowerCase() !== tipster.toLowerCase() || walletChainId !== chainId) {
    throw new Error('Connect the wallet for this call and try again.')
  }
  return address
}
