import { LoaderCircle } from 'lucide-react'
import { Skeleton } from './ui'

export function LoadingState({ children }: { children: string }) {
  return (
    <div className="loading-state" role="status">
      <span className="loading-label">
        <LoaderCircle className="animate-spin" size={18} aria-hidden="true" />
        {children}
      </span>
      <Skeleton />
      <Skeleton />
      <Skeleton />
    </div>
  )
}
