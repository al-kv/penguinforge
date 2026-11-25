import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useOutletContext } from 'react-router-dom'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import Spinner from '../components/Common/Spinner'
import { IconBolt, IconStar, IconTarget, IconArrowRight } from '../components/Common/ForgeIcons'
import { generatorApi, GeneratorPrimitivesUnavailableError, type GeneratorCreateResponse, type GeneratorLevel, type GeneratorPrimitive } from '../services/api'
import { toast } from '../store/toastStore'
import { buildGeneratorCreateBody, formatGeneratorApiError, levelLabel, levelStageExpectation, parseScenarioTasks, stageCountMatchesLevel } from '../utils/generator'
import { useGeneratorRateLimit } from '../hooks/useGeneratorRateLimit'
import SandboxModal from '../components/SandboxModal'

type LevelMeta = {
  id: GeneratorLevel
  title: string
  subtitle: string
  Icon: typeof IconTarget
}

const LEVELS: LevelMeta[] = [
  { id: 'junior', title: 'Junior', subtitle: '1 проблема · базовые инциденты', Icon: IconTarget },
  { id: 'middle', title: 'Middle', subtitle: '2–3 связанные проблемы', Icon: IconBolt },
  { id: 'senior', title: 'Senior', subtitle: '4–5 комплексных инцидентов', Icon: IconStar },
]

type GenPhase = 'idle' | 'creating'

