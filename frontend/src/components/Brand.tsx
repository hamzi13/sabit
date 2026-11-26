import { ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Sabit home">
      <span className="brand-mark"><ShieldCheck size={20} strokeWidth={2.3} aria-hidden="true" /></span>
      <span>Sabit</span>
    </Link>
  )
}
