import type React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useOutletContext } from 'react-router-dom'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import Spinner from '../components/Common/Spinner'
import { IconArrowRight, IconBolt, IconLab, IconStar, IconTarget } from '../components/Common/ForgeIcons'
import { getApiBaseUrl, GeneratorPrimitivesUnavailableError, incidentsApi, type IncidentPrimitive, type IncidentsGenerateResponse, type IncidentsGenerateType } from '../services/api'
import { toast } from '../store/toastStore'
import { useGeneratorRateLimit } from '../hooks/useGeneratorRateLimit'
import { formatGeneratorApiError } from '../utils/generator'
import SandboxModal from '../components/SandboxModal'

type ScenarioStage = { title: string; body: string }
type DifficultyLevel = 'junior' | 'middle' | 'senior'

function parseStages(desc: string): ScenarioStage[] {
  const lines = (desc || '').split(/\r?\n/)
  const stages: ScenarioStage[] = []
  let current: ScenarioStage | null = null
  let preamble = ''

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      if (current) stages.push(current)
      current = { title: trimmed.replace(/^#+\s*/, ''), body: '' }
      continue
    }
    if (current) {
      current.body += (current.body ? '\n' : '') + line
    } else if (trimmed) {
      preamble += (preamble ? '\n' : '') + line
    }
  }
  if (current) stages.push(current)
  if (stages.length === 0 && preamble.trim()) {
    return [{ title: 'Сценарий', body: preamble.trim() }]
  }
  return stages
}

function SandboxTypeBadge({ sandboxType }: { sandboxType: string }): React.ReactElement | null {
  const t = String(sandboxType || '').toLowerCase()
  if (!t) return null
  const label = t === 'k8s' ? 'Kubernetes' : t === 'docker' ? 'Docker' : t
  const hint = t === 'k8s' ? 'Сценарий рассчитан на окружение Kubernetes.' : t === 'docker' ? 'Сценарий рассчитан на окружение Docker.' : `Окружение: ${label}`
  return <span className="forge-chip cursor-default" title={hint}>{label}</span>
}

const motionFade = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
}

const LEVELS: Array<{ id: DifficultyLevel; title: string; subtitle: string; Icon: typeof IconTarget }> = [
  { id: 'junior', title: 'Junior', subtitle: '1 проблема · базовые инциденты', Icon: IconTarget },
  { id: 'middle', title: 'Middle', subtitle: '2–3 связанные проблемы', Icon: IconBolt },
  { id: 'senior', title: 'Senior', subtitle: '4–5 комплексных инцидентов', Icon: IconStar },
]

