import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import { pathsApi, sandboxApi, type PathDetails } from '../services/api'
import Spinner from '../components/Common/Spinner'
import { toast } from '../store/toastStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import { pathAccentClassFromMeta, pathLevelLabel } from '../utils/forgeZones'
import SandboxModal from '../components/SandboxModal'
import { useAuthStore } from '../store/authStore'

type ItemType = 'lab' | 'chaos'

function scenarioId(s: string | { id: string; title: string }): string {
  return typeof s === 'string' ? s : s.id
}

function scenarioTitle(s: string | { id: string; title: string }): string {
  return typeof s === 'string' ? s : s.title
}

function scenarioCompleted(progress: PathDetails['user_progress'], type: ItemType, name: string): boolean {
  const items = progress?.completed_items || {}
  return Boolean(items[`${type}:${name}`])
}

function buildScenarioSequence(modules: PathDetails['modules']): Array<{ type: ItemType; id: string; title: string }> {
  const seq: Array<{ type: ItemType; id: string; title: string }> = []
  for (const mod of [...(modules || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    for (const s of mod.content?.lab_scenarios || []) {
      seq.push({ type: 'lab', id: scenarioId(s), title: scenarioTitle(s) })
    }
    for (const s of mod.content?.chaos_scenarios || []) {
      seq.push({ type: 'chaos', id: scenarioId(s), title: scenarioTitle(s) })
    }
  }
  return seq
}

/** Следующее задание в карьерном пути по порядку модулей. */
function findNextScenario(
  pathData: PathDetails,
  afterScenarioId?: string,
): { type: ItemType; id: string; title: string } | null {
  const seq = buildScenarioSequence(pathData.modules)
  const progress = pathData.user_progress

  if (afterScenarioId) {
    const idx = seq.findIndex((s) => s.id === afterScenarioId)
    if (idx >= 0) {
      // Только что выполнили idx — идём к следующему в очереди, не к тому же.
      for (let i = idx + 1; i < seq.length; i++) {
        if (!scenarioCompleted(progress, seq[i].type, seq[i].id)) return seq[i]
      }
      return null
    }
  }

  for (const s of seq) {
    if (!scenarioCompleted(progress, s.type, s.id)) return s
  }
  return null
}

async function reloadPathWithRetry(
  slug: string,
  expectKey?: string,
  attempts = 3,
): Promise<PathDetails | null> {
  for (let i = 0; i < attempts; i++) {
    const res = await pathsApi.detail(slug)
    if (!res?.path?.title) return null
    if (!expectKey || res.user_progress?.completed_items?.[expectKey]) return res
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, 400))
  }
  return pathsApi.detail(slug).then((r) => (r?.path?.title ? r : null))
}

