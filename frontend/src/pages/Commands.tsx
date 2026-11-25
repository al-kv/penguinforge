import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import api from '../services/api'
import Spinner from '../components/Common/Spinner'
import { IconBook, IconChevronRight } from '../components/Common/ForgeIcons'
import ForgeCheckbox, { ForgeRadio } from '../components/Common/ForgeCheckbox'
import { toast } from '../store/toastStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import { getDifficultyChip } from '../utils/forgeBadges'
type Command = {
  id: string
  name: string
  title?: string
  title_ru?: string
  description?: string
  description_ru?: string
  category?: string
  category_ru?: string
  difficulty?: 'beginner' | 'intermediate' | 'advanced'
}

const CATEGORY_RU_MAP: Record<string, string> = {
  'Compression and Archiving': 'Сжатие и архивация',
  'File Transfer and Synchronization Commands': 'Передача и синхронизация файлов',
  'File Viewing and Editing': 'Просмотр и редактирование файлов',
  'File and Directory Commands': 'Файлы и директории',
  'Networking Commands': 'Сетевые команды',
  'Package Management': 'Управление пакетами',
  'Process and System Monitoring Commands': 'Мониторинг процессов и системы',
  'Security Commands': 'Команды безопасности',
  'Shell Utilities and Shortcuts Commands': 'Утилиты оболочки и сокращения',
  'System Information and Monitoring': 'Информация о системе',
  'Text Processing Commands': 'Обработка текста',
  'Job Control and Scheduling': 'Управление задачами и планирование',
  'User and Permission Management': 'Пользователи и права доступа',
  'User and Permission Management Commands': 'Пользователи и права доступа',
}

function getCategoryKey(cmd: Command): string {
  return String(cmd.category || '').trim()
}

const difficulties = [
  { key: 'all', label: 'Все', color: '' },
  { key: 'beginner', label: 'Junior', color: 'bg-[#27272a] text-[#a1a1aa]' },
  { key: 'intermediate', label: 'Middle', color: 'bg-[#27272a] text-[#a1a1aa]' },
  { key: 'advanced', label: 'Senior', color: 'bg-[#27272a] text-[#a1a1aa]' },
]

