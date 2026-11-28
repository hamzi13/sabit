import { AlertTriangle } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react'
import { useWallet } from '../context/WalletContext'
import { getChainIssue, getContractIssue } from '../lib/api'
import { isChainMode } from '../lib/chain'
import { useRequest } from '../lib/useRequest'
import { Button } from './ui'

const ChainGuardContext = createContext('')
const easeOut = [0.23, 1, 0.32, 1] as const

export function useChainGuard() {
  return useContext(ChainGuardContext)
}

export function ChainGuard({ children }: { children: ReactNode }) {
  const { walletChainId, switchNetwork, switching, switchError } = useWallet()
  const reduce = Boolean(useReducedMotion())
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
      <AnimatePresence initial={false}>
        {issue && (
          <motion.div
            key="chain-guard-banner"
            className="container-wide network-banner"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.99 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.2, ease: easeOut }}
          >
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
          </motion.div>
        )}
      </AnimatePresence>
      {loading && !issue && <p id="chain-guard-message" className="sr-only">{blockedReason}</p>}
      {children}
    </ChainGuardContext.Provider>
  )
}
