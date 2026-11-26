import { LoaderCircle } from 'lucide-react'

export function LoadingState({ children }: { children: string }) {
  return (
    <div className="loading-state" role="status">
      <LoaderCircle className="animate-spin text-accent" size={20} aria-hidden="true" />
      {children}
    </div>
  )
}