export default function PathDetail(): React.ReactElement {
  const { slug = '' } = useParams<{ slug: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()

  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<PathDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [nextLoading, setNextLoading] = useState(false)
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set())
  const [activeLaunch, setActiveLaunch] = useState<{ type: ItemType; name: string; title?: string; description?: string } | null>(null)
  // name = UUID для API, title = человекочитаемое название
  
  // Загрузить описание сценария
  const loadScenarioDescription = useCallback(async (type: ItemType, scenarioId: string, title: string) => {
    try {
      let description = ''
      if (type === 'lab') {
        const labs = await sandboxApi.getLabs()
        const lab = labs.find(l => l.id === scenarioId)
        description = lab?.description || ''
      } else if (type === 'chaos') {
        const chaos = await sandboxApi.getChaos()
        const scenario = chaos.find(c => c.id === scenarioId)
        description = scenario?.description || ''
      }
      
      // Если не нашли в обычных лабах, ищем в Blue Team (Кибербезопасность)
      if (!description) {
        const blueTeamThemes = await sandboxApi.getBlueTeam()
        for (const theme of blueTeamThemes) {
          const match = theme.scenarios.find((s: any) => s.id === scenarioId)
          if (match) {
            description = (match as any).description || ''
            break
          }
        }
      }
      
      return description
    } catch (err) {
      console.warn(`Не удалось загрузить описание для ${type}:${scenarioId}`, err)
      return ''
    }
  }, [])

  useEffect(() => {
    setExpandedModules(new Set())
    setActiveLaunch(null) // <--- ВОТ ЭТА СТРОКА
  }, [slug])
  const continuePendingRef = useRef(false)

  useEffect(() => {
    if (searchParams.get('continue') !== '1') return
    continuePendingRef.current = true
    setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  const load = useCallback(async (): Promise<PathDetails | null> => {
    if (!slug) return null
    setLoading(true)
    setError(null)
    try {
      console.log('[PathDetail] Loading path details for:', slug)
      const res = await pathsApi.detail(slug)
      console.log('[PathDetail] Received path data:', JSON.stringify(res, null, 2))
      if (res?.path?.title) {
        setData(res)
        return res
      }
      setError('Путь обучения не найден.')
      return null
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.response?.data?.error || err?.response?.data?.detail || 'Не удалось загрузить путь обучения'
      setError(msg)
      toast().error(msg)
      return null
    } finally {
      setLoading(false)
    }
  }, [slug])

  const openNextTask = useCallback(async (pathData: PathDetails, afterScenarioId?: string) => {
    if (!slug) return

    const next = findNextScenario(pathData, afterScenarioId)
    if (next) {
      const description = await loadScenarioDescription(next.type, next.id, next.title)
      setActiveLaunch({ type: next.type, name: next.id, title: next.title, description })
      return
    }

    // Локально lab/chaos закончились — спрашиваем бэкенд (упражнения или «путь пройден»)
    const apiNext = await pathsApi.next(slug)
    if (!apiNext?.next?.id) {
      toast().info(apiNext?.message || 'Путь уже пройден')
      return
    }
    const t = apiNext.next.type
    if (!t) {
      toast().info(apiNext?.message || 'Путь уже пройден')
      return
    }
    if (t === 'exercise') {
      navigate(`/exercises/${encodeURIComponent(apiNext.next.id)}?path=${encodeURIComponent(slug)}`)
      return
    }
    if (afterScenarioId && apiNext.next.id === afterScenarioId) {
      toast().info('Следующее задание пока не определено. Нажмите «Продолжить» ещё раз.')
      return
    }
    const description = apiNext.next.description || ''
    setActiveLaunch({
      type: t === 'chaos' ? 'chaos' : 'lab',
      name: apiNext.next.id,
      title: apiNext.next.name,
      description,
    })
  }, [slug, navigate, loadScenarioDescription])

  const handleContinue = useCallback(async () => {
    if (!slug || nextLoading) return
    setNextLoading(true)
    try {
      const fresh = await pathsApi.detail(slug)
      if (!fresh?.path?.title) {
        toast().error('Не удалось загрузить путь обучения')
        return
      }
      setData(fresh)
      await openNextTask(fresh)
    } catch {
      toast().error('Не удалось получить следующее задание')
    } finally {
      setNextLoading(false)
    }
  }, [slug, nextLoading, openNextTask])

  useEffect(() => {
    if (!continuePendingRef.current || !data || loading || nextLoading) return
    continuePendingRef.current = false
    void handleContinue()
  }, [data, loading, nextLoading, handleContinue])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">{data?.path?.title || 'Путь обучения'}</h1>
        {data?.path?.description && (
          <p className="app-shell-subtitle max-w-2xl">{data.path.description}</p>
        )}
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft, data?.path?.title, data?.path?.description])

  function toggleModule(id: string) {
    setExpandedModules((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  if (loading) {
    return (
      <div className="max-w-7xl flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="rounded-2xl landing-panel p-8 text-center">
          <div className="text-4xl mb-4">📋</div>
          <h2 className="text-lg font-bold text-[var(--text-primary)] mb-2">
            {error || 'Путь не найден'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mb-6 max-w-md mx-auto">
            {error
              ? 'Попробуйте обновить страницу или вернуться в личный кабинет.'
              : 'Этот путь обучения пока недоступен или не существует.'}
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link to="/learning" className="landing-btn rounded-xl px-5 py-2.5 text-sm font-semibold">
              ← Личный кабинет
            </Link>
            <button type="button" onClick={load} className="landing-btn rounded-xl px-5 py-2.5 text-sm font-semibold">
              Обновить
            </button>
          </div>
        </div>
      </div>
    )
  }

  const percentage = Math.round(data.user_progress?.percentage ?? 0)
  const completedSet = new Set(data.user_progress?.completed_modules || [])
  const accentClass = pathAccentClassFromMeta(slug, data.path.level)

  if (activeLaunch) {
    return (
      <SandboxModal
        type={activeLaunch.type}
        scenarioName={activeLaunch.name}
        scenarioTitle={activeLaunch.title || activeLaunch.name}
        scenarioDescription={activeLaunch.description}
        pathSlug={slug}
        onClose={() => setActiveLaunch(null)}
        onCheckSuccess={async (result) => {
          const completedType = activeLaunch.type
          const completedTaskId = activeLaunch.name
          const completedKey = `${completedType}:${completedTaskId}`
          console.log('[PathDetail] Task completed!', {
            xp_earned: result.xp_earned,
            success: result.success,
            path: slug,
            task: completedKey,
          })
          try {
            useAuthStore.getState().refreshMe?.().catch(() => {})

            setActiveLaunch(null)

            const fresh = await reloadPathWithRetry(slug, completedKey)
            if (!fresh?.path?.title) {
              toast().error('Не удалось обновить прогресс пути')
              return
            }
            setData(fresh)
            toast().success(`Задание выполнено! +${result.xp_earned} XP`)

            console.log('[PathDetail] Opening next task after completion...')
            await openNextTask(fresh, completedTaskId)
          } catch (err) {
            console.error('[PathDetail] Failed to load next task:', err)
            toast().error('Задание выполнено, но не удалось открыть следующее')
          }
        }}
      />
    )
  }

  return (
    <div className={`max-w-4xl mx-auto ${accentClass}`}>
      {/* Hero */}
      <div className="rounded-2xl landing-panel p-6 mb-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 forge-path-hero-bar" />

        <div className="flex items-center gap-3 mb-4">
          <span className="forge-path-badge">
            {pathLevelLabel(data.path.level)}
          </span>
          {data.path.estimated_weeks != null && (
            <span className="text-[11px] text-[var(--text-secondary)] opacity-60">≈ {data.path.estimated_weeks} нед.</span>
          )}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            {data.path.description && (
              <p className="text-sm text-[var(--text-secondary)] max-w-lg">{data.path.description}</p>
            )}
            <p className="text-xs text-[var(--text-secondary)] opacity-70 mt-2 flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              На выполнение отведён 1 час. Не волнуйтесь, если не уложитесь — задание можно начать заново.
            </p>
          </div>
          <button
            type="button"
            onClick={handleContinue}
            disabled={nextLoading}
            className="group relative overflow-hidden px-6 py-2.5 rounded-full text-sm font-bold text-white ring-1 ring-white/15 transition-all active:scale-[0.98] disabled:opacity-50 shrink-0 forge-path-btn-primary"
          >
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 to-white/10 opacity-0 transition-opacity group-hover:opacity-100" />
            <span className="relative">{nextLoading ? '...' : 'Продолжить обучение'}</span>
          </button>
        </div>
        
        {/* Информация о загрузке следующего задания */}
        {nextLoading && (
          <div className="mt-4 p-3 rounded-lg border" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}>
            <p className="text-xs text-[var(--text-secondary)]">Загрузка следующего задания...</p>
          </div>
        )}

        {/* Progress */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--track-bg)', border: '1px solid var(--track-border)' }}>
            <div className="h-full rounded-full transition-all duration-500 forge-path-progress-fill" style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }} />
          </div>
          <span className="forge-num forge-num--sm text-[var(--text-primary)]">{percentage}%</span>
        </div>
      </div>

      {/* Modules timeline */}
      <p className="text-xs text-[var(--text-secondary)] opacity-70 mb-3 flex items-center gap-1.5">
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        Проходите модули по порядку или в удобном темпе. Прогресс сохраняется автоматически.
      </p>
      {data.modules.length === 0 ? (
        <div className="rounded-2xl landing-panel p-6 text-center text-[var(--text-secondary)]">
          В этом пути пока нет модулей.
        </div>
      ) : (
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-[19px] top-4 bottom-4 w-px" style={{ backgroundColor: 'var(--glass-border)' }} />

          <div className="space-y-0">
            {[...data.modules]
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
              .map((mod, idx) => {
                const labs = mod.content?.lab_scenarios || []
                const chaos = mod.content?.chaos_scenarios || []
                const total = labs.length + chaos.length
                const doneInModule =
                  labs.filter((s) => scenarioCompleted(data.user_progress, 'lab', scenarioId(s))).length +
                  chaos.filter((s) => scenarioCompleted(data.user_progress, 'chaos', scenarioId(s))).length
                const isModuleDone = completedSet.has(mod.id) || (total > 0 && doneInModule === total)
                const modPercent = total > 0 ? Math.round((doneInModule / total) * 100) : 0

                return (
                  <div key={mod.id} className="relative flex gap-5 pb-6">
                    {/* Timeline node — кликабельный */}
                    <div className="relative z-10 shrink-0 mt-5">
                      <button
                        type="button"
                        onClick={() => toggleModule(mod.id)}
                        title={expandedModules.has(mod.id) ? 'Свернуть' : 'Развернуть'}
                        className={`forge-step-index forge-step-index--lg flex items-center justify-center ring-2 cursor-pointer transition-all duration-200 select-none
                          hover:scale-110 active:scale-95
                          ${isModuleDone
                            ? 'forge-path-node--done'
                            : expandedModules.has(mod.id)
                            ? 'forge-path-node--open scale-105'
                            : idx === 0
                            ? 'ring-white/20 text-[var(--text-primary)] hover:ring-white/40'
                            : 'ring-white/[0.06] text-[var(--text-secondary)] hover:ring-white/20 hover:text-[var(--text-primary)]'
                          }`}
                        style={!isModuleDone && !expandedModules.has(mod.id) ? { backgroundColor: 'var(--glass-bg)' } : undefined}
                      >
                        {isModuleDone ? (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                        ) : (
                          <span className={`transition-transform duration-200 ${expandedModules.has(mod.id) ? 'rotate-0' : ''}`}>
                            {mod.order}
                          </span>
                        )}
                      </button>
                    </div>

                    {/* Card */}
                    <div className="flex-1 rounded-2xl landing-panel min-w-0 overflow-hidden">
                      {/* Заголовок модуля — клик для сворачивания */}
                      <button
                        type="button"
                        onClick={() => toggleModule(mod.id)}
                        className="w-full text-left p-5 flex flex-wrap items-start justify-between gap-2 hover:bg-white/[0.02] transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="text-base font-bold text-[var(--text-primary)] truncate">{mod.title}</h3>
                          {mod.description && (
                            <p className="text-sm text-[var(--text-secondary)] mt-0.5">{mod.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {mod.estimated_hours != null && (
                            <span className="text-[11px] text-[var(--text-secondary)] opacity-60">≈{mod.estimated_hours}ч</span>
                          )}
                          {total > 0 && (
                            <span className="forge-num forge-num--xs" style={{ color: isModuleDone ? 'var(--path-accent)' : 'var(--text-secondary)' }}>
                              {doneInModule}/{total}
                            </span>
                          )}
                          <svg
                            className={`w-4 h-4 text-[var(--text-secondary)] transition-transform duration-200 ${
                              expandedModules.has(mod.id) ? 'rotate-180' : ''
                            }`}
                            fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                          </svg>
                        </div>
                        {/* Mini progress */}
                        {total > 0 && (
                          <div className="w-full h-1 rounded-full overflow-hidden mt-2" style={{ backgroundColor: 'var(--track-bg)' }}>
                            <div className="h-full rounded-full transition-all forge-path-progress-fill" style={{ width: `${modPercent}%` }} />
                          </div>
                        )}
                      </button>

                      {/* Список сценариев — показываем только если раскрыт */}
                      {expandedModules.has(mod.id) && total > 0 && (
                        <div className="px-5 pb-4 border-t border-white/[0.05]">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-3">
                            {labs.map((scenario) => {
                              const id = scenarioId(scenario)
                              const title = scenarioTitle(scenario)
                              const done = scenarioCompleted(data.user_progress, 'lab', id)
                              return (
                                <button
                                  key={`lab:${id}`}
                                  type="button"
                                  onClick={async () => {
                                    const description = await loadScenarioDescription('lab', id, title)
                                    setActiveLaunch({ type: 'lab', name: id, title, description })
                                  }}
                                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 transition-colors hover:bg-white/[0.04] group w-full text-left"
                                >
                                  <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold shrink-0 ${done ? 'forge-scenario-badge--done' : 'forge-scenario-badge--lab'}`}>
                                    {done ? '✓' : '▸'}
                                  </span>
                                  <span className={`text-sm truncate flex-1 ${done ? 'text-[var(--text-secondary)] line-through opacity-60' : 'text-[var(--text-primary)]'}`}>{title}</span>
                                  <span className="text-[9px] uppercase tracking-widest font-bold forge-scenario-tag--lab">lab</span>
                                </button>
                              )
                            })}
                            {chaos.map((scenario) => {
                              const id = scenarioId(scenario)
                              const title = scenarioTitle(scenario)
                              const done = scenarioCompleted(data.user_progress, 'chaos', id)
                              return (
                                <button
                                  key={`chaos:${id}`}
                                  type="button"
                                  onClick={async () => {
                                    const description = await loadScenarioDescription('chaos', id, title)
                                    setActiveLaunch({ type: 'chaos', name: id, title, description })
                                  }}
                                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 transition-colors hover:bg-white/[0.04] group w-full text-left"
                                >
                                  <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold shrink-0 ${done ? 'forge-scenario-badge--done' : 'forge-scenario-badge--chaos'}`}>
                                    {done ? '✓' : '▸'}
                                  </span>
                                  <span className={`text-sm truncate flex-1 ${done ? 'text-[var(--text-secondary)] line-through opacity-60' : 'text-[var(--text-primary)]'}`}>{title}</span>
                                  <span className="text-[9px] uppercase tracking-widest font-bold forge-scenario-tag--chaos">chaos</span>
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
          </div>
        </div>
      )}
    </div>
  )
}
