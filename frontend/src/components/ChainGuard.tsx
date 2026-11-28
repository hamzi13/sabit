import { createContext, lazy, Suspense, useContext, type ReactNode } from 'react'
import { isChainMode } from '../lib/chainEnv'

export const ChainGuardContext = createContext('')
const LazyChainGuardActive = lazy(() =>
  import('./ChainGuardActive').then((module) => ({ default: module.ChainGuardActive })),
)

export function useChainGuard() {
  return useContext(ChainGuardContext)
}

export function ChainGuard({ children }: { children: ReactNode }) {
  if (!isChainMode) {
    return <ChainGuardContext.Provider value="">{children}</ChainGuardContext.Provider>
  }
  return (
    <Suspense fallback={<ChainGuardContext.Provider value="">{children}</ChainGuardContext.Provider>}>
      <LazyChainGuardActive>{children}</LazyChainGuardActive>
    </Suspense>
  )
}
