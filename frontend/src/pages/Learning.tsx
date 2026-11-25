import type React from 'react'
import { useCallback, useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import api, { dailyApi, pathsApi, type DashboardStats, type LearningPath } from '../services/api'
import Spinner from '../components/Common/Spinner'
import { IconBolt, IconBook, IconFlame, IconStar, IconTarget } from '../components/Common/ForgeIcons'
import PathCard from '../components/Common/PathCard'
import RollingNumber from '../components/Common/RollingNumber'
import { CAREER_PATHS } from '../data/careerPaths'
import { toast } from '../store/toastStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import { pathAccentClassFromMeta, pathLevelLabel } from '../utils/forgeZones'
import { getCareerLevelInfo } from '../utils/careerLevel'

type Exercise = {
  id: string
  task?: string
  hint?: string
  command_id?: string
  title?: string
  title_ru?: string
  description?: string
  description_ru?: string
  difficulty?: 'easy' | 'medium' | 'hard'
  xp?: number
  estimated_time?: number
  category?: string
}

type Flashcard = {
  id: string
  front?: string
  front_ru?: string
  type?: 'new' | 'review'
  deck_name?: string
}

type FlashcardsDueResponse = {
  deck_name?: string
  total?: number
  cards?: Array<{
    id: string
    question?: string
    question_ru?: string
    type?: 'new' | 'review'
  }>
}

type UserStats = {
  xp: number
  level: string
  streak_days: number
  weekly_xp: number
  activity_data: number[]
}

function useUtcMidnightCountdown() {
  const [timeLeft, setTimeLeft] = useState('')

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date()
      const utcNow = now.getTime() + now.getTimezoneOffset() * 60000
      const todayUtc = new Date(utcNow)
      
      const tomorrowMidnightUtc = new Date(Date.UTC(
        todayUtc.getUTCFullYear(),
        todayUtc.getUTCMonth(),
        todayUtc.getUTCDate() + 1,
        0, 0, 0, 0
      ))
      
      const diffMs = tomorrowMidnightUtc.getTime() - utcNow
      if (diffMs <= 0) {
        setTimeLeft('00:00:00')
        return
      }
      
      const hours = Math.floor(diffMs / 3600000)
      const minutes = Math.floor((diffMs % 3600000) / 60000)
      const seconds = Math.floor((diffMs % 60000) / 1000)
      
      setTimeLeft(
        `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      )
    }

    updateCountdown()
    const interval = setInterval(updateCountdown, 1000)
    return () => clearInterval(interval)
  }, [])

  return timeLeft
}

function UtcMidnightCountdownValue({
  className,
  fallback = '--:--:--',
}: {
  className?: string
  fallback?: string
}) {
  const utcMidnightCountdown = useUtcMidnightCountdown()
  return <span className={className}>{utcMidnightCountdown || fallback}</span>
}

export default function Learning(): React.ReactElement {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const displayName = (() => {
    const username = String(user?.username || '').trim()
    const email = String(user?.email || '').trim()
    if (username && !username.includes('@')) return username
    const fromEmail = (email || username).split('@')[0]
    return fromEmail || 'друг'
  })()
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const reduceMotion = useReducedMotion()
  
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<UserStats | null>(null)
  const [dashboard, setDashboard] = useState<DashboardStats | null>(null)
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [flashcards, setFlashcards] = useState<Flashcard[]>([])
  const [flashcardsDueCount, setFlashcardsDueCount] = useState(0)
  const [dailyClaiming] = useState(false)
  const [paths, setPaths] = useState<LearningPath[]>([])

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [statsRes, exercisesRes, flashcardsRes, pathsRes] = await Promise.all([
        api.get<DashboardStats>('/analytics/dashboard').catch(() => ({ data: null })),
        api.get('/exercises').catch(() => ({ data: [] })),
        api.get('/flashcards/due').catch(() => ({ data: null })),
        pathsApi.list().catch(() => []),
      ]) as any

      if (Array.isArray(pathsRes)) setPaths(pathsRes)

      const rawStats = statsRes?.data || {}
      const normalizedDashboard: DashboardStats = {
        ...(rawStats as DashboardStats),
        streak: rawStats.streak ?? {
          current: Number(rawStats.current_streak ?? rawStats.streak_days ?? 0),
          longest: Number(rawStats.longest_streak ?? 0),
        },
      }
      setDashboard(normalizedDashboard)
      setStats({
        xp: rawStats.total_xp || (user as any)?.xp || 0,
        level: rawStats.level || 'Junior',
        streak_days: normalizedDashboard.streak?.current ?? 0,
        weekly_xp: rawStats.weekly_xp || 0,
        activity_data: rawStats.activity_data || [0, 0, 0, 0, 0, 0, 0],
      })

      const rawExercises = Array.isArray(exercisesRes?.data) ? exercisesRes.data : []
      const normalizedExercises: Exercise[] = rawExercises.slice(0, 3).map((x: any) => ({
        id: String(x?.id ?? ''),
        command_id: x?.command_id != null ? String(x.command_id) : undefined,
        task: x?.task != null ? String(x.task) : undefined,
        hint: x?.hint != null ? String(x.hint) : undefined,
      }))
      setExercises(normalizedExercises)

      const dueData = (flashcardsRes?.data || {}) as FlashcardsDueResponse
      const deckName = dueData?.deck_name ? String(dueData.deck_name) : undefined
      const rawCards = Array.isArray(dueData.cards) ? dueData.cards : []
      const dueCount = typeof (dueData as any)?.due_count === 'number' ? (dueData as any).due_count : 20
      setFlashcardsDueCount(dueCount)
      const normalizedFlashcards = rawCards.slice(0, 2).map((c: any) => ({
        id: String(c?.id ?? ''),
        front: c?.question ? String(c.question) : '',
        front_ru: c?.question_ru ? String(c.question_ru) : (c?.question ? String(c.question) : ''),
        type: (c?.type === 'review' ? 'review' : 'new') as Flashcard['type'],
        deck_name: deckName,
      }))
      setFlashcards(normalizedFlashcards)
    } catch (err) {
      toast().error('Ошибка загрузки данных')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Личный кабинет</h1>
        <p className="app-shell-subtitle">Пути обучения, ежедневные задания и статистика</p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const xp = stats?.xp ?? 0
  const streakCurrent = dashboard?.streak?.current ?? stats?.streak_days ?? 0
  const streakLongest = dashboard?.streak?.longest ?? 0
  const animateNumbers = !loading && !reduceMotion

  if (loading) {
    return (
      <div className="max-w-7xl flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    )
  }

  const levelInfo = getCareerLevelInfo(xp)
  const weeklyXp = stats?.weekly_xp || 0

  const currentPath = dashboard?.current_path || null
  const dailyInfo = dashboard?.daily_challenge || null

  const handleClaimDaily = () => {
    navigate('/daily')
  }


  const isNewUser = xp < 100

  // ── Новичок: отдельный guided-layout ──────────────────────────────
  if (isNewUser) {
    const juniorPath = paths.find((p) => p.level === 'junior')
    return (
      <div className="max-w-5xl mx-auto space-y-5 pb-6">

        {/* Приветствие */}
        <div className="cabinet-hero-wrap">
          <div className="cabinet-hero__ambient" aria-hidden>
            <span className="cabinet-hero__blob cabinet-hero__blob--top" />
            <span className="cabinet-hero__blob cabinet-hero__blob--bottom" />
          </div>
        <motion.section
          className="px-7 py-7 cabinet-hero cabinet-hero--float"
          initial={reduceMotion ? false : { opacity: 0, y: 20, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="cabinet-hero__glass-edge" aria-hidden />
          <span className="cabinet-hero__sheen" aria-hidden />
          <div className="relative z-10">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a1a1aa] animate-pulse" />
                <span className="text-[11px] font-semibold text-[#a1a1aa] uppercase tracking-widest">Новый участник</span>
              </div>
              <h1 className="forge-heading-md forge-display mb-1">
                Добро пожаловать,{' '}
                <span style={{ background: 'var(--btn-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                  {displayName}
                </span>
              </h1>
              <p className="text-sm text-[var(--text-secondary)]">
                Обучение Linux-администрированию · от Junior до Senior · реальный терминал
              </p>
              {/* Статистика под текстом */}
              <div className="flex items-center gap-4 mt-4 pt-4 border-t border-[var(--glass-border)]">
                <div>
                  <span className="text-base font-bold text-[var(--text-primary)]">{levelInfo.label}</span>
                  <div className="text-[10px] text-[var(--text-secondary)]">Уровень · {xp} / {levelInfo.max} XP</div>
                  <div className="h-1 w-24 rounded-full mt-1 overflow-hidden" style={{ backgroundColor: 'var(--track-bg)' }}>
                    <div className="h-full rounded-full" style={{ width: `${levelInfo.percent}%`, background: 'var(--btn-gradient)' }} />
                  </div>
                </div>
                <div className="h-8 w-px bg-[var(--glass-border)]" />
                <div>
                  <RollingNumber
                    value={streakCurrent}
                    active={animateNumbers}
                    durationMs={1000}
                    className="forge-num--md text-[var(--text-primary)]"
                  />
                  <div className="text-[10px] text-[var(--text-secondary)]">{streakCurrent === 1 ? 'день' : streakCurrent < 5 ? 'дня' : 'дней'} подряд</div>
                </div>
                <div className="h-8 w-px bg-[var(--glass-border)]" />
                <Link to="/analytics" className="text-[11px] font-semibold text-[#a1a1aa] hover:text-[#d4d4d8] transition-colors flex items-center gap-1">
                  Полная статистика
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
                </Link>
              </div>
          </div>
        </motion.section>
        </div>

        {/* Шаг 1 — главное действие */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <span className="cabinet-step-index" style={{ '--cabinet-accent': 'var(--icon-accent)' } as React.CSSProperties}>1</span>
            <h2 className="forge-section-heading">Начни с Junior-пути — это твой первый шаг</h2>
          </div>
          {juniorPath ? (
            <Link
              to={`/paths/${juniorPath.slug}`}
              className="block rounded-2xl p-6 relative overflow-hidden group transition-all hover:scale-[1.01] ring-2 ring-[#27272a] cabinet-card-accent"
              style={{ '--cabinet-accent': 'var(--icon-accent)', background: 'var(--glass-surface)' } as React.CSSProperties}
            >
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" style={{ background: 'none' }} />
              <div className="relative">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md mb-2 bg-[#27272a] text-[#a1a1aa] border border-[#27272a]">
                      Junior · Рекомендуем начать здесь
                    </span>
                    <h3 className="forge-heading-sm text-[var(--text-primary)] group-hover:text-[#a1a1aa] transition-colors">{juniorPath.title}</h3>
                  </div>
                  <div className="shrink-0 h-12 w-12 rounded-xl bg-[#27272a] border border-[#27272a] flex items-center justify-center">
                    <svg className="w-6 h-6 text-[#a1a1aa]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19 14.5M14.25 3.104c.251.023.501.05.75.082M5 14.5l-.94 2.06a2.25 2.25 0 001.804 3.178 48.04 48.04 0 0012.272 0 2.25 2.25 0 001.804-3.178L19 14.5" />
                    </svg>
                  </div>
                </div>
                <p className="text-sm text-[var(--text-secondary)] mb-4">Освоишь Linux с нуля: командная строка, файловая система, права доступа, bash-скрипты — всё через реальный терминал.</p>
                <div className="flex flex-wrap gap-1.5 mb-5">
                  {['Командная строка', 'Файловая система', 'Bash-скрипты', 'Права доступа'].map((s) => (
                    <span key={s} className="text-[11px] px-2 py-0.5 rounded-md font-medium bg-[#27272a] text-[#a1a1aa] border border-[#27272a]">{s}</span>
                  ))}
                </div>
                <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all group-hover:gap-3" style={{ background: 'var(--btn-gradient)' }}>
                  Начать обучение
                  <svg className="w-4 h-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </div>
              </div>
            </Link>
          ) : (
            <div className="rounded-2xl forge-panel p-5 text-center text-sm text-[var(--text-secondary)]">Загрузка пути...</div>
          )}
        </section>

        {/* Шаг 2 — что ждёт дальше */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <span className="cabinet-step-index cabinet-step-index--muted">2</span>
            <h2 className="forge-section-heading">Что будет дальше?</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { icon: 'M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5m4.75-11.396c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19 14.5M14.25 3.104c.251.023.501.05.75.082M5 14.5l-.94 2.06a2.25 2.25 0 001.804 3.178 48.04 48.04 0 0012.272 0 2.25 2.25 0 001.804-3.178L19 14.5', color: '#a1a1aa', label: 'Middle', desc: 'Docker, сети, Ansible' },
              { icon: 'M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5m4.75-11.396c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19 14.5M14.25 3.104c.251.023.501.05.75.082M5 14.5l-.94 2.06a2.25 2.25 0 001.804 3.178 48.04 48.04 0 0012.272 0 2.25 2.25 0 001.804-3.178L19 14.5', color: '#a1a1aa', label: 'Senior', desc: 'Kubernetes, CI/CD, SRE' },
              { icon: 'M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z', color: '#a1a1aa', label: 'Специализации', desc: 'DevOps, Кибербезопасность' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl forge-panel p-4 opacity-60">
                <div className="flex items-center gap-2 mb-1.5">
                  <div className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${item.color}18` }}>
                    <svg className="w-3.5 h-3.5" style={{ color: item.color }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                    </svg>
                  </div>
                  <span className="text-xs font-bold text-[var(--text-primary)]">{item.label}</span>
                  <span className="ml-auto text-[9px] px-1.5 py-0.5 rounded-md border border-[var(--glass-border)] text-[var(--text-secondary)]">Позже</span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Инструменты — компактно */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <span className="cabinet-step-index cabinet-step-index--muted">3</span>
            <h2 className="forge-section-heading">Инструменты для практики</h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { to: '/terminal', color: '#a1a1aa', icon: 'M6.75 7.5l3 2.25-3 2.25m4.5 0h3m-9 8.25h13.5A2.25 2.25 0 0021 18V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v12a2.25 2.25 0 002.25 2.25z', name: 'Терминал', desc: 'Свободная песочница' },
              { to: '/exercises', color: '#a1a1aa', icon: 'M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5', name: 'Упражнения', desc: 'Команды bash' },
              { to: '/flashcards', color: '#a1a1aa', icon: 'M6.429 9.75L2.25 12l4.179 2.25m0-4.5l5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L12 12.75 6.429 9.75M17.571 14.25l4.179 2.25L12 21.75 2.25 16.5l4.179-2.25', name: 'Карточки', desc: 'Запоминание' },
              { to: '/commands', color: '#a1a1aa', icon: 'M6.75 7.5l3 2.25-3 2.25m4.5 0h3m-9 8.25h13.5A2.25 2.25 0 0021 18V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v12a2.25 2.25 0 002.25 2.25z', name: 'Команды', desc: 'Тренажёр' },
            ].map((tool) => (
              <Link key={tool.to} to={tool.to} className="rounded-xl forge-panel p-3.5 hover:ring-1 hover:ring-white/10 transition-all group flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${tool.color}18` }}>
                  <svg className="w-4 h-4" style={{ color: tool.color }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d={tool.icon} />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--icon-accent)] transition-colors">{tool.name}</div>
                  <div className="text-[10px] text-[var(--text-secondary)]">{tool.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto space-y-5 min-w-0 overflow-x-clip">

      {/* Верхний ряд: hero + серия дней — одна высота */}
      <div className="cabinet-top-grid cabinet-top-grid--float">
      <div className="cabinet-hero-wrap h-full min-h-0">
        <div className="cabinet-hero__ambient" aria-hidden>
          <span className="cabinet-hero__blob cabinet-hero__blob--top" />
          <span className="cabinet-hero__blob cabinet-hero__blob--bottom" />
        </div>
      <motion.section
        className="p-6 lg:p-7 cabinet-hero cabinet-hero--float h-full min-h-0"
        initial={reduceMotion ? false : { opacity: 0, y: 18, filter: 'blur(10px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.04 }}
      >
        <span className="cabinet-hero__glass-edge" aria-hidden />
        <span className="cabinet-hero__sheen" aria-hidden />
        <div className="relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex-1 min-w-0">
              <p className="forge-eyebrow mb-1">Личный кабинет</p>
              <h1 className="forge-heading-md forge-display mb-1">Привет, {displayName}!</h1>
              <p className="text-sm text-[var(--text-secondary)] mb-1">
                {levelInfo.isMaxLevel
                  ? 'Вы достигли уровня Expert'
                  : currentPath
                    ? `Вы на уровне ${levelInfo.label} · ${levelInfo.percent}% до ${levelInfo.nextLabel}`
                    : `Уровень ${levelInfo.label} · продолжайте обучение`}
              </p>
              <p className="text-sm text-[var(--text-secondary)] mb-3">
                Подсказка. С чего начать? Начните с блока «Мой старт» ниже
              </p>
              {/* Прогресс уровня */}
              <div className="flex items-center gap-3 mb-3">
                <span className="text-xs font-bold text-[var(--text-secondary)]">{levelInfo.label}</span>
                <div className="flex-1 h-2 rounded-full overflow-hidden max-w-xs" style={{ backgroundColor: 'var(--track-bg)' }}>
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${levelInfo.percent}%`, background: 'linear-gradient(90deg, var(--chart-accent-1), var(--chart-accent-2))' }} />
                </div>
                <span className="text-xs font-bold text-[var(--text-secondary)]">{levelInfo.isMaxLevel ? 'Expert' : levelInfo.nextLabel}</span>
                {!levelInfo.isMaxLevel && (
                  <span className="forge-num forge-num--xs text-[var(--text-secondary)] opacity-60">{levelInfo.current}/{levelInfo.max} XP</span>
                )}
              </div>
              {/* Мини-статы */}
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <IconStar className="w-4 h-4 text-[var(--icon-accent)]" />
                  <RollingNumber
                    value={xp}
                    active={animateNumbers}
                    durationMs={1400}
                    className="forge-num--md text-[var(--text-primary)]"
                  />
                  <span className="text-[11px] text-[var(--text-secondary)]">{weeklyXp > 0 ? `+${weeklyXp} за неделю` : 'XP'}</span>
                </div>
                <div className="h-4 w-px bg-[var(--glass-border)]" />
                <Link to="/analytics" className="text-[11px] font-semibold text-[var(--icon-accent)] hover:opacity-90 transition-opacity flex items-center gap-1">
                  Полная статистика →
                </Link>
              </div>
            </div>
            {/* Главная кнопка */}
            {(() => {
              const recommendedPath = paths.find((p) => p.level === levelInfo.label.toLowerCase()) || currentPath
              if (!recommendedPath) return null
              return (
                <Link
                  to={`/paths/${recommendedPath.slug}`}
                  className="shrink-0 self-start inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg"
                  style={{ background: 'var(--btn-gradient)', color: 'var(--btn-text, var(--text-primary))', boxShadow: '0 10px 34px -16px var(--glow-color)' }}
                >
                  Продолжить обучение
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </Link>
              )
            })()}
          </div>
        </div>
      </motion.section>
      </div>

      {dashboard?.streak != null && (
        <div className="rounded-2xl forge-panel p-5 cabinet-streak-panel h-full min-h-0">
          <div className="relative flex flex-col h-full min-h-0">
            <p className="forge-eyebrow mb-1">Статистика</p>
            <div className="flex items-center gap-2 mb-3">
              <IconFlame className="w-4 h-4 text-[var(--icon-accent)]" />
              <h3 className="forge-section-heading">Серия дней</h3>
            </div>
            <div className="flex flex-col gap-3 flex-1 justify-center">
              <div className="cabinet-stat-cell w-full">
                <RollingNumber
                  value={streakCurrent}
                  active={animateNumbers}
                  durationMs={1100}
                  className="forge-num--xl text-[var(--text-primary)]"
                />
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  {streakCurrent === 1 ? 'день' : streakCurrent < 5 ? 'дня' : 'дней'} подряд
                </div>
              </div>
              <div className="h-px w-full bg-[var(--glass-border)]" />
              <div className="cabinet-stat-cell w-full">
                <RollingNumber
                  value={streakLongest}
                  active={animateNumbers}
                  durationMs={1300}
                  className="forge-num--lg text-[var(--text-secondary)]"
                />
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">рекорд</div>
              </div>
            </div>
            {streakCurrent > 0 && (
              <div className="mt-3 pt-3 border-t border-[var(--glass-border)]">
                <div className="flex gap-1 justify-center flex-wrap">
                  {Array.from({ length: Math.min(7, streakCurrent) }).map((_, i) => (
                    <div
                      key={i}
                      className="w-2 h-2 rounded-sm"
                      style={{
                        background: 'var(--btn-gradient)',
                        opacity: 0.5 + (i / Math.min(7, streakCurrent)) * 0.5,
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      </div>

      {/* ══════════════════════════════════════════
          МОЙ СТАРТ — подсказки для всех уровней
      ══════════════════════════════════════════ */}
      {(() => {
        const recommendedPath =
          paths.find((p) => p.slug === currentPath?.slug) ||
          paths.find((p) => p.level === levelInfo.label.toLowerCase()) ||
          paths.find((p) => p.level === 'junior')
        const pathProgress =
          recommendedPath && currentPath?.slug === recommendedPath.slug
            ? Math.round(currentPath?.progress?.percentage ?? 0)
            : 0
        const dailyDone = Boolean(dailyInfo?.is_completed)
        const pd = dashboard?.production_day

        const steps = [
          {
            step: '1',
            color: 'var(--icon-accent)',
            title: recommendedPath ? recommendedPath.title : 'Junior Admin',
            desc:
              pathProgress > 0
                ? `Продолжите путь · ${pathProgress}% пройдено`
                : 'Начните карьерный путь — модули и задания в терминале',
            to: recommendedPath ? `/paths/${recommendedPath.slug}` : '/paths/linux-junior-admin',
            cta: pathProgress > 0 ? 'Продолжить путь' : 'Начать путь',
            highlight: true,
          },
          {
            step: '2',
            color: 'var(--icon-accent)',
            title: 'Ежедневный вызов',
            desc: dailyDone
              ? 'Сегодня выполнено · новое задание в полночь UTC'
              : `Быстрый XP: +${dailyInfo?.xp_reward ?? 80} за задание дня`,
            to: '/daily',
            cta: dailyDone ? 'Выполнено' : 'Открыть вызов',
            highlight: !dailyDone,
          },
          {
            step: '3',
            color: 'var(--icon-accent)',
            title: 'Симуляция рабочего дня',
            desc: pd?.is_completed
              ? 'Симуляция пройдена · можно повторить'
              : '8 инцидентов за 60 минут — как на работе',
            to: '/production-day',
            cta: pd?.is_completed ? 'Смотреть' : 'Начать симуляцию',
            highlight: false,
          },
          {
            step: '4',
            color: 'var(--icon-accent)',
            title: 'Слабые места',
            desc: 'Инцидент по темам, где вы чаще ошибались — AI подберёт задание',
            to: '/terminal?weak=1',
            cta: 'Тренировать',
            highlight: false,
          },
        ]

        return (
          <section>
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="forge-section-heading">Мой старт</h2>
              <span className="forge-section-meta">Рекомендуемый порядок действий</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {steps.map((item) => (
                <Link
                  key={item.step}
                  to={item.to}
                  className="cabinet-block cabinet-block--interactive cabinet-block--accent-top p-4 group ring-1 ring-[var(--icon-accent)]/20"
                  style={{ '--cabinet-accent': item.color } as React.CSSProperties}
                >
                  <div className="cabinet-block__inner flex items-start gap-3">
                    <span className="cabinet-step-index forge-step-index--lg shrink-0" style={{ '--cabinet-accent': item.color } as React.CSSProperties}>
                      {item.step}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="card-title mb-1 group-hover:text-[var(--icon-accent)] transition-colors leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed mb-2">{item.desc}</p>
                      <span className="text-[11px] font-semibold text-[var(--icon-accent)] inline-flex items-center gap-1">
                        {item.cta}
                        <svg className="w-3 h-3 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                        </svg>
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )
      })()}

      {/* ══════════════════════════════════════════
          ЕЖЕДНЕВНЫЙ ВЫЗОВ
      ══════════════════════════════════════════ */}
      <section>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="forge-section-heading">Задание на сегодня</h2>
          <span className="forge-section-meta">Ежедневная практика</span>
        </div>
        <div
          className="cabinet-block cabinet-block--accent-top cabinet-block--featured p-5 sm:p-6"
          style={{ '--cabinet-accent': 'var(--icon-accent)' } as React.CSSProperties}
        >
          <div className="cabinet-block__inner flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="cabinet-block-icon sm:self-start">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <h3 className="card-title">Ежедневный вызов</h3>
                {dailyInfo?.exists && !dailyInfo.is_completed && dailyInfo.xp_reward && (
                  <span className="forge-num forge-num--xs text-[#a1a1aa] bg-[#27272a] px-2 py-0.5 rounded-md">+{dailyInfo.xp_reward} XP</span>
                )}
                {dailyInfo?.is_completed && (
                  <span className="text-[11px] font-bold text-[#a1a1aa] bg-[#27272a] px-2 py-0.5 rounded-md">✓ Выполнено</span>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)] flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                <span>Практическое задание в терминале ·</span>
                {dailyInfo?.is_completed ? (
                  <span className="text-[#a1a1aa] font-medium">
                    Задание дня обновится в полночь по UTC через{' '}
                    <UtcMidnightCountdownValue className="forge-num forge-num--sm text-[#a1a1aa]" />
                  </span>
                ) : (
                  <span className="text-[#a1a1aa] font-medium">
                    Успей выполнить до конца дня! До обновления:{' '}
                    <UtcMidnightCountdownValue className="forge-num forge-num--sm text-[#a1a1aa]" />
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClaimDaily}
              disabled={dailyClaiming || dailyInfo?.is_completed}
              className="shrink-0 w-full sm:w-auto min-w-[10.5rem] px-8 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
              style={dailyInfo?.is_completed
                ? { backgroundColor: 'var(--glass-bg)', border: '1px solid var(--glass-border)', color: 'var(--text-secondary)' }
                : { background: 'var(--btn-gradient)', color: 'var(--btn-text)' }
              }
            >
              {dailyClaiming ? '...' : dailyInfo?.is_completed ? 'Готово' : 'Начать →'}
            </button>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          ПУТИ ОБУЧЕНИЯ
      ═══════════════════════════════════════════════════════════════ */}
      {paths.length > 0 && (() => {
        const LEVEL_HINTS: Record<string, { desc: string; skills: string[] }> = {
          junior: {
            desc: 'Стартовый уровень: осваиваете Linux с нуля до уверенного пользователя',
            skills: ['Командная строка', 'Файловая система', 'Bash-скрипты', 'Права доступа'],
          },
          middle: {
            desc: 'Средний уровень: администрирование серверов и автоматизация задач',
            skills: ['Сети TCP/IP', 'Docker', 'Ansible', 'Мониторинг'],
          },
          senior: {
            desc: 'Экспертный уровень: production-окружения и DevOps-практики',
            skills: ['Kubernetes', 'CI/CD', 'Terraform', 'SRE / Postmortem'],
          },
          specialization_devops: {
            desc: 'Специализация: полный цикл DevOps — от кода до деплоя',
            skills: ['GitLab CI', 'Helm', 'Prometheus', 'ArgoCD'],
          },
          specialization_troubleshooting: {
            desc: 'Специализация: быстрая диагностика и устранение сбоев',
            skills: ['Анализ логов', 'strace / ltrace', 'tcpdump', 'Postmortem'],
          },
          specialization_cybersecurity: {
            desc: 'Специализация: защита инфраструктуры и реагирование на угрозы',
            skills: ['SELinux / AppArmor', 'Аудит системы', 'IDS / IPS', 'Forensics'],
          },
          specialization_cyberdefense: {
            desc: 'Специализация: защита инфраструктуры, мониторинг сетевых угроз и расследование инцидентов.',
            skills: ['Анализ трафика', 'Мониторинг угроз', 'SIEM / IDS', 'Харденинг'],
          },
          specialization_import: {
            desc: 'Специализация: администрирование Astra Linux и РЕД ОС в контуре импортозамещения.',
            skills: ['Astra Linux', 'РЕД ОС', 'Миграция', 'Сертификация'],
          },
        }

        const careerPaths = paths.filter((p) => ['junior', 'middle', 'senior'].includes(p.level))
        const specPaths = paths.filter((p) => p.level.startsWith('specialization'))
        const userLevel = ((user as any)?.current_level || 'junior').toLowerCase()
        const userXp = xp
        const levelRank: Record<string, number> = { junior: 1, middle: 2, senior: 3 }
        const userLevelRank = levelInfo.rank

        const renderPathCard = (p: LearningPath) => {
          const isActive = currentPath?.slug === p.slug
          const progress = isActive ? Math.round(currentPath?.progress?.percentage ?? 0) : 0
          const pathRank = levelRank[p.level] || 0
          const isCompleted = pathRank > 0 && pathRank < userLevelRank
          const isSpec = p.level.startsWith('specialization')
          const isRecommended =
            !isSpec && pathRank > 0
              ? pathRank === userLevelRank
              : isSpec && currentPath?.slug === p.slug
          const hint = LEVEL_HINTS[p.level]
          const meta = CAREER_PATHS.find((c) => c.slug === p.slug || c.levelKey === p.level)
          return (
            <PathCard
              key={p.slug}
              to={`/paths/${p.slug}`}
              title={p.title}
              description={meta?.description || hint?.desc || p.description || ''}
              badge={meta?.groupLabel || pathLevelLabel(p.level)}
              weeks={p.estimated_weeks ?? meta?.weeks}
              skills={meta?.skills || hint?.skills || []}
              progress={isCompleted ? 100 : progress}
              completed={isCompleted}
              highlight={false}
              accentClass={pathAccentClassFromMeta(p.slug, p.level)}
            />
          )
        }

        const ladderSteps = [
          { rank: 1, label: 'Junior', range: '0–1.5k', color: 'var(--level-junior)' },
          { rank: 2, label: 'Middle', range: '1.5–5k', color: 'var(--level-middle)' },
          { rank: 3, label: 'Senior', range: '5–10k', color: 'var(--level-senior)' },
          { rank: 4, label: 'Expert', range: '10k+', color: 'var(--icon-accent)' },
        ] as const

        const ladderFillPercent = Math.min(100, Math.round((userXp / 10_000) * 100))

        return (
          <div className="cabinet-main-grid">
          <section className="space-y-6 min-w-0">
            {careerPaths.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-w-0">
                  <div className="min-w-0">
                    <h2 className="forge-section-heading">Ваш путь обучения</h2>
                    <p className="text-[11px] text-[var(--text-secondary)] opacity-75 mt-0.5">Junior → Middle → Senior → Expert</p>
                  </div>
                  <span className={`cabinet-path-track__xp-pill shrink-0 ${levelInfo.isMaxLevel ? 'cabinet-path-track__xp-pill--expert' : ''}`}>
                    <span className="forge-num forge-num--xs text-[var(--text-primary)]">{xp}</span>
                    <span>XP</span>
                    <span>· Уровень {levelInfo.label}</span>
                  </span>
                </div>
                <div className="cabinet-block cabinet-path-track">
                  <div className="cabinet-block__inner">
                    <div className="cabinet-path-metro" style={{ '--metro-fill': `${ladderFillPercent}%` } as React.CSSProperties}>
                      <span className="cabinet-path-metro__fill" aria-hidden />
                      {ladderSteps.map((step) => {
                        const done = levelInfo.isMaxLevel ? step.rank < 4 : step.rank < userLevelRank
                        const current = levelInfo.isMaxLevel ? step.rank === 4 : step.rank === userLevelRank
                        const state = done ? 'done' : current ? 'current' : 'upcoming'
                        return (
                          <div
                            key={step.label}
                            className={`cabinet-path-metro__stop cabinet-path-metro__stop--${state}`}
                            style={{ '--metro-color': step.color } as React.CSSProperties}
                          >
                            <span className="cabinet-path-metro__node">{done ? '✓' : step.rank}</span>
                            <span className="cabinet-path-metro__label">{step.label}</span>
                            <span className="cabinet-path-metro__range">{step.range} XP</span>
                          </div>
                        )
                      })}
                    </div>
                    {!levelInfo.isMaxLevel && (
                      <div className="cabinet-path-metro__foot">
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          До {levelInfo.nextLabel}: {levelInfo.current} / {levelInfo.max} XP
                        </span>
                        <span className="forge-num forge-num--xs text-[var(--text-secondary)]">{levelInfo.percent}%</span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="cabinet-paths-grid">
                  {careerPaths.map(renderPathCard)}
                </div>
              </div>
            )}

            {specPaths.length > 0 && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 mb-2 min-w-0">
                  <h2 className="forge-section-heading">Специализации</h2>
                  <span className="forge-section-meta shrink-0">
                    {userLevel === 'senior' || userXp >= 5000 ? 'Доступны' : 'После уровня Middle'}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] opacity-70 mb-3">
                  Углублённые направления: DevOps, Кибербезопасность, Troubleshooting
                </p>
                <div className="cabinet-paths-grid">
                  {specPaths.map(renderPathCard)}
                </div>
              </div>
            )}
          </section>

      <div className="cabinet-rail">
        <div
          className="cabinet-block cabinet-block--accent-top p-5"
          style={{ '--cabinet-accent': 'var(--icon-accent)' } as React.CSSProperties}
        >
          <div className="cabinet-block__inner">
            <p className="forge-eyebrow mb-1">Онбординг</p>
            <h3 className="forge-section-heading mb-4">Как устроено обучение</h3>
            <div className="space-y-3">
              {[
                { step: '1', color: '#a1a1aa', title: 'Откройте карьерный путь', desc: 'В блоке «Мой старт» или кнопкой «Продолжить обучение»' },
                { step: '2', color: '#a1a1aa', title: 'Запустите задание', desc: 'Кликните на сценарий — откроется Linux-терминал в браузере' },
                { step: '3', color: '#a1a1aa', title: 'Выполните и проверьте', desc: 'Нажмите «Проверить» — получите XP и откроется следующий шаг' },
              ].map((item) => (
                <div key={item.step} className="flex gap-3">
                  <span className="cabinet-step-index shrink-0" style={{ '--cabinet-accent': item.color } as React.CSSProperties}>
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text-primary)] mb-0.5">{item.title}</div>
                    <div className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="cabinet-block p-5" style={{ '--cabinet-accent': 'var(--icon-accent)' } as React.CSSProperties}>
          <div className="cabinet-block__inner">
            <p className="forge-eyebrow mb-1">Подсказки</p>
            <h3 className="forge-section-heading mb-3">Советы</h3>
            <div className="space-y-2">
              {(
                [
                  { Icon: IconFlame, text: 'Заходи каждый день — серия дней подряд даёт бонус XP' },
                  { Icon: IconBolt, text: 'Ежедневный вызов — самый быстрый способ набрать XP' },
                  { Icon: IconBook, text: 'Не знаешь команду? Открой MAN-страницы в разделе Справка' },
                  { Icon: IconTarget, text: 'Проходи Junior → Middle → Senior по порядку' },
                ] as const
              ).map((tip, i) => (
                <div key={i} className="cabinet-tip-row cabinet-rail-tip flex items-start gap-2.5 px-3 py-2.5">
                  <span className="shrink-0 mt-0.5 text-[var(--icon-accent)]">
                    <tip.Icon className="w-4 h-4" />
                  </span>
                  <span className="text-xs text-[var(--text-secondary)] leading-relaxed">{tip.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="cabinet-block cabinet-block--accent-top cabinet-rail-card--tools p-5" style={{ '--cabinet-accent': 'var(--icon-accent)' } as React.CSSProperties}>
          <div className="cabinet-block__inner cabinet-rail-card__inner">
            <p className="forge-eyebrow mb-1">Быстрый доступ</p>
            <h3 className="forge-section-heading mb-3">Инструменты</h3>
            <div className="cabinet-rail-tools-list">
              {[
                { to: '/terminal', color: '#a1a1aa', icon: 'M6.75 7.5l3 2.25-3 2.25m4.5 0h3m-9 8.25h13.5A2.25 2.25 0 0021 18V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v12a2.25 2.25 0 002.25 2.25z', name: 'Терминал', sub: 'Свободная песочница' },
                { to: '/flashcards', color: '#a1a1aa', icon: 'M6.429 9.75L2.25 12l4.179 2.25m0-4.5l5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L12 12.75 6.429 9.75M17.571 14.25l4.179 2.25L12 21.75 2.25 16.5l4.179-2.25', name: 'Карточки', sub: flashcardsDueCount > 0 ? `${flashcardsDueCount} к повторению` : 'Запоминание терминов' },
                { to: '/exercises', color: '#a1a1aa', icon: 'M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5', name: 'Упражнения', sub: 'Практика команд' },
                { to: '/commands', color: '#a1a1aa', icon: 'M6.75 7.5l3 2.25-3 2.25m4.5 0h3m-9 8.25h13.5A2.25 2.25 0 0021 18V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v12a2.25 2.25 0 002.25 2.25z', name: 'Команды Linux', sub: 'Тренажёр' },
                { to: '/man', color: '#a1a1aa', icon: 'M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25', name: 'MAN-справочник', sub: 'Документация команд' },
                { to: '/analytics', color: '#a1a1aa', icon: 'M7.5 14.25v2.25m3-4.5v4.5m3-6.75v6.75m3-9v9M6 20.25h12A2.25 2.25 0 0020.25 18V6A2.25 2.25 0 0018 3.75H6A2.25 2.25 0 003.75 6v12A2.25 2.25 0 006 20.25z', name: 'Мой прогресс', sub: weeklyXp > 0 ? `+${weeklyXp} XP на этой неделе` : 'Графики и статистика' },
              ].map((tool) => (
                <Link
                  key={tool.to}
                  to={tool.to}
                  className="cabinet-rail-tool-row flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all hover:bg-white/[0.05] group"
                >
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${tool.color}18` }}>
                    <svg className="w-3.5 h-3.5 shrink-0" style={{ color: tool.color }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d={tool.icon} />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--icon-accent)] transition-colors">{tool.name}</div>
                    <div className="text-[10px] text-[var(--text-secondary)] opacity-70 leading-snug">{tool.sub}</div>
                  </div>
                  <svg className="w-3 h-3 text-[var(--text-secondary)] opacity-40 group-hover:opacity-80 group-hover:translate-x-0.5 transition-all shrink-0" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
          </div>
        )
      })()}
    </div>
  )
}
