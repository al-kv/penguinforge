import type React from 'react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { motion } from 'motion/react'
import { dailyApi, sandboxApi, type DailyChallenge } from '../services/api'
import Spinner from '../components/Common/Spinner'
import { toast } from '../store/toastStore'
import { useAuthStore } from '../store/authStore'
import { IconBolt, IconArrowRight } from '../components/Common/ForgeIcons'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import SandboxModal from '../components/SandboxModal'
import TaskDescription from '../components/TaskDescription'

function useUtcMidnightCountdown(): string {
  const [timeLeft, setTimeLeft] = useState('')

  useEffect(() => {
    const tick = () => {
      const now = new Date()
      const utcNow = now.getTime() + now.getTimezoneOffset() * 60000
      const tomorrow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1))
      const diff = tomorrow.getTime() - utcNow
      if (diff <= 0) {
        setTimeLeft('00:00:00')
        return
      }
      const h = Math.floor(diff / 3600000)
      const m = Math.floor((diff % 3600000) / 60000)
      const s = Math.floor((diff % 60000) / 1000)
      setTimeLeft(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`)
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [])

  return timeLeft
}

const TYPE_LABELS: Record<DailyChallenge['type'], string> = {
  lab: 'Лаборатория',
  chaos: 'Инцидент',
  exercise: 'Упражнение',
}

export default function Daily(): React.ReactElement | null {
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const navigate = useNavigate()
  const countdown = useUtcMidnightCountdown()

  const [challenge, setChallenge] = useState<DailyChallenge | null>(null)
  const [challengeInfo, setChallengeInfo] = useState<{ title: string; description: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeLaunch, setActiveLaunch] = useState<{
    type: 'lab' | 'chaos'
    name: string
    title: string
    description?: string
  } | null>(null)

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Ежедневный вызов</h1>
        <p className="app-shell-subtitle">Одно задание в сутки</p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  useEffect(() => {
    dailyApi
      .get()
      .then(async (data) => {
        setChallenge(data)
        if (data.type === 'exercise') {
          navigate(`/exercises/${encodeURIComponent(data.item_id)}?daily=${encodeURIComponent(data.id)}`, { replace: true })
          return
        }

        let description = ''
        let title = data.item_id

        if (data.type === 'lab') {
          const labs = await sandboxApi.getLabs()
          const lab = labs.find((l) => l.id === data.item_id)
          if (lab) {
            title = lab.title
            description = lab.description || ''
          }
        } else if (data.type === 'chaos') {
          const chaos = await sandboxApi.getChaos()
          const scenario = chaos.find((c) => c.id === data.item_id)
          if (scenario) {
            title = scenario.title
            description = scenario.description || ''
          }
        }

        setChallengeInfo({ title, description })
        setLoading(false)
      })
      .catch((err) => {
        const msg = err?.response?.data?.error || err?.response?.data?.message || 'Не удалось загрузить задание'
        toast().error(msg)
        navigate('/learning', { replace: true })
      })
  }, [navigate])

  const handleStartChallenge = async () => {
    if (!challenge) return

    try {
      let description = ''
      let scenarioId = challenge.item_id
      let scenarioTitle = 'Ежедневный вызов'

      if (challenge.type === 'lab') {
        const labs = await sandboxApi.getLabs()
        const lab = labs.find((l) => l.id === challenge.item_id)
        if (lab) {
          description = lab.description || ''
          scenarioId = lab.id
          scenarioTitle = lab.title
        }
      } else if (challenge.type === 'chaos') {
        const chaos = await sandboxApi.getChaos()
        const scenario = chaos.find((c) => c.id === challenge.item_id)
        if (scenario) {
          description = scenario.description || ''
          scenarioId = scenario.id
          scenarioTitle = scenario.title
        }
      }

      setActiveLaunch({
        type: challenge.type === 'chaos' ? 'chaos' : 'lab',
        name: scenarioId,
        title: scenarioTitle,
        description,
      })
    } catch (error: unknown) {
      const err = error as { response?: { status?: number; data?: { error?: string; message?: string } } }
      const errorMsg = err?.response?.data?.error || err?.response?.data?.message || 'Не удалось запустить задание'
      if (err?.response?.status === 404) {
        toast().error('Песочница недоступна на сервере.')
      } else {
        toast().error(errorMsg)
      }
    }
  }

  if (activeLaunch) {
    return (
      <SandboxModal
        type={activeLaunch.type}
        scenarioName={activeLaunch.name}
        scenarioTitle={activeLaunch.title}
        scenarioDescription={activeLaunch.description}
        trackPathProgress={false}
        onClose={() => setActiveLaunch(null)}
        onCheckSuccess={async (result) => {
          try {
            if (challenge) {
              const completeRes = await dailyApi.complete(challenge.id)
              toast().success(`Вызов выполнен! +${completeRes.xp_earned} XP · Стрик ${completeRes.current_streak} дн.`)
            }
          } catch {
            toast().success(`Вызов выполнен! +${result.xp_earned} XP`)
          }
          useAuthStore.getState().refreshMe?.().catch(() => {})
          setTimeout(() => setActiveLaunch(null), 4000)
        }}
      />
    )
  }

  if (loading || !challenge) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <Spinner size="md" />
        <span className="text-sm text-[var(--text-secondary)]">Загружаем задание дня…</span>
      </div>
    )
  }

  const typeLabel = TYPE_LABELS[challenge.type]

  return (
    <motion.div
      className="max-w-4xl mx-auto space-y-5"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <section className="forge-panel relative overflow-hidden p-6 sm:p-8">
        <div className="absolute top-0 left-0 right-0 h-1" style={{ backgroundImage: 'var(--btn-gradient)' }} />
        <div className="absolute -top-20 -right-16 w-56 h-56 rounded-full blur-3xl opacity-30 pointer-events-none" style={{ background: 'var(--glow-color)' }} />

        <div className="relative flex flex-col sm:flex-row sm:items-start gap-6">
          <div className="forge-emblem h-14 w-14 shrink-0 flex items-center justify-center text-[var(--icon-accent)]">
            <IconBolt className="w-7 h-7" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="forge-badge">{typeLabel}</span>
              {challenge.xp_reward > 0 && (
                <span className="forge-badge forge-badge--success">+{challenge.xp_reward} XP</span>
              )}
              {challenge.is_completed && <span className="forge-badge forge-badge--success">Выполнено</span>}
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-1">
              {challengeInfo?.title || 'Задание дня'}
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Реальный терминал · до конца суток (UTC) осталось{' '}
              <span className="forge-num forge-num--sm text-[var(--icon-accent)]">{countdown || '--:--:--'}</span>
            </p>
          </div>
        </div>

        {challengeInfo?.description ? (
          <div className="relative mt-6 forge-card-static p-5">
            <TaskDescription text={challengeInfo.description} fallbackTitle={challengeInfo.title} />
          </div>
        ) : null}

        <div className="relative mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label: 'Время', value: '1 час', hint: 'на сессию в песочнице' },
            { label: 'Проверка', value: 'check-task', hint: 'автоматически в VM' },
            { label: 'Награда', value: `+${challenge.xp_reward} XP`, hint: 'и дни стрика' },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-[var(--glass-border)] bg-white/[0.03] p-4">
              <div className="forge-filter-label">{item.label}</div>
              <div className="mt-1 font-semibold text-[var(--text-primary)]">{item.value}</div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1">{item.hint}</div>
            </div>
          ))}
        </div>

        <div className="relative mt-8 flex flex-wrap items-center gap-3">
          {!challenge.is_completed ? (
            <button type="button" onClick={handleStartChallenge} className="forge-btn-primary">
              {challenge.type === 'chaos' ? 'Открыть инцидент' : 'Открыть в лаборатории'}
              <IconArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <p className="text-sm text-[var(--status-ok)]">Сегодняшний вызов уже закрыт. Новый — после полуночи UTC.</p>
          )}
          <Link to="/learning" className="forge-btn-secondary text-sm">
            В кабинет
          </Link>
        </div>
      </section>
    </motion.div>
  )
}
