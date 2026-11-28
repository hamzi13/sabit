export const isChainMode = import.meta.env.VITE_DATA_MODE === 'chain'
export const isLocalChain = import.meta.env.VITE_CHAIN !== 'fuji'
export const chainId = isLocalChain ? 31337 : 43113
