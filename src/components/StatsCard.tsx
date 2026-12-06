import type { LucideIcon } from 'lucide-react'

type StatsCardProps = {
  label: string
  value: string
  note: string
  icon: LucideIcon
  tone: 'violet' | 'mint' | 'amber' | 'rose'
  trend?: string
}

export function StatsCard({ label, value, note, icon: Icon, tone, trend }: StatsCardProps) {
  return (
    <article className="stat-card">
      <div className="stat-card-top">
        <span className={`stat-icon ${tone}`}>
          <Icon size={18} strokeWidth={2} />
        </span>
        {trend && <span className="stat-trend">{trend}</span>}
      </div>
      <p className="stat-label">{label}</p>
      <div className="stat-value">{value}</div>
      <p className="stat-note">{note}</p>
    </article>
  )
}
