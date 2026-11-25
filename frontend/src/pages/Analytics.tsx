import type React from 'react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import api from '../services/api'
import Spinner from '../components/Common/Spinner'
import { useAuthStore } from '../store/authStore'
import { toast } from '../store/toastStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'

type CurrentPath = {
  id: string
  slug: string
  title: string
  description: string
  level: string
  estimated_weeks?: number
  progress: { percentage: number }
}

type DashboardData = {
  total_commands: number
  learned_commands: number
  learning_progress: number
  exercises_completed: number
  accuracy: number
  current_path: CurrentPath | null
  recommended_action: string
  daily_challenge: { exists: boolean; is_completed: boolean; xp_reward: number } | null
  streak: { current: number; longest: number }
  production_day: { session_id: string; is_completed: boolean; score: number; scenarios_count: number } | null
}

type StatsData = {
  due_today: number
  total_reviews: number
  success_rate: number
  average_ease: number
}

type HistoryItem = { command: string; correct: boolean }
type ProgressDay = { date: string; count: number }
type CategoryStat = { category: string; total: number; correct: number; percentage: number }

function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }): React.ReactElement {
  const [displayValue, setDisplayValue] = useState(0)
  useEffect(() => {
    const duration = 800
    const steps = 25
    const increment = value / steps
    let current = 0
    const timer = setInterval(() => {
      current += increment
      if (current >= value) {
        setDisplayValue(value)
        clearInterval(timer)
      } else {
        setDisplayValue(Math.floor(current))
      }
    }, duration / steps)
    return () => clearInterval(timer)
  }, [value])
  return <span>{displayValue.toLocaleString('ru-RU')}{suffix}</span>
}

function StatCard({
  value,
  label,
  hint,
  icon,
  color = 'cyan',
}: {
  value: React.ReactNode
  label: string
  hint?: string
  icon: React.ReactNode
  color?: 'cyan' | 'emerald' | 'purple' | 'amber'
}): React.ReactElement {
  const colorMap = {
    cyan: { text: 'text-[#a1a1aa]', from: '#a1a1aa', to: '#a1a1aa' },
    emerald: { text: 'text-[#a1a1aa]', from: '#a1a1aa', to: '#a1a1aa' },
    purple: { text: 'text-[#a1a1aa]', from: '#a1a1aa', to: '#a1a1aa' },
    amber: { text: 'text-[#a1a1aa]', from: '#a1a1aa', to: '#a1a1aa' },
  }
  const c = colorMap[color]
  return (
    <div className="rounded-2xl landing-panel p-5 relative overflow-hidden">
      <div
        className="absolute top-0 left-0 right-0 h-1 opacity-70"
        style={{ background: `linear-gradient(90deg, ${c.from}, ${c.to})` }}
      />
      <div className="flex items-start justify-between">
        <div>
          <div className="forge-stat-value">{value}</div>
          <div className="mt-1.5 flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <span className={c.text}>{icon}</span>
            <span>{label}</span>
          </div>
          {hint ? <div className="mt-1 text-xs text-[var(--text-secondary)] opacity-70">{hint}</div> : null}
        </div>
      </div>
    </div>
  )
}

