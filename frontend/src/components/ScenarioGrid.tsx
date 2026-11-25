import type React from 'react'
import { useMemo, useState } from 'react'
import type { SandboxScenario } from '../services/api'
import type { ForgeZone } from '../utils/forgeZones'
import ScenarioCard from './Common/ScenarioCard'
import { forgeTabDifficultyClass } from '../utils/levelUi'

type Props = {
  scenarios: SandboxScenario[]
  selectedScenario: string | null
  onSelect: (name: string) => void
  mode: ForgeZone
  loading?: boolean
  noScenariosText?: string
  loadingText?: string
  onDifficultyChange?: (level: string | undefined) => void
}

type Difficulty = 'all' | 'beginner' | 'intermediate' | 'advanced'

const PAGE_SIZE = 9

const DIFFICULTY_TABS: { key: Difficulty; label: string }[] = [
  { key: 'all', label: 'Все' },
  { key: 'beginner', label: 'Junior' },
  { key: 'intermediate', label: 'Middle' },
  { key: 'advanced', label: 'Senior' },
]

export default function ScenarioGrid({
  scenarios,
  selectedScenario,
  onSelect,
  mode,
  loading,
  noScenariosText = 'Нет сценариев',
  loadingText = 'Загрузка...',
  onDifficultyChange,
}: Props): React.ReactElement {
  const [page, setPage] = useState(1)
  const [difficulty, setDifficulty] = useState<Difficulty>('all')
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    let list = scenarios
    if (difficulty !== 'all') list = list.filter((s) => !s.difficulty || s.difficulty === difficulty)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((s) => (s.title || s.name).toLowerCase().includes(q) || (s.description_preview || '').toLowerCase().includes(q))
    }
    return list
  }, [scenarios, difficulty, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, safePage])

  function handleDifficulty(d: Difficulty) {
    setDifficulty(d)
    setPage(1)
    onDifficultyChange?.(d === 'all' ? undefined : d)
  }

  function handleSearch(v: string) {
    setSearch(v)
    setPage(1)
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-secondary)] pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Поиск по сценариям..."
            className="forge-input w-full pl-9"
          />
        </div>
        <div className="forge-tabs">
          {DIFFICULTY_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleDifficulty(tab.key)}
              className={`forge-tab ${forgeTabDifficultyClass(tab.key, difficulty)}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="text-sm text-[var(--text-secondary)] py-8 text-center">
          {loadingText}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="forge-empty-state">
          <p className="text-sm text-[var(--text-secondary)]">
            {search ? `Ничего не найдено по запросу «${search}»` : difficulty !== 'all' ? `Сценариев уровня ${DIFFICULTY_TABS.find(t => t.key === difficulty)?.label} пока нет` : noScenariosText}
          </p>
          {(search || difficulty !== 'all') && (
            <button type="button" onClick={() => { setSearch(''); setDifficulty('all') }} className="forge-link mt-3 text-sm">
              Сбросить фильтры
            </button>
          )}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {pageItems.map((s) => (
              <ScenarioCard
                key={s.id}
                title={s.title || s.name}
                description={s.description_preview || s.description || undefined}
                tag={mode === 'security' ? (s.theme?.toUpperCase() || 'SECURITY') : s.type === 'chaos' ? 'CHAOS' : 'LAB'}
                selected={selectedScenario === s.id}
                onClick={() => onSelect(s.id)}
                zone={mode}
                difficulty={s.difficulty || 'beginner'}
                difficultyRank={(s as any).difficulty_rank}
              />
            ))}
          </div>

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
            {safePage} / {totalPages} · {filtered.length} {filtered.length === 1 ? 'сценарий' : filtered.length < 5 ? 'сценария' : 'сценариев'}
            {filtered.length !== scenarios.length && <span className="ml-1 opacity-60">(из {scenarios.length})</span>}
          </div>
        </>
      )}
    </div>
  )
}
