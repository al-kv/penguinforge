export type ForgeLevelKey = 'junior' | 'middle' | 'senior'

const LEVEL_TAB_IDS: Record<string, ForgeLevelKey> = {
  junior: 'junior',
  beginner: 'junior',
  middle: 'middle',
  intermediate: 'middle',
  senior: 'senior',
  advanced: 'senior',
}

export function resolveForgeLevelKey(id: string): ForgeLevelKey | null {
  return LEVEL_TAB_IDS[id] ?? null
}

/** Классы forge-tab для вкладки сложности (Junior / Middle / Senior). */
export function forgeTabDifficultyClass(tabId: string, activeId: string): string {
  if (tabId !== activeId) return ''
  if (tabId === 'all') return 'forge-tab--active'
  const level = resolveForgeLevelKey(tabId)
  return level ? `forge-tab--active forge-tab--${level}` : 'forge-tab--active'
}

/** Обёртка для чипов тем — наследуют цвет выбранного уровня. */
export function levelThemePanelClass(levelId: string): string {
  if (levelId === 'all') return ''
  const level = resolveForgeLevelKey(levelId)
  return level ? `generator-themes generator-themes--${level}` : ''
}

/**
 * Нормализует difficulty с бэка (junior/middle/senior) в формат фронта
 * (beginner/intermediate/advanced). Идемпотентно: уже нормализованные
 * значения пропускаются как есть.
 */
export function normalizeScenarioDifficulty(d: string | undefined | null): string | undefined {
  if (!d) return undefined
  const lower = String(d).toLowerCase()
  if (lower === 'junior') return 'beginner'
  if (lower === 'middle') return 'intermediate'
  if (lower === 'senior') return 'advanced'
  return lower
}