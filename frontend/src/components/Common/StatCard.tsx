import type React from 'react'

type StatCardProps = {
  title: React.ReactNode
  value: React.ReactNode
  icon: React.ReactNode
}

export default function StatCard({ title, value, icon }: StatCardProps): React.ReactElement {
  return (
    <div className="magic-bento-card glass-panel p-6 rounded-2xl">
      <div className="text-3xl mb-2">{icon}</div>
      <div className="text-slate-600 dark:text-white/70 text-sm">{title}</div>
      <div className="text-2xl font-bold text-slate-950 dark:text-white">{value}</div>
    </div>
  )
}
