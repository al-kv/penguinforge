import type React from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import Spinner from '../components/Common/Spinner'
import ScenarioCard from '../components/Common/ScenarioCard'
import { investigationsApi, type InvestigationQuest } from '../services/api'
import { toast } from '../store/toastStore'
import { forgeTabDifficultyClass } from '../utils/levelUi'

type Diff = 'junior' | 'middle' | 'senior' | 'all'

const DIFF_TABS: Array<{ id: Diff; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'junior', label: 'Junior' },
  { id: 'middle', label: 'Middle' },
  { id: 'senior', label: 'Senior' },
]

function normalizeThemes(x: InvestigationQuest): string[] {
  const t = x?.themes
  return Array.isArray(t) ? t.filter(Boolean).map(String) : []
}

function normalizeDifficulty(x: InvestigationQuest): string {
  return String(x?.difficulty || '').trim().toLowerCase()
}

function normalizeStory(x: InvestigationQuest): string {
  return String(x?.story || x?.description || '').trim()
}

/** Убирает одинаковый префикс с бэка — на карточке остаётся только суть завязки */
function displayStory(text: string): string {
  const raw = text.trim()
  if (!raw) return ''
  const cleaned = raw
    .replace(/^загадочный\s+инцидент\s*[:.\-—–]?\s*/iu, '')
    .replace(/^mysterious\s+incident\s*[:.\-—–]?\s*/iu, '')
    .trim()
  return cleaned || raw
}

function isMeaninglessStory(text: string): boolean {
  const t = text.trim()
  if (!t) return true
  if (/^[.\u2026…\-–—\s]+$/u.test(t)) return true
  if (/^загадочный\s+инцидент\s*[:.\-—–]?\s*[.\u2026…]*\s*$/iu.test(t)) return true
  return false
}

function questCardStory(x: InvestigationQuest): string {
  for (const field of [x.story, x.description]) {
    const raw = String(field || '').trim()
    if (!raw) continue
    const cleaned = displayStory(raw)
    if (!isMeaninglessStory(cleaned)) return cleaned
  }
  return ''
}

function questDifficultyForCard(diff: string): 'beginner' | 'intermediate' | 'advanced' {
  if (diff === 'middle') return 'intermediate'
  if (diff === 'senior') return 'advanced'
  return 'beginner'
}

