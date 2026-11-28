import { AlertTriangle } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react'
import { useWallet } from '../context/WalletContext'
import { getChainIssue, getContractIssue } from '../lib/api'
import { isChainMode } from '../lib/chain'
import { useRequest } from '../lib/useRequest'
import { Button } from './ui'

const ChainGuardContext = createContext('')

export function useChainGuard() {
  return useContext(ChainGuardContext)
}

export function ChainGuard({ children }: { children: ReactNode }) {
  const { walletChainId, switchNetwork, switching, switchError } = useWallet()
  const initialIssue = isChainMode ? getChainIssue(walletChainId) : null
  const load = useCallback(() => getContractIssue(walletChainId), [walletChainId])
  const check = isChainMode && !initialIssue ? load : null
  const { data, loading, reload } = useRequest(check)
  const issue = initialIssue ?? data
  const blockedReason = issue?.message ?? (loading ? 'Checking the Sabit contract…' : '')

  useEffect(() => {
    if (!check) return
    const interval = window.setInterval(reload, 30_000)
    return () => window.clearInterval(interval)
  }, [check, reload])

  return (
    <ChainGuardContext.Provider value={blockedReason}>
      {issue && (
        <div className="container-wide network-banner">
          <div className="notice notice-amber liquid-glass glass-wash" data-glass>
            <AlertTriangle size={20} aria-hidden="true" />
            <div role="status">
              <p id="chain-guard-message">{issue.message}</p>
              {issue.kind === 'network' && switchError && <p className="field-error">{switchError}</p>}
            </div>
            {issue.kind === 'network' && (
              <Button type="button" variant="outline" className="button-compact" disabled={switching} onClick={switchNetwork}>
                {switching ? 'Switching…' : 'Switch network'}
              </Button>
            )}
            {issue.kind === 'rpc' && <Button type="button" variant="outline" className="button-compact" onClick={reload}>Retry</Button>}
          </div>
        </div>
      )}
      {loading && !issue && <p id="chain-guard-message" className="sr-only">{blockedReason}</p>}
      {children}
    </ChainGuardContext.Provider>
  )
}
