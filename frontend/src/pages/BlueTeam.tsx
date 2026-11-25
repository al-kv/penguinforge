import type React from 'react'
import { useEffect, useState, useMemo } from 'react'
import { useOutletContext } from 'react-router-dom'
import { PATH_SLUGS, sandboxApi, type BlueTeamTheme } from '../services/api'
import { toast } from '../store/toastStore'
import { useAuthStore } from '../store/authStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import SandboxModal from '../components/SandboxModal'
import Spinner from '../components/Common/Spinner'
import ScenarioCard from '../components/Common/ScenarioCard'

export default function BlueTeam(): React.ReactElement | null {
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const token = useAuthStore((s) => s.token)

  const [themes, setThemes] = useState<BlueTeamTheme[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeLaunch, setActiveLaunch] = useState<{ name: string; title: string; type: 'lab' | 'chaos' | 'security'; description?: string } | null>(null)
  const [selectedScenario, setSelectedScenario] = useState<string | null>(null)
  const [selectedTheme, setSelectedTheme] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    setPage(1)
    setSelectedScenario(null)
  }, [selectedTheme, search])

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Кибербезопасность</h1>
        <p className="app-shell-subtitle max-w-2xl">
          Свободная практика для опытных специалистов. Сценарии сгруппированы по темам — выбирайте, что тренировать.
        </p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  useEffect(() => {
    console.log('[BlueTeam] Loading BlueTeam scenarios...')
    sandboxApi.getBlueTeam()
      .then((data) => {
        console.log('[BlueTeam] Loaded themes:', data.map(t => ({ theme: t.theme, scenarios: t.scenarios.length })))
        setThemes(data)
      })
      .catch((err) => {
        console.error('[BlueTeam] Failed to load scenarios:', err)
        const msg = err?.response?.data?.error || err?.response?.data?.message || 'Не удалось загрузить сценарии'
        setError(msg)
        toast().error(msg)
      })
      .finally(() => setLoading(false))
  }, [token])

  const allScenarios = useMemo(() => {
    return themes.flatMap((theme) =>
      theme.scenarios.map((s) => ({ ...s, theme: theme.theme })),
    )
  }, [themes])

  const selectedScenarioObj = useMemo(() => {
    if (!selectedScenario) return null
    return allScenarios.find((s) => s.id === selectedScenario)
  }, [allScenarios, selectedScenario])

  const categories = useMemo(() => {
    const list = themes.map((t) => t.theme)
    return ['all', ...list]
  }, [themes])

  const filteredScenarios = useMemo(() => {
    let list = allScenarios
    if (selectedTheme !== 'all') {
      list = list.filter((s) => s.theme === selectedTheme)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((s) => 
        (s.title || s.name).toLowerCase().includes(q) || 
        (s.description_preview || '').toLowerCase().includes(q)
      )
    }
    return list
  }, [allScenarios, selectedTheme, search])

  const PAGE_SIZE = 9
  const totalPages = Math.max(1, Math.ceil(filteredScenarios.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  const visibleScenarios = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredScenarios.slice(start, start + PAGE_SIZE)
  }, [filteredScenarios, safePage])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Spinner />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl landing-panel p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-[#a1a1aa]/15 flex items-center justify-center mx-auto mb-4">
          <svg className="w-6 h-6 text-[#a1a1aa]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
          </svg>
        </div>
        <p className="text-sm text-[var(--text-secondary)]">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 forge-btn-zone"
        >
          Попробовать снова
        </button>
      </div>
    )
  }

  if (activeLaunch) {
    return (
      <SandboxModal
        type={activeLaunch.type}
        scenarioName={activeLaunch.name}
        scenarioTitle={activeLaunch.title}
        scenarioDescription={activeLaunch.description}
        pathSlug={PATH_SLUGS.blueTeam}
        onClose={() => setActiveLaunch(null)}
      />
    )
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-[280px,1fr] gap-6">
        {/* Filters sidebar */}
        <aside className="flex flex-col h-[900px]">
          <div className="forge-panel forge-panel--sidebar h-full flex flex-col p-5">
            <div className="forge-filter-label mb-4 shrink-0">Темы практики</div>
            <div className="space-y-2 flex-1 overflow-y-auto pr-1.5 custom-scrollbar">
              {categories.map((cat) => {
                const isSelected = selectedTheme === cat
                const count = cat === 'all' 
                  ? allScenarios.length 
                  : (themes.find(t => t.theme === cat)?.scenarios.length || 0)

                return (
                  <button
                    key={cat}
                    onClick={() => {
                      setSelectedTheme(cat)
                    }}
                    className={`forge-filter-item w-full ${isSelected ? 'forge-filter-item--active' : ''}`}
                  >
                    <span className="flex items-center gap-2.5 font-medium truncate">
                      <span className="w-4 h-4 shrink-0 flex items-center justify-center">
                        {cat === 'all' ? (
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <rect x="3" y="3" width="7" height="7" />
                            <rect x="14" y="3" width="7" height="7" />
                            <rect x="14" y="14" width="7" height="7" />
                            <rect x="3" y="14" width="7" height="7" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
                          </svg>
                        )}
                      </span>
                      <span className="truncate">{cat === 'all' ? 'Все темы' : cat}</span>
                    </span>
                    <span className="forge-num forge-num--xs font-bold opacity-60 bg-white/10 px-1.5 py-0.5 rounded-md shrink-0">{count}</span>
                  </button>
                )
              })}
            </div>
            {(selectedTheme !== 'all' || search) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedTheme('all')
                  setSearch('')
                }}
                className="w-full mt-4 flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border border-[#27272a] hover:border-[#27272a] bg-[#a1a1aa]/10 text-[#a1a1aa] hover:text-[#a1a1aa] transition-all active:scale-[0.98] shrink-0"
              >
                Сбросить фильтры
              </button>
            )}
          </div>
        </aside>

        {/* Content column */}
        <div className="forge-panel p-5 flex flex-col gap-4">
          {/* Header Panel with Launch Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--glass-border)' }}>
            <div className="min-w-0">
              <h2 className="forge-section-heading">
                Свободная практика
              </h2>
              <p className="forge-section-meta mt-0.5">
                {selectedScenarioObj 
                  ? `Выбран сценарий: ${selectedScenarioObj.title || selectedScenarioObj.name}`
                  : 'Выберите сценарий из списка ниже для начала тренировки'
                }
              </p>
            </div>
            <button
              onClick={async () => {
                if (selectedScenarioObj) {
                  // Загружаем полное описание
                  let fullDescription = (selectedScenarioObj as any).description || selectedScenarioObj.description_preview || ''
                  try {
                    const type = (selectedScenarioObj as any).type || 'security'
                    if (type === 'lab') {
                      const labs = await sandboxApi.getLabs()
                      const lab = labs.find(l => l.id === selectedScenarioObj.id)
                      fullDescription = lab?.description || fullDescription
                    } else if (type === 'chaos') {
                      const chaos = await sandboxApi.getChaos()
                      const scenario = chaos.find(c => c.id === selectedScenarioObj.id)
                      fullDescription = scenario?.description || fullDescription
                    }
                  } catch (err) {
                    console.warn('Не удалось загрузить полное описание:', err)
                  }
                  
                  setActiveLaunch({ 
                    name: selectedScenarioObj.id,  // UUID для API
                    title: selectedScenarioObj.title ?? selectedScenarioObj.name,
                    type: 'security',
                    description: fullDescription
                  })
                }
              }}
              disabled={!selectedScenario}
              className="forge-btn-zone !text-xs !py-2.5 !px-5 disabled:pointer-events-none disabled:opacity-40"
              type="button"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
              </svg>
              <span>Запустить практику</span>
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)] pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по сценариям..."
              className="forge-input w-full pl-10"
            />
          </div>

          {filteredScenarios.length === 0 ? (
            <div className="forge-empty-state">
              <p className="text-sm text-[var(--text-secondary)]">
                {search ? `Ничего не найдено по запросу «${search}»` : 'Сценарии пока недоступны'}
              </p>
              {search && (
                <button type="button" onClick={() => setSearch('')} className="forge-link mt-3 text-sm">
                  Сбросить поиск
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {visibleScenarios.map((s) => (
                  <ScenarioCard
                    key={s.id}
                    title={s.title || s.name}
                    description={(s as any).description_preview ?? (s as any).description ?? undefined}
                    tag={s.theme}
                    selected={selectedScenario === s.id}
                    onClick={() => setSelectedScenario(s.id)}
                    zone="security"
                    difficulty={s.difficulty}
                    difficultyRank={(s as any).difficulty_rank}
                  />
                ))}
              </div>

              {/* Пагинация */}
              {totalPages > 1 && (
                <div className="mt-6 flex items-center justify-center gap-2">
                  <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} className="forge-pagination-btn" type="button">‹</button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pageNum = i + 1
                    const isActive = pageNum === safePage
                    return (
                      <button key={pageNum} onClick={() => setPage(pageNum)} type="button"
                        className={`forge-pagination-btn ${isActive ? 'forge-pagination-btn--active' : ''}`}
                      >{pageNum}</button>
                    )
                  })}
                  {totalPages > 5 && (
                    <>
                      <span className="text-[var(--text-secondary)]">...</span>
                      <button onClick={() => setPage(totalPages)} type="button" className="forge-pagination-btn">{totalPages}</button>
                    </>
                  )}
                  <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="forge-pagination-btn" type="button">›</button>
                </div>
              )}
              <div className="mt-3 text-center text-xs text-[var(--text-secondary)]">
                {safePage} / {totalPages} · {filteredScenarios.length} {filteredScenarios.length === 1 ? 'сценарий' : filteredScenarios.length < 5 ? 'сценария' : 'сценариев'}
                {filteredScenarios.length !== allScenarios.length && <span className="ml-1 opacity-60">(из {allScenarios.length})</span>}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
