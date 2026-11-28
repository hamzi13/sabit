import { isLocalChain } from './lib/chainEnv'

export const EXPLORER_TX_URL = 'https://build.avax.network/explorer/fuji/c-chain'
export const EXPLORER_ADDRESS_URL = `${EXPLORER_TX_URL}/address`
export const NETWORK_NAME = 'Avalanche Fuji'

const hexAddress = /^0x[0-9a-f]{40}$/
const localDevAI = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8'
const officialAI: string = import.meta.env.VITE_OFFICIAL_AI_ADDRESSES?.trim() || (isLocalChain ? localDevAI : '')
export const OFFICIAL_AI_ADDRESSES = new Set<string>(officialAI.split(',')
  .map((address) => address.trim().toLowerCase())
  .filter((address) => hexAddress.test(address)))