export default function ScenarioGeneratorMain(): React.ReactElement {
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()

  const [primitives, setPrimitives] = useState<GeneratorPrimitive[]>([])
  const [primitivesLoading, setPrimitivesLoading] = useState(true)
  const [primitivesError, setPrimitivesError] = useState('')
  const [primitivesUnavailable, setPrimitivesUnavailable] = useState(false)

  const [level, setLevel] = useState<GeneratorLevel>('junior')
  const [themes, setThemes] = useState<string[]>([])
  const [phase, setPhase] = useState<GenPhase>('idle')
  const [result, setResult] = useState<GeneratorCreateResponse | null>(null)
  const [genError, setGenError] = useState('')
  const [genHint, setGenHint] = useState('')
  const [openTasks, setOpenTasks] = useState<Record<number, boolean>>({})
  const inflightRef = useRef(false)
  const { isRateLimited, secondsLeft, startCooldown } = useGeneratorRateLimit(60)
  const [sandboxOpen, setSandboxOpen] = useState(false)

  const tasks = useMemo(() => (result ? parseScenarioTasks(result.description) : []), [result])
  const stageMismatch = Boolean(result && tasks.length > 0 && !stageCountMatchesLevel(level, tasks.length))
  const stageExpectation = levelStageExpectation(level)

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Конструктор сценариев</h1>
        <p className="app-shell-subtitle">Уровень и темы → описание сценария для практики</p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  useEffect(() => {
    generatorApi
      .getPrimitives()
      .then((data) => setPrimitives(Array.isArray(data) ? data : []))
      .catch((err: any) => {
        if (err instanceof GeneratorPrimitivesUnavailableError || err?.response?.status === 404) {
          setPrimitives([])
          setPrimitivesUnavailable(true)
          return
        }
        const status = err?.response?.status
        if (status === 401) {
          setPrimitivesError('Нужна авторизация. Войдите в аккаунт и обновите страницу.')
          return
        }
        setPrimitivesError('Не удалось загрузить примитивы. Проверьте доступ к API и авторизацию.')
      })
      .finally(() => setPrimitivesLoading(false))
  }, [])

  const selectLevel = (next: GeneratorLevel) => {
    setLevel(next)
    setResult(null)
    setGenHint('')
  }

  const handleGenerate = useCallback(async () => {
    if (isRateLimited || inflightRef.current) return
    inflightRef.current = true
    setGenError('')
    setGenHint('')
    setResult(null)
    setPhase('creating')
    try {
      const built = buildGeneratorCreateBody(level, {
        validate: false,
        primitives: primitivesUnavailable ? undefined : primitives,
      })
      if (built.hint) setGenHint(built.hint)
      const data = await generatorApi.create(built.body)
      setResult(data)
      const parsed = parseScenarioTasks(data.description)
      setOpenTasks(Object.fromEntries(parsed.map((t) => [t.index, t.index === 1])))
      toast().success('Сценарий готов')
    } catch (err: any) {
      const info = formatGeneratorApiError(err)
      setGenError(info.message)
      if (info.isRateLimited) startCooldown()
    } finally {
      setPhase('idle')
      inflightRef.current = false
    }
  }, [level, isRateLimited, startCooldown, primitives, primitivesUnavailable])

  const copyDescription = async () => {
    if (!result?.description) return
    try {
      await navigator.clipboard.writeText(result.description)
      toast().success('Описание скопировано')
    } catch {
      toast().error('Не удалось скопировать')
    }
  }

  const busy = phase !== 'idle'
  const generateDisabled = busy || primitivesLoading || isRateLimited

  return (
    <div className="max-w-7xl mx-auto relative">
      {primitivesError ? <div className="forge-alert forge-alert--error mb-4">{primitivesError}</div> : null}
      {primitivesUnavailable ? (
        <div className="forge-alert forge-alert--ok mb-4 text-sm leading-relaxed">
          Список тем на сервере пока недоступен{' '}
          <span className="forge-mono text-xs">(GET /generator/primitives → 404)</span>.
          Генерация по уровню без выбора тем всё равно доступна.
        </div>
      ) : null}

      <div className="rounded-2xl forge-panel p-5 sm:p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="forge-section-heading">Параметры генерации</h2>
          <button
            type="button"
            disabled={generateDisabled}
            onClick={() => void handleGenerate()}
            className="forge-btn-primary cursor-pointer shrink-0 disabled:opacity-60"
          >
            {busy ? (
              <>
                <Spinner size="sm" />
                Собираем…
              </>
            ) : isRateLimited ? (
              <>Подождите {secondsLeft} с</>
            ) : (
              <>
                Сгенерировать
                <IconArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>

        {genHint ? (
          <div className="forge-alert forge-alert--ok mb-4 text-sm leading-relaxed">{genHint}</div>
        ) : null}

        {isRateLimited ? (
          <div className="forge-alert forge-alert--error mb-4 text-sm">
            Лимит генератора: подождите {secondsLeft} с перед следующим запросом.
          </div>
        ) : null}

        <p className="forge-filter-label mb-3">Уровень сложности</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {LEVELS.map((item, idx) => {
            const active = level === item.id
            return (
              <motion.button
                key={item.id}
                type="button"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                onClick={() => selectLevel(item.id)}
                className={`generator-level-card generator-level-card--${item.id} text-left cursor-pointer ${active ? 'generator-level-card--active' : ''}`}
              >
                <span className="generator-level-card__icon">
                  <item.Icon className="w-6 h-6" />
                </span>
                <span className="generator-level-card__title card-title">{item.title}</span>
                <span className="generator-level-card__sub">{item.subtitle}</span>
              </motion.button>
            )
          })}
        </div>
      </div>

      {genError ? (
        <div className="forge-alert forge-alert--error mb-6 whitespace-pre-wrap text-sm leading-relaxed">
          {genError}
        </div>
      ) : null}

      <AnimatePresence>
        {busy ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-2xl forge-panel p-6 overflow-hidden mb-6"
          >
            <div className="flex items-center gap-4">
              <Spinner size="lg" />
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Собираем сценарий…</p>
                <p className="text-sm text-[var(--text-secondary)] mt-1">Обычно несколько секунд.</p>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {result ? (
          <motion.section
            key="result"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl forge-panel overflow-hidden"
          >
            <div className="px-5 sm:px-6 py-5 border-b flex flex-wrap items-start justify-between gap-4" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg-strong)' }}>
              <div className="min-w-0">
                <h2 className="forge-section-heading">Результат</h2>
                <h3 className="forge-heading-sm mt-2">
                  Сценарий уровня {levelLabel(level)}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {tasks.length > 0 ? `${tasks.length} этап(ов)` : '—'} · ожидалось {stageExpectation}
                </p>
                {result.message ? (
                  <p className="text-xs text-[var(--text-secondary)] mt-1">{result.message}</p>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void copyDescription()}
                  disabled={!result.description}
                  className="forge-btn-secondary cursor-pointer disabled:opacity-60"
                >
                  Скопировать
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!result?.scripts) {
                      toast().error('В этом сценарии нет скриптов для запуска.')
                      return
                    }
                    setSandboxOpen(true)
                  }}
                  disabled={!result.scripts}
                  className="forge-btn-primary cursor-pointer disabled:opacity-60"
                >
                  Запустить
                </button>
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={generateDisabled}
                  className="forge-btn-ghost text-sm cursor-pointer disabled:opacity-60"
                >
                  Ещё вариант
                </button>
              </div>
            </div>

            {stageMismatch ? (
              <div className="forge-alert forge-alert--ok mx-5 sm:mx-6 mt-4 text-sm leading-relaxed">
                Сервер вернул {tasks.length} этап(ов), для {levelLabel(level)} ожидалось {stageExpectation}.
                {' '}Нажмите «Ещё вариант» или смените уровень/темы.
              </div>
            ) : null}

            <div className="p-5 sm:p-6 space-y-3">
              {tasks.map((task) => {
                const open = openTasks[task.index] ?? false
                return (
                  <div key={task.index} className="rounded-xl border overflow-hidden" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'rgba(0,0,0,0.12)' }}>
                    <button
                      type="button"
                      className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer hover:bg-white/[0.03] transition-colors"
                      onClick={() => setOpenTasks((p) => ({ ...p, [task.index]: !open }))}
                    >
                      <span className="forge-mono text-xs text-[var(--icon-accent)]">{String(task.index).padStart(2, '0')}</span>
                      <span className="font-semibold text-[var(--text-primary)] flex-1 text-sm">{task.title}</span>
                      <svg
                        className={`w-4 h-4 text-[var(--text-secondary)] transition-transform shrink-0 ${open ? 'rotate-180' : ''}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden
                      >
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </button>
                    <AnimatePresence initial={false}>
                      {open ? (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <p className="px-4 pb-4 text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap border-t" style={{ borderColor: 'var(--glass-border)' }}>
                            {task.body || '—'}
                          </p>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>

      {sandboxOpen && result?.scripts && (
        <SandboxModal
          type="rws"
          scenarioName="generated-scenario"
          scenarioTitle="Сгенерированный сценарий"
          scenarioDescription={result.description}
          customData={{ scripts: result.scripts, sandbox_type: result.sandbox_type }}
          onClose={() => setSandboxOpen(false)}
        />
      )}
    </div>
  )
}
