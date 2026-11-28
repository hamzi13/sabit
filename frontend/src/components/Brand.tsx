import { ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="brand" aria-label="Sabit home">
      <span className="brand-mark"><ShieldCheck size={compact ? 17 : 19} strokeWidth={2.4} aria-hidden="true" /></span>
      <span>Sabit</span>
    </Link>
  )
}
