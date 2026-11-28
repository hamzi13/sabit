import { formatUnits, type Address } from 'viem'
import { useBalance } from 'wagmi'
import { chainId, isChainMode } from '../lib/chainEnv'

const balanceFormatter = new Intl.NumberFormat('en', { maximumFractionDigits: 4 })

export function ChainWalletBalance({ address }: { address: string }) {
  const { data, isPending } = useBalance({
    address: address as Address,
    chainId,
    query: { enabled: isChainMode },
  })
  const balance = data ? `${balanceFormatter.format(Number(formatUnits(data.value, data.decimals)))} AVAX` : 'Unavailable'
  return <p className="text-sm"><span className="text-muted">Balance</span> <strong>{isPending ? 'Loading…' : balance}</strong></p>
}
