import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  label: string
  value: string | number
  icon: LucideIcon
  tone?: 'red' | 'blue' | 'green'
}

export function StatCard({ label, value, icon: Icon, tone = 'red' }: StatCardProps) {
  return (
    <div className="stat-card surface">
      <span className={`stat-icon tone-${tone}`}><Icon size={21} aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="stat-label">{label}</p>
        <p className="stat-value tabular-nums glass-ink">{value}</p>
      </div>
    </div>
  )
}