export default function Commands(): React.ReactElement {
  const { t, i18n } = useTranslation()
  const isRu = i18n.language === 'ru'
  const navigate = useNavigate()
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()

  const [commands, setCommands] = useState<Command[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [selectedDifficulty, setSelectedDifficulty] = useState('all')
  const [page, setPage] = useState(1)
  const pageSize = 12

  const fetchCommands = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = (await api.get('/commands')) as any
      const raw = response?.data
      const items: Command[] = Array.isArray(raw)
        ? (raw as Command[])
        : Array.isArray(raw?.items)
          ? (raw.items as Command[])
          : []
      setCommands(items)
    } catch (err: any) {
      const msg = err?.response?.data?.error || t('commands.fetchFailed')
      setError(msg)
      toast().error(msg)
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => { fetchCommands() }, [fetchCommands])

  useEffect(() => {
    setHeaderLeft(
      <div>
        <div className="mt-2">
          <h1 className="page-title">{t('commands.title')}</h1>
          <p className="app-shell-subtitle max-w-2xl">{t('commands.subtitle')}</p>
        </div>
      </div>
    )
    return () => { setHeaderLeft(null) }
  }, [setHeaderLeft, t])

  const baseFilteredCommands = useMemo(() => {
    return commands.filter((cmd) => {
      const nameMatch = cmd.name?.toLowerCase().includes(search.toLowerCase())
      const descMatch = isRu
        ? cmd.description_ru?.toLowerCase().includes(search.toLowerCase())
        : cmd.description?.toLowerCase().includes(search.toLowerCase())
      const matchesSearch = nameMatch || descMatch
      const matchesDifficulty = selectedDifficulty === 'all' || cmd.difficulty === selectedDifficulty
      return matchesSearch && matchesDifficulty
    })
  }, [commands, search, selectedDifficulty, isRu])

  const filteredCommands = useMemo(() => {
    if (selectedCategories.length === 0) return baseFilteredCommands
    return baseFilteredCommands.filter((cmd) => {
      const key = getCategoryKey(cmd)
      return key && selectedCategories.includes(key)
    })
  }, [baseFilteredCommands, selectedCategories])

  const filteredCountsByCategory = useMemo(() => {
    const counts = new Map<string, number>()
    for (const cmd of baseFilteredCommands) {
      const key = getCategoryKey(cmd)
      if (!key) continue
      counts.set(key, (counts.get(key) || 0) + 1)
    }
    return counts
  }, [baseFilteredCommands])

  const categoryOptions = useMemo(() => {
    const map = new Map<string, { key: string; label: string }>()
    for (const cmd of baseFilteredCommands) {
      const key = getCategoryKey(cmd)
      if (!key) continue
      const rawLabel = (isRu ? (cmd.category_ru || cmd.category) : (cmd.category || cmd.category_ru)) || key
      const label = isRu ? (CATEGORY_RU_MAP[String(rawLabel)] || String(rawLabel)) : String(rawLabel)
      if (!map.has(key)) map.set(key, { key, label: String(label) })
    }
    const arr = Array.from(map.values())
    arr.sort((a, b) => a.label.localeCompare(b.label, 'ru'))
    return arr
  }, [baseFilteredCommands, isRu])

  useEffect(() => { setPage(1) }, [search, selectedCategories, selectedDifficulty])

  const totalPages = Math.max(1, Math.ceil(filteredCommands.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredCommands.slice(start, start + pageSize)
  }, [filteredCommands, safePage])

  const getCategoryLabel = (cmd: Command) => {
    const rawLabel = isRu ? (cmd.category_ru || cmd.category) : (cmd.category || cmd.category_ru)
    const label = isRu ? (CATEGORY_RU_MAP[String(rawLabel)] || rawLabel) : rawLabel
    return String(label || '').trim()
  }

  const toggleCategory = (key: string) => {
    setSelectedCategories((prev) => (prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]))
  }

  const clearFilters = () => {
    setSearch('')
    setSelectedCategories([])
    setSelectedDifficulty('all')
  }

  const difficultyBadge = (difficulty?: string, fallback: 'junior' | 'none' = 'junior') =>
    getDifficultyChip(difficulty, fallback)

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <Spinner />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6 sm:p-8 max-w-7xl">
        <div className="forge-panel rounded-2xl p-6 text-center">
          <p className="text-[#a1a1aa]">{error}</p>
          <button onClick={fetchCommands} className="mt-4 px-4 py-2 rounded-xl landing-btn text-sm font-semibold">
            {t('common.retry')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl">
      <div className="grid grid-cols-1 lg:grid-cols-[280px,1fr] gap-6">
        {/* Сайдбар с фильтрами */}
        <aside className="space-y-6">
          {/* Поиск */}
          <div className="forge-panel p-5">
            <div className="forge-filter-label mb-4">Поиск</div>
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('commands.searchPlaceholder')}
                className="w-full h-11 pl-10 pr-3 rounded-xl landing-input"
              />
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          {/* Категории */}
          <div className="forge-panel p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="forge-filter-label">Категории</div>
              <button type="button" onClick={clearFilters} className="text-xs landing-btn-ghost">
                {t('common.clear', 'Очистить')}
              </button>
            </div>
            <div className="space-y-1">
              {categoryOptions.map((cat) => {
                const checked = selectedCategories.includes(cat.key)
                const count = filteredCountsByCategory.get(cat.key) || 0
                return (
                  <ForgeCheckbox
                    key={cat.key}
                    checked={checked}
                    onChange={() => toggleCategory(cat.key)}
                    label={<span className="line-clamp-2">{cat.label}</span>}
                    count={count}
                  />
                )
              })}
            </div>
          </div>

          {/* Сложность */}
          <div className="forge-panel p-5">
            <div className="forge-filter-label mb-4">Сложность</div>
            <div className="space-y-1">
              {difficulties.map((diff) => (
                <ForgeRadio
                  key={diff.key}
                  name="difficulty"
                  checked={selectedDifficulty === diff.key}
                  onChange={() => setSelectedDifficulty(diff.key)}
                  label={diff.label}
                />
              ))}
            </div>
          </div>

          {/* Сброс */}
          <button
            onClick={clearFilters}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm landing-btn"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 12" />
            </svg>
            СБРОСИТЬ ФИЛЬТРЫ
          </button>
        </aside>

        {/* Сетка карточек */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <div className="text-sm text-[var(--text-secondary)]">
              Показано {pageItems.length} из {filteredCommands.length}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {pageItems.map((cmd) => {
              const description = isRu ? (cmd.description_ru || cmd.description) : (cmd.description || cmd.description_ru)
              const categoryLabel = getCategoryLabel(cmd)
              const badge = difficultyBadge(cmd.difficulty, 'none')

              return (
                <Link
                  key={cmd.id}
                  to={`/commands/${encodeURIComponent(cmd.id)}`}
                  className="group forge-glass-card forge-glass-card--interactive block"
                >
                  <div className="forge-glass-card__head relative min-h-[8rem]">
                    <div className="flex flex-wrap items-start gap-2 relative z-[1]">
                      {badge.text ? (
                        <span className={`forge-chip ${badge.chip}`}>{badge.text}</span>
                      ) : null}
                      {categoryLabel && (
                        <span className="forge-chip forge-chip--muted leading-tight">
                          {categoryLabel}
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-4 left-4 z-[1]">
                      <span className="inline-flex items-center px-3 py-1.5 rounded-xl text-base font-bold forge-mono border border-[var(--glass-border)] bg-[var(--icon-accent-soft)] text-[var(--text-primary)]">
                        {cmd.name}
                      </span>
                    </div>
                  </div>

                  <div className="forge-glass-card__body">
                    {description && (
                      <p className="text-sm text-[var(--text-secondary)] line-clamp-2 mb-4">{description}</p>
                    )}
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          navigate(`/man/${encodeURIComponent(cmd.name)}`)
                        }}
                        className="inline-flex items-center gap-2 text-sm font-semibold"
                        style={{ color: 'var(--icon-accent)' }}
                        title="Открыть MAN"
                      >
                        <IconBook className="w-3.5 h-3.5" />
                        MAN
                      </button>
                      <span
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold opacity-0 group-hover:opacity-100 transition-colors"
                        style={{ backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)' }}
                      >
                        ОТКРЫТЬ
                        <IconChevronRight className="w-4 h-4 forge-glass-card__arrow" />
                      </span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>

          {/* Пагинация */}
          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="h-10 w-10 rounded-xl flex items-center justify-center disabled:opacity-30 transition-colors landing-btn"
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
                    className={`h-10 min-w-10 px-3 rounded-xl text-sm font-semibold transition-colors ${isActive ? 'border' : 'landing-btn'}`}
                    style={
                      isActive
                        ? { backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)', borderColor: 'var(--glass-border)' }
                        : undefined
                    }
                  >
                    {pageNum}
                  </button>
                )
              })}

              {totalPages > 5 && (
                <>
                  <span style={{ color: 'var(--text-secondary)' }}>...</span>
                  <button
                    onClick={() => setPage(totalPages)}
                    type="button"
                    className="h-10 min-w-10 px-3 rounded-xl text-sm font-semibold transition-colors landing-btn"
                  >
                    {totalPages}
                  </button>
                </>
              )}

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="h-10 w-10 rounded-xl flex items-center justify-center disabled:opacity-30 transition-colors landing-btn"
                type="button"
              >
                ›
              </button>
            </div>
          )}

          {filteredCommands.length === 0 && !loading && (
            <div className="text-center py-12 text-[var(--text-secondary)]">{t('commands.noResults')}</div>
          )}
        </section>
      </div>
    </div>
  )
}