export default function ScenarioGenerator(): React.ReactElement {
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()

  const [type, setType] = useState<IncidentsGenerateType>('chaos')
  const [level, setLevel] = useState<DifficultyLevel>('junior')
  const [primitives, setPrimitives] = useState<IncidentPrimitive[]>([])
  const [loadingPrimitives, setLoadingPrimitives] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [primitivesUnavailable, setPrimitivesUnavailable] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [generating, setGenerating] = useState(false)
  const [result, setResult] = useState<IncidentsGenerateResponse | null>(null)
  const [genError, setGenError] = useState('')
  const [sandboxOpen, setSandboxOpen] = useState(false)
  const { isRateLimited, secondsLeft, startCooldown } = useGeneratorRateLimit(60)
  const apiBaseUrl = useMemo(() => getApiBaseUrl(), [])

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Инциденты</h1>
        <p className="app-shell-subtitle">Соберите сценарий из тем или сгенерируйте случайный набор</p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  const loadPrimitives = () => {
    setLoadingPrimitives(true)
    setLoadError('')
    setPrimitivesUnavailable(false)
    incidentsApi.getPrimitives()
      .then((data) => setPrimitives(Array.isArray(data) ? data : []))
      .catch((err: any) => {
        if (err instanceof GeneratorPrimitivesUnavailableError || err?.response?.status === 404) {
          setPrimitives([])
          setPrimitivesUnavailable(true)
          return
        }
        const status = err?.response?.status
        if (status === 401) {
          setLoadError('Нужна авторизация. Войдите в аккаунт (email + пароль) и обновите страницу.')
          return
        }
        setLoadError(`Не удалось загрузить темы.\nПроверьте API: GET ${apiBaseUrl}/generator/primitives\nТребуется JWT (Authorization: Bearer).`)
      })
      .finally(() => setLoadingPrimitives(false))
  }

  useEffect(() => {
    loadPrimitives()
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return primitives
    return primitives.filter((p) => {
      const hay = `${p.id} ${p.name} ${p.description} ${(p.themes || []).join(' ')} ${p.level}`.toLowerCase()
      return hay.includes(q)
    })
  }, [primitives, query])

  const primitivesByLevel = useMemo(() => primitives.filter((p) => p.level === level), [primitives, level])
  const filteredByLevel = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = primitivesByLevel
    if (!q) return base
    return base.filter((p) => {
      const hay = `${p.id} ${p.name} ${p.description} ${(p.themes || []).join(' ')} ${p.level}`.toLowerCase()
      return hay.includes(q)
    })
  }, [primitivesByLevel, query])

  const selectedSet = useMemo(() => new Set(selected), [selected])
  const selectedPrimitives = useMemo(() => primitives.filter((p) => selectedSet.has(p.id)), [primitives, selectedSet])
  const stages = useMemo(() => (result?.description ? parseStages(result.description) : []), [result?.description])

  const hintText = selected.length === 0 ? 'Случайный сценарий' : selected.length === 1 ? 'Одиночный сценарий' : 'Комбинированный сценарий'

  const toggle = (id: string) => { setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])) }
  const clear = () => setSelected([])
  const removeSelected = (id: string) => setSelected((prev) => prev.filter((x) => x !== id))

  const generate = async () => {
    if (isRateLimited) return
    setGenError('')
    setResult(null)
    setGenerating(true)
    try {
      const pool = primitivesByLevel.map((p) => p.id)
      const pickOne = () => { if (pool.length === 0) return undefined; return pool[Math.floor(Math.random() * pool.length)] }
      const body = selected.length === 0 ? (pickOne() ? ({ primitive: pickOne() as string, type, validate: false } as const) : ({ type, validate: false } as const)) : selected.length === 1 ? ({ primitive: selected[0], type, validate: false } as const) : ({ primitives: selected, type, validate: false } as const)
      const data = await incidentsApi.generate(body as any)
      setResult(data)
      toast().success('Сценарий готов')
    } catch (err: any) {
      const info = formatGeneratorApiError(err)
      setGenError(info.message)
      if (info.isRateLimited) startCooldown()
      toast().error(info.message)
    } finally {
      setGenerating(false)
    }
  }

  const copyDescription = async () => {
    if (!result?.description) return
    try {
      await navigator.clipboard.writeText(result.description)
      toast().success('Описание скопировано')
    } catch { toast().error('Не удалось скопировать') }
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="incidents-workbench">
        <aside className="incidents-panel forge-panel forge-panel--calm p-6 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="forge-eyebrow">Конструктор</p>
              <p className="incidents-lead mt-1.5">{hintText}</p>
            </div>
            {selected.length > 0 ? (
              <button type="button" onClick={clear} className="forge-btn-ghost text-sm cursor-pointer shrink-0">Сбросить</button>
            ) : null}
          </div>

          <div className="mt-5">
            <p className="forge-filter-label mb-4">Уровень сложности</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {LEVELS.map((item, idx) => {
                const active = level === item.id
                return (
                  <motion.button key={item.id} type="button" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }} onClick={() => setLevel(item.id)} className={`generator-level-card text-left cursor-pointer ${active ? 'generator-level-card--active' : ''}`}>
                    <span className="generator-level-card__icon"><item.Icon className="w-6 h-6" /></span>
                    <span className="generator-level-card__title">{item.title}</span>
                    <span className="generator-level-card__sub">{item.subtitle}</span>
                  </motion.button>
                )
              })}
            </div>
          </div>

          <div className="mt-5 incidents-type-grid">
            <button type="button" onClick={() => setType('chaos')} className={`generator-level-card text-left cursor-pointer ${type === 'chaos' ? 'generator-level-card--active' : ''}`}>
              <span className="generator-level-card__icon"><IconBolt className="w-5 h-5" /></span>
              <span className="generator-level-card__title">Chaos</span>
              <span className="generator-level-card__sub">Поломка и восстановление</span>
            </button>
            <button type="button" onClick={() => setType('lab')} className={`generator-level-card text-left cursor-pointer ${type === 'lab' ? 'generator-level-card--active' : ''}`}>
              <span className="generator-level-card__icon"><IconLab className="w-5 h-5" /></span>
              <span className="generator-level-card__title">Lab</span>
              <span className="generator-level-card__sub">Учебная лаборатория</span>
            </button>
          </div>

          {selectedPrimitives.length > 0 ? (
            <div className="mt-5">
              <p className="forge-filter-label">Выбрано · {selectedPrimitives.length}</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {selectedPrimitives.map((p) => (
                  <button key={p.id} type="button" onClick={() => removeSelected(p.id)} className="forge-chip cursor-pointer hover:border-[var(--ring)]" title="Убрать тему">
                    <span className="truncate max-w-[200px]">{p.name}</span>
                    <span className="opacity-50" aria-hidden>×</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {primitivesUnavailable ? (
            <div className="mt-4 forge-alert forge-alert--ok text-sm leading-relaxed">Список тем на сервере пока недоступен. Нажмите «Сгенерировать» без выбора тем.</div>
          ) : null}

          {!primitivesUnavailable ? (
            <>
              <div className="mt-5 incidents-search">
                <svg className="incidents-search__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3-3" strokeLinecap="round" /></svg>
                <input value={query} onChange={(e) => setQuery(e.target.value)} className="forge-input w-full" placeholder="Поиск по темам…" />
              </div>

              <p className="incidents-count mt-3">{loadingPrimitives ? 'Загрузка…' : `${filteredByLevel.length} из ${primitivesByLevel.length} тем · ${level.toUpperCase()}`}</p>

              <div className="mt-2 max-h-[22rem] overflow-y-auto pr-1 custom-scrollbar space-y-1.5">
                {loadError ? (
                  <div className="forge-alert forge-alert--error whitespace-pre-wrap text-base">
                    <div>{loadError}</div>
                    <button type="button" onClick={loadPrimitives} className="mt-3 forge-btn-secondary cursor-pointer">Повторить</button>
                  </div>
                ) : null}
                {loadingPrimitives ? (
                  <div className="flex items-center gap-3 text-[var(--text-secondary)] incidents-lead py-10 justify-center"><Spinner size="sm" /> Загружаем темы…</div>
                ) : filtered.length === 0 ? (
                  <div className="py-10 text-center incidents-lead">Ничего не найдено</div>
                ) : (
                  filteredByLevel.map((p) => {
                    const on = selectedSet.has(p.id)
                    return (
                      <button key={p.id} type="button" onClick={() => toggle(p.id)} className={`forge-filter-item w-full ${on ? 'forge-filter-item--active' : ''}`} title={p.description}>
                        <span className="min-w-0 text-left">
                          <span className="incidents-filter-name truncate font-semibold">
                            {p.description ? (p.description.length > 45 ? p.description.slice(0, 45) + '...' : p.description) : p.name}
                          </span>
                          <span className="incidents-filter-id truncate forge-mono text-[10px] opacity-40">{p.name}</span>
                        </span>
                        <span className={`forge-chip shrink-0 cursor-default ${on ? '' : 'forge-chip--muted'}`}>{String(p.level || '—').toUpperCase()}</span>
                      </button>
                    )
                  })
                )}
              </div>
            </>
          ) : null}

          <div className="pt-5 mt-4 border-t border-[var(--glass-border)]">
            <button type="button" onClick={generate} disabled={generating || isRateLimited || (loadingPrimitives && !primitivesUnavailable)} className="forge-btn-primary w-full justify-center cursor-pointer disabled:opacity-50">
              {generating ? (<><Spinner size="sm" /> Генерируем…</>) : isRateLimited ? (<><span>Подождите {secondsLeft} с</span></>) : (<><span>Сгенерировать</span> <IconArrowRight className="w-4 h-4" /></>)}
            </button>
            <p className="mt-2.5 incidents-lead text-center text-sm">Без валидации — результат сразу</p>
          </div>
        </aside>

        <section className="incidents-panel forge-panel forge-panel--calm p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="forge-eyebrow">Результат</p>
              <p className="incidents-result-meta mt-1.5">{result?.message || (selectedPrimitives.length > 0 ? `Тем: ${selectedPrimitives.length}` : 'Случайный набор')}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {result?.sandbox_type ? <SandboxTypeBadge sandboxType={result.sandbox_type} /> : null}
              <button type="button" onClick={copyDescription} disabled={!result?.description} className="forge-btn-secondary cursor-pointer disabled:opacity-40">Скопировать</button>
              <button
                type="button"
                onClick={() => {
                  if (!result?.scripts) { alert('В этом сценарии нет скриптов для запуска. Нажмите «Сгенерировать» еще раз.'); return; }
                  setSandboxOpen(true);
                }}
                className="forge-btn-primary cursor-pointer ml-2"
              >
                Запустить
              </button>
            </div>
          </div>

          {genError ? <div className="forge-alert forge-alert--error mt-5 text-base">{genError}</div> : null}

          <div className="mt-6 flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            <AnimatePresence mode="wait">
              {generating ? (
                <motion.div key="loading" {...motionFade} className="incidents-empty">
                  <Spinner size="lg" />
                  <p className="incidents-empty__title">Собираем сценарий</p>
                  <p className="incidents-empty__text">Обычно это занимает пару секунд</p>
                </motion.div>
              ) : result?.description ? (
                <motion.div key="result" {...motionFade} className="space-y-4">
                  {stages.map((stage, i) => (
                    <article key={`${stage.title}-${i}`} className="generator-task-card">
                      <div className="generator-task-card__head">
                        <span className="generator-task-card__num">{String(i + 1).padStart(2, '0')}</span>
                        <h3 className="card-title flex-1">{stage.title}</h3>
                      </div>
                      <p className="generator-task-card__body text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">{stage.body.trim() || '—'}</p>
                    </article>
                  ))}
                </motion.div>
              ) : (
                <motion.div key="empty" {...motionFade} className="incidents-empty">
                  <div className="incidents-empty__icon" aria-hidden><IconBolt className="w-6 h-6" /></div>
                  <p className="incidents-empty__title">Сценарий появится здесь</p>
                  <p className="incidents-empty__text">Выберите тип, отметьте 1–3 темы или оставьте пустым — и нажмите «Сгенерировать».</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>

      {sandboxOpen && result?.scripts && (
        <SandboxModal
          type={type === 'chaos' ? 'chaos' : 'lab'}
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