function ActivityChart({ days }: { days: ProgressDay[] }): React.ReactElement {
  const filled = days && days.length > 0 ? days : []
  const max = Math.max(1, ...filled.map((d) => d.count))

  return (
    <div className="rounded-2xl landing-panel p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="card-title">Активность</h3>
          <p className="text-sm text-[var(--text-secondary)]">Повторения карточек за последние 30 дней</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-[var(--text-primary)]">
            {filled.reduce((sum, d) => sum + d.count, 0)}
          </div>
          <div className="text-xs text-[var(--text-secondary)]">всего за период</div>
        </div>
      </div>

      {filled.length === 0 ? (
        <div className="text-center py-8 text-sm text-[var(--text-secondary)]">
          Пока нет активности. Начните повторять карточки.
        </div>
      ) : (
        <div className="flex items-end gap-1 h-40">
          {filled.map((d, i) => {
            const h = Math.max(4, Math.round((d.count / max) * 100))
            return (
              <div
                key={`${d.date}-${i}`}
                className="w-full max-w-[16px] mx-auto rounded-t-sm transition-all"
                style={{
                  height: `${h}%`,
                  background: 'var(--chart-accent-1)',
                  opacity: d.count > 0 ? 0.85 : 0.2,
                }}
                title={`${d.date}: ${d.count}`}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

function PathPanel({ path }: { path: CurrentPath | null }): React.ReactElement {
  if (!path) {
    return (
      <div className="rounded-2xl landing-panel p-6">
        <h3 className="card-title mb-2">Текущий путь</h3>
        <p className="text-sm text-[var(--text-secondary)]">Вы ещё не начали обучение.</p>
        <Link to="/learning" className="forge-btn-primary mt-4 inline-flex text-sm">
          Выбрать путь
        </Link>
      </div>
    )
  }
  const pct = Math.min(100, Math.max(0, Math.round(path.progress?.percentage ?? 0)))
  return (
    <div className="rounded-2xl landing-panel p-6">
      <h3 className="card-title mb-3">Текущий путь</h3>
      <div className="text-lg font-semibold text-[var(--text-primary)]">{path.title}</div>
      <div className="text-xs text-[var(--text-secondary)] mt-1 uppercase tracking-wider">{path.level}</div>
      <div className="mt-4">
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-[var(--text-secondary)]">Прогресс</span>
          <span className="text-[var(--text-primary)] font-semibold">{pct}%</span>
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--track-bg)' }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${pct}%`,
              background: 'linear-gradient(90deg, var(--chart-accent-1), var(--chart-accent-2))',
            }}
          />
        </div>
      </div>
      <Link to={`/paths/${path.slug}`} className="forge-btn-secondary mt-4 inline-flex text-sm">
        Открыть путь
      </Link>
    </div>
  )
}

function WeakThemes({ themes }: { themes: string[] }): React.ReactElement {
  return (
    <div className="rounded-2xl landing-panel p-6">
      <h3 className="card-title mb-3">Слабые темы</h3>
      {themes.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">Пока нет данных. Решите несколько упражнений.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {themes.map((t) => (
            <span key={t} className="forge-chip forge-chip--muted">{t}</span>
          ))}
        </div>
      )}
    </div>
  )
}

function CategoryList({ categories }: { categories: CategoryStat[] }): React.ReactElement {
  return (
    <div className="rounded-2xl landing-panel p-6">
      <h3 className="card-title mb-4">Прогресс по категориям</h3>
      {categories.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">Пока нет данных.</p>
      ) : (
        <div className="space-y-3">
          {categories.map((c) => (
            <div key={c.category}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[var(--text-secondary)] truncate">{c.category}</span>
                <span className="text-[var(--text-primary)]">{c.percentage}% ({c.correct}/{c.total})</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--track-bg)' }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, c.percentage)}%`,
                    background: 'linear-gradient(90deg, var(--chart-accent-1), var(--chart-accent-2))',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function HistoryList({ items }: { items: HistoryItem[] }): React.ReactElement {
  return (
    <div className="rounded-2xl landing-panel p-6">
      <h3 className="card-title mb-4">История заданий</h3>
      {items.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">Пока нет попыток.</p>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar">
          {items.map((h, i) => (
            <div
              key={`${h.command}-${i}`}
              className="flex items-center gap-3 px-3 py-2 rounded-xl"
              style={{ backgroundColor: 'rgba(255,255,255,0.03)' }}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: h.correct ? 'var(--status-ok)' : 'var(--status-error)' }}
              />
              <span className="text-sm text-[var(--text-primary)] forge-mono truncate flex-1">{h.command}</span>
              <span className={`text-xs font-semibold ${h.correct ? 'text-[#a1a1aa]' : 'text-[#a1a1aa]'}`}>
                {h.correct ? 'Верно' : 'Ошибка'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Analytics(): React.ReactElement {
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const user = useAuthStore((s) => s.user)

  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [stats, setStats] = useState<StatsData | null>(null)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [progress, setProgress] = useState<ProgressDay[]>([])
  const [categories, setCategories] = useState<CategoryStat[]>([])
  const [weakThemes, setWeakThemes] = useState<string[]>([])
  const [weeklyPlan, setWeeklyPlan] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Аналитика</h1>
        <p className="app-shell-subtitle max-w-2xl">Ваш прогресс, активность и слабые темы</p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  const fetchAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [dashRes, statsRes, histRes, progRes, catRes, weakRes, planRes] = await Promise.all([
        api.get('/analytics/dashboard').catch(() => ({ data: null })),
        api.get('/analytics/stats').catch(() => ({ data: null })),
        api.get('/analytics/history').catch(() => ({ data: [] })),
        api.get('/analytics/progress').catch(() => ({ data: { daily_progress: [] } })),
        api.get('/analytics/categories-progress').catch(() => ({ data: [] })),
        api.get('/analytics/weak-themes').catch(() => ({ data: [] })),
        api.get('/analytics/weekly-plan').catch(() => ({ data: null })),
      ]) as any

      setDashboard((dashRes?.data || null) as DashboardData | null)
      setStats((statsRes?.data || null) as StatsData | null)
      setHistory(Array.isArray(histRes?.data) ? (histRes.data as HistoryItem[]) : [])
      const dp = progRes?.data?.daily_progress
      setProgress(Array.isArray(dp) ? (dp as ProgressDay[]) : [])
      setCategories(Array.isArray(catRes?.data) ? (catRes.data as CategoryStat[]) : [])
      setWeakThemes(Array.isArray(weakRes?.data) ? (weakRes.data as string[]) : [])
      const planText = String(planRes?.data?.text || '').trim()
      setWeeklyPlan(planText && planText !== 'Пока нет данных' ? planText : '')
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Не удалось загрузить аналитику'
      setError(msg)
      toast().error(msg)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  if (loading) {
    return (
      <div className="max-w-7xl flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-7xl">
        <div className="rounded-2xl p-8 text-center border border-[#27272a] bg-[#a1a1aa]/10">
          <h2 className="card-title mb-2">Ошибка загрузки</h2>
          <p className="text-[#a1a1aa] mb-6">{error}</p>
          <button onClick={fetchAll} className="px-6 py-2.5 rounded-xl font-semibold landing-btn">
            Повторить
          </button>
        </div>
      </div>
    )
  }

  const xp = typeof (user as any)?.xp === 'number' ? (user as any).xp : 0
  const streakCurrent = dashboard?.streak?.current ?? 0
  const streakLongest = dashboard?.streak?.longest ?? 0

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Верхние 4 плашки */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          value={<AnimatedNumber value={xp} />}
          label="Опыт (XP)"
          icon={
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
          }
          color="purple"
        />
        <StatCard
          value={
            <>
              <AnimatedNumber value={dashboard?.learned_commands ?? 0} />
              <span className="text-lg text-[var(--text-secondary)]">
                {' '}/ {dashboard?.total_commands ?? 0}
              </span>
            </>
          }
          label="Изучено команд"
          hint={dashboard ? `Прогресс обучения: ${dashboard.learning_progress}%` : undefined}
          icon={
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          }
          color="emerald"
        />
        <StatCard
          value={<AnimatedNumber value={dashboard?.accuracy ?? 0} suffix="%" />}
          label="Точность"
          hint={dashboard ? `Упражнений решено: ${dashboard.exercises_completed}` : undefined}
          icon={
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4" />
              <circle cx="12" cy="12" r="9" />
            </svg>
          }
          color="cyan"
        />
        <StatCard
          value={
            <>
              <AnimatedNumber value={streakCurrent} />
              <span className="text-lg text-[var(--text-secondary)]"> дн.</span>
            </>
          }
          label="Серия дней"
          hint={`Максимум: ${streakLongest}`}
          icon={
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C8 6 8 10 12 12c4-2 4-6 0-10zm0 18a5 5 0 0 1-5-5c0-2 1.5-3.5 3-4.5 0 0 .5 3 2 3 1 0 1.5-1 1.5-2 1 1.5 3.5 3.5 3.5 3.5A5 5 0 0 1 12 20z" />
            </svg>
          }
          color="amber"
        />
      </div>

      {/* Карточки: карточки/статистика (due, reviews, success rate, ease) */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl landing-panel p-4">
            <div className="text-xs text-[var(--text-secondary)]">К повторению</div>
            <div className="text-xl font-bold text-[var(--text-primary)] mt-1">{stats.due_today}</div>
          </div>
          <div className="rounded-2xl landing-panel p-4">
            <div className="text-xs text-[var(--text-secondary)]">Всего повторений</div>
            <div className="text-xl font-bold text-[var(--text-primary)] mt-1">{stats.total_reviews}</div>
          </div>
          <div className="rounded-2xl landing-panel p-4">
            <div className="text-xs text-[var(--text-secondary)]">Успешность</div>
            <div className="text-xl font-bold text-[var(--text-primary)] mt-1">{stats.success_rate}%</div>
          </div>
          <div className="rounded-2xl landing-panel p-4">
            <div className="text-xs text-[var(--text-secondary)]">Средняя лёгкость</div>
            <div className="text-xl font-bold text-[var(--text-primary)] mt-1">{stats.average_ease}</div>
          </div>
        </div>
      )}

      {/* График + путь */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ActivityChart days={progress} />
        </div>
        <PathPanel path={dashboard?.current_path ?? null} />
      </div>

      {/* Слабые темы + категории + история */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <WeakThemes themes={weakThemes} />
          <CategoryList categories={categories} />
        </div>
        <HistoryList items={history} />
      </div>

      {/* AI-план на неделю (генерируется на бэке по ошибкам за 7 дней) */}
      {weeklyPlan ? (
        <div className="rounded-2xl landing-panel p-6">
          <h3 className="card-title mb-3">🤖 План на неделю от AI</h3>
          <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
            {weeklyPlan}
          </p>
        </div>
      ) : null}
    </div>
  )
}