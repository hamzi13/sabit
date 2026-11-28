import type { ReactNode } from 'react'
import { RevealProvider } from './components/BatchReveal'
import { ChainGuard } from './components/ChainGuard'
import { RevealBanner } from './components/RevealBanner'

export function BatchRevealProvider({
  notificationsEnabled,
  children,
}: {
  notificationsEnabled: boolean
  children: ReactNode
}) {
  return (
    <ChainGuard>
      <RevealProvider>
        <RevealBanner notificationsEnabled={notificationsEnabled} />
        {children}
      </RevealProvider>
    </ChainGuard>
  )
}
