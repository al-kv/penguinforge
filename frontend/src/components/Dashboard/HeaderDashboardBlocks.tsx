import type React from 'react'
import CircularProgress from './CircularProgress'
import type { DashboardStats } from '../../store/dashboardStore'

export default function HeaderDashboardBlocks({
  stats,
  t,
}: {
  stats: DashboardStats
  t: (key: string, options?: any) => string
}): React.ReactElement {
  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-3xl p-6 sm:p-7">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="text-lg font-bold">{t('dashboard.courseProgress', { defaultValue: 'Прогресс курса' })}</div>
            <div className="text-sm text-slate-600 dark:text-white/60">
              {t('dashboard.progressSubtitle', { defaultValue: 'До конца: {{weeks}} нед', weeks: 3 })}
            </div>
          </div>
          <div className="text-right">
            <CircularProgress value={stats.success_rate} size={100} strokeWidth={6} />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-4">
          <div className="text-center p-4 rounded-2xl dashboard-blue">
            <div className="text-2xl font-bold">{stats.total_cards}</div>
            <div className="text-xs text-[var(--text-secondary)]">{t('dashboard.totalCards')}</div>
          </div>
          <div className="text-center p-4 rounded-2xl dashboard-green">
            <div className="text-2xl font-bold">{stats.mature_cards}</div>
            <div className="text-xs text-[var(--text-secondary)]">{t('dashboard.matureCards')}</div>
          </div>
          <div className="text-center p-4 rounded-2xl dashboard-orange">
            <div className="text-2xl font-bold">{stats.due_today}</div>
            <div className="text-xs text-[var(--text-secondary)]">{t('dashboard.dueToday')}</div>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-3xl p-6 sm:p-7">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="text-lg font-bold">{t('dashboard.activityTitle')}</div>
            <div className="text-sm text-slate-600 dark:text-white/60">{t('dashboard.activitySubtitle')}</div>
          </div>
          <div className="text-right">
            <div className="streak-badge">
              <span>🔥</span>
              <span>7 {t('dashboard.days', 'дней')}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-10 gap-2 items-end h-40">
          {barSeries(stats).map((h, i) => (
            <div
              key={i}
              className={`rounded-xl transition-all ${
                i === 8 ? 'bg-[var(--accent-blue)]' : i > 6 ? 'bg-[var(--accent-green)]' : 'glass-chip'
              }`}
              style={{ height: `${h}%`, opacity: i > 6 ? 0.8 : 0.5 }}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-600 dark:text-white/60">
          <div>{t('dashboard.chartHint')}</div>
          <div className="font-semibold dashboard-green">
            {t('dashboard.successRate')}: {stats.success_rate}%
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-3xl p-6 sm:p-7">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="text-lg font-bold">{t('dashboard.progressTitle')}</div>
            <div className="text-sm text-slate-600 dark:text-white/60">{t('dashboard.progressSubtitle')}</div>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold">{stats.mature_cards}</div>
            <div className="text-xs text-slate-600 dark:text-white/60">{t('dashboard.matureCards')}</div>
          </div>
        </div>

        <div className="mt-6 relative h-36 rounded-2xl glass-chip overflow-hidden">
          <div
            className="absolute inset-0 opacity-70"
            style={{
              background:
                'linear-gradient(135deg, rgba(99, 102, 241, 0.16), rgba(59, 130, 246, 0.10), rgba(16, 185, 129, 0.10))',
            }}
          />
          <div className="absolute inset-0 flex items-end gap-1 px-4 pb-4">
            {sparkSeries(stats).map((v, i) => (
              <div
                key={i}
                className="w-full rounded-lg"
                style={{
                  height: `${v}%`,
                  background: i % 3 === 0 ? 'var(--accent-purple-soft)' : 'var(--glass-border)',
                }}
              />
            ))}
          </div>
          <div className="relative p-4">
            <div className="text-sm font-semibold text-slate-950 dark:text-white">{t('dashboard.keepGoing')}</div>
            <div className="text-xs text-slate-600 dark:text-white/60">{t('dashboard.keepGoingSubtitle')}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

function barSeries(stats: DashboardStats): number[] {
  const success = clamp(stats.success_rate, 0, 100)
  const base = [12, 22, 16, 30, 18, 14, 10, 28, 46, 34]
  const bump = Math.round((success / 100) * 18)

  return base.map((v, i) => {
    const extra = i === 8 ? bump : 0
    return clamp(v + extra, 10, 100)
  })
}

function sparkSeries(stats: DashboardStats): number[] {
  const base = [18, 25, 14, 30, 22, 34, 28, 40, 52, 46, 62, 55, 68, 60]
  const amp = Math.round((clamp(stats.success_rate, 0, 100) / 100) * 18)
  return base.map((v, i) => clamp(v + (i % 4 === 0 ? amp : Math.round(amp / 2)), 12, 100))
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n))
}