export default function Investigations(): React.ReactElement {
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const navigate = useNavigate()
  const location = useLocation()

  const [items, setItems] = useState<InvestigationQuest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [difficulty, setDifficulty] = useState<Diff>('all')
  const [themeFilter, setThemeFilter] = useState<string>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [startingId, setStartingId] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [leaderboard, setLeaderboard] = useState<Array<{ username: string; points: number; completed: number }>>([])
  const loadedOnceRef = useRef(false)

  const PAGE_SIZE = 9

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Расследования</h1>
        <p className="app-shell-subtitle">Готовые расследования · проверенные квесты</p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  const load = () => {
    setLoading(true)
    setError('')
    investigationsApi
      .list()
      .then((list) => setItems(Array.isArray(list) ? list : []))
      .catch((err: any) => {
        const status = err?.response?.status
        if (status === 401) {
          setError('Нужна авторизация. Войдите в аккаунт и обновите страницу.')
          return
        }
        if (status === 500) {
          setError(
            'Сервис расследований недоступен: GET /api/investigations → 500.\n' +
              'Фронт настроен верно; нужно починить бэкенд (см. логи gunicorn/Flask).\n' +
              'Пока эндпоинт падает, список квестов отобразить нельзя.',
          )
          return
        }
        setError('Не удалось загрузить квесты. Проверьте доступ к API и авторизацию.')
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const refresh = Boolean((location.state as { refresh?: boolean } | null)?.refresh)
    if (!loadedOnceRef.current || refresh) {
      loadedOnceRef.current = true
      load()
      if (refresh) {
        window.history.replaceState({}, '')
      }
    }
  }, [location.state])

  // Лидерборд недели (не критично — если упадёт, просто скрыт)
  useEffect(() => {
    let cancelled = false
    investigationsApi
      .leaderboard()
      .then((rows) => {
        if (!cancelled) setLeaderboard(Array.isArray(rows) ? rows.slice(0, 10) : [])
      })
      .catch(() => { if (!cancelled) setLeaderboard([]) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    setPage(1)
    setSelectedId(null)
  }, [themeFilter, query, difficulty])

  const allThemes = useMemo(() => {
    const set = new Set<string>()
    for (const it of items) for (const t of normalizeThemes(it)) set.add(t)
    return [...set].sort((a, b) => a.localeCompare(b, 'ru'))
  }, [items])

  const themeCategories = useMemo(() => ['all', ...allThemes], [allThemes])

  const themeCounts = useMemo(() => {
    const counts = new Map<string, number>()
    counts.set('all', items.length)
    for (const theme of allThemes) {
      counts.set(theme, items.filter((it) => normalizeThemes(it).includes(theme)).length)
    }
    return counts
  }, [items, allThemes])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((it) => {
      const diff = normalizeDifficulty(it)
      const themes = normalizeThemes(it)
      if (difficulty !== 'all' && diff !== difficulty) return false
      if (themeFilter !== 'all' && !themes.includes(themeFilter)) return false
      if (!q) return true
      const story = normalizeStory(it)
      const hay = `${it.id} ${it.title} ${story} ${themes.join(' ')} ${diff}`.toLowerCase()
      return hay.includes(q)
    })
  }, [items, query, difficulty, themeFilter])


  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  const visibleQuests = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, safePage])

  const selectedQuest = useMemo(
    () => filtered.find((q) => q.id === selectedId) ?? items.find((q) => q.id === selectedId) ?? null,
    [filtered, items, selectedId],
  )

  const startQuest = async (quest: InvestigationQuest) => {
    if (startingId) return
    setStartingId(quest.id)
    try {
      const r = await investigationsApi.start(quest.id)
      if (!r?.ws_url || !r?.session_id) {
        throw new Error('Invalid start response')
      }
      const params = new URLSearchParams()
      params.set('mode', 'investigation')
      params.set('quest_id', quest.id)
      params.set('session_id', r.session_id)
      params.set('ws_url', r.ws_url)
      if (quest.title) params.set('quest_title', quest.title)
      if (r.expires_at) params.set('expires_at', r.expires_at)
      else params.set('expires_at', new Date(Date.now() + 60 * 60 * 1000).toISOString())
      navigate(`/terminal?${params.toString()}`)
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || 'Не удалось запустить квест'
      toast().error(String(msg))
    } finally {
      setStartingId(null)
    }
  }

  const filtersActive = Boolean(query.trim() || difficulty !== 'all' || themeFilter !== 'all')

  return (
    <div className="max-w-7xl mx-auto">
      {error ? (
        <div className="forge-alert forge-alert--error mb-4 whitespace-pre-wrap text-sm leading-relaxed">{error}</div>
      ) : null}

      {leaderboard.length > 0 ? (
        <div className="forge-panel p-3 mb-4">
          <div className="forge-filter-label mb-2">🏆 Лидеры недели (по расследованиям)</div>
          <div className="flex flex-wrap gap-2">
            {leaderboard.map((l, i) => (
              <div
                key={`${l.username}-${i}`}
                className="flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs"
                style={{
                  backgroundColor:
                    i === 0 ? 'rgba(234,179,8,0.12)' : i === 1 ? 'rgba(148,163,184,0.10)' : i === 2 ? 'rgba(249,115,22,0.10)' : 'rgba(255,255,255,0.03)',
                }}
              >
                <span className="font-bold" style={{ color: 'var(--icon-accent)' }}>#{i + 1}</span>
                <span className="text-[var(--text-primary)] font-medium">{l.username || '—'}</span>
                <span className="text-[var(--text-secondary)]">{l.points} pts</span>
                <span className="text-[var(--text-secondary)] opacity-70">· {l.completed} квест.</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-[280px,1fr] gap-6 lg:h-[900px]">
        {/* Темы — как в кибербезопасности */}
        <aside className="flex flex-col h-[900px] lg:h-full min-h-0">
          <div className="forge-panel forge-panel--sidebar h-full flex flex-col p-5">
            <div className="forge-filter-label mb-4 shrink-0">Темы расследований</div>
            {allThemes.length === 0 && !loading ? (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">Темы появятся после загрузки квестов</p>
            ) : (
              <div className="space-y-2 flex-1 overflow-y-auto pr-1.5 custom-scrollbar">
                {themeCategories.map((cat) => {
                  const isSelected = themeFilter === cat
                  const count = themeCounts.get(cat) ?? 0
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setThemeFilter(cat)}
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
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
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
            )}
            {filtersActive ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setDifficulty('all')
                  setThemeFilter('all')
                }}
                className="w-full mt-4 flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border border-[#27272a] hover:border-[#27272a] bg-[#a1a1aa]/10 text-[#a1a1aa] hover:text-[#a1a1aa] transition-all active:scale-[0.98] shrink-0 cursor-pointer"
              >
                Сбросить фильтры
              </button>
            ) : null}
          </div>
        </aside>

        {/* Каталог */}
        <div className="forge-panel p-5 flex flex-col gap-4 lg:h-full min-h-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b shrink-0" style={{ borderColor: 'var(--glass-border)' }}>
            <div className="min-w-0">
              <h2 className="forge-section-heading">Каталог квестов</h2>
              <p className="forge-section-meta mt-0.5">
                {selectedQuest
                  ? `Выбран квест: ${selectedQuest.title || selectedQuest.id}`
                  : 'Выберите квест из списка ниже и нажмите «Начать расследование»'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => selectedQuest && void startQuest(selectedQuest)}
              disabled={!selectedQuest || Boolean(startingId)}
              className="forge-btn-primary !text-xs !py-2.5 !px-5 disabled:pointer-events-none disabled:opacity-40 cursor-pointer shrink-0"
            >
              {startingId ? (
                <>
                  <Spinner size="sm" />
                  Запуск…
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
                  </svg>
                  <span>Начать расследование</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative flex-1 min-w-[180px]">
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-secondary)] pointer-events-none"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по квестам, темам, ID…"
                className="forge-input w-full pl-9"
              />
            </div>
            <div className="forge-tabs">
              {DIFF_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDifficulty(tab.id)}
                  className={`forge-tab ${forgeTabDifficultyClass(tab.id, difficulty)}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex-1 text-sm text-[var(--text-secondary)] py-10 text-center flex items-center justify-center gap-3">
              <Spinner size="sm" />
              Загружаем квесты…
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex-1 forge-empty-state">
              <p className="text-sm text-[var(--text-secondary)]">
                {items.length === 0
                  ? 'Нет доступных квестов — возможно, вы прошли все.'
                  : filtersActive
                    ? 'Ничего не найдено по текущим фильтрам.'
                    : 'Ничего не найдено'}
              </p>
              {filtersActive ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setDifficulty('all')
                    setThemeFilter('all')
                  }}
                  className="forge-link mt-3 text-sm cursor-pointer"
                >
                  Сбросить фильтры
                </button>
              ) : null}
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 flex-1 min-h-0 content-start">
                {visibleQuests.map((it) => {
                  const diff = normalizeDifficulty(it)
                  const story = questCardStory(it)
                  return (
                    <ScenarioCard
                      key={it.id}
                      title={it.title || it.id}
                      description={story || undefined}
                      selected={selectedId === it.id}
                      onClick={() => setSelectedId(it.id)}
                      zone="incidents"
                      difficulty={questDifficultyForCard(diff)}
                    />
                  )
                })}
              </div>

              <div className="shrink-0 pt-3 mt-auto">
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    className="forge-pagination-btn"
                    type="button"
                  >
                    ‹
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pageNum = i + 1
                    const isActive = pageNum === safePage
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setPage(pageNum)}
                        type="button"
                        className={`forge-pagination-btn ${isActive ? 'forge-pagination-btn--active' : ''}`}
                      >
                        {pageNum}
                      </button>
                    )
                  })}
                  {totalPages > 5 && (
                    <>
                      <span className="text-[var(--text-secondary)]">...</span>
                      <button onClick={() => setPage(totalPages)} type="button" className="forge-pagination-btn">
                        {totalPages}
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    className="forge-pagination-btn"
                    type="button"
                  >
                    ›
                  </button>
                </div>
              )}
              <div className="mt-3 text-center text-xs text-[var(--text-secondary)]">
                {totalPages > 1 ? (
                  <>
                    {safePage} / {totalPages} ·{' '}
                  </>
                ) : null}
                {filtered.length} {filtered.length === 1 ? 'квест' : filtered.length < 5 ? 'квеста' : 'квестов'}
                {filtered.length !== items.length ? (
                  <span className="ml-1 opacity-60">(из {items.length})</span>
                ) : null}
              </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
