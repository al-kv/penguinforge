export type GeneratorLevel = 'junior' | 'middle' | 'senior'

export type GeneratorPrimitive = {
  id: string
  name: string
  description: string
  level: GeneratorLevel
  themes: string[]
}

export type GeneratorCreateRequest = {
  level: GeneratorLevel
  themes?: string[]
  primitives?: string[]
  validate?: boolean
}

export type GeneratorCreateResponse = {
  message: string
  description: string
  path?: string
}

export type ScenarioTask = {
  index: number
  title: string
  body: string
}

const LEVEL_LABELS: Record<GeneratorLevel, string> = {
  junior: 'Junior',
  middle: 'Middle',
  senior: 'Senior',
}

export function levelLabel(level: GeneratorLevel): string {
  return LEVEL_LABELS[level]
}

/** Ожидаемое число этапов по уровню (как в UX-копирайте) */
export const LEVEL_STAGE_RANGE: Record<GeneratorLevel, { min: number; max: number }> = {
  junior: { min: 1, max: 1 },
  middle: { min: 2, max: 3 },
  senior: { min: 4, max: 5 },
}

export function levelStageExpectation(level: GeneratorLevel): string {
  const { min, max } = LEVEL_STAGE_RANGE[level]
  return min === max ? `${min} этап` : `${min}–${max} этапов`
}

export function pickStageCountForLevel(level: GeneratorLevel): number {
  const { min, max } = LEVEL_STAGE_RANGE[level]
  if (min === max) return min
  return min + Math.floor(Math.random() * (max - min + 1))
}

export function stageCountMatchesLevel(level: GeneratorLevel, count: number): boolean {
  const { min, max } = LEVEL_STAGE_RANGE[level]
  return count >= min && count <= max
}

export function filterPrimitivesForGeneration(
  primitives: GeneratorPrimitive[],
  level: GeneratorLevel,
  themes?: string[],
): GeneratorPrimitive[] {
  const themeSet = themes?.length ? new Set(themes) : null
  return primitives.filter((p) => {
    if (p.level !== level) return false
    if (!themeSet) return true
    return (p.themes ?? []).some((t) => themeSet.has(t))
  })
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

/** Случайная выборка примитивов без повторов */
export function samplePrimitiveIds(pool: GeneratorPrimitive[], count: number): string[] {
  const ids = pool.map((p) => p.id).filter(Boolean)
  if (count >= ids.length) return shuffle(ids)
  return shuffle(ids).slice(0, count)
}

export type GeneratorBuildResult = {
  body: GeneratorCreateRequest
  poolSize: number
  targetCount: number
  explicitPrimitiveCount: number
  hint?: string
}

export function countPrimitivesForGeneration(
  primitives: GeneratorPrimitive[],
  level: GeneratorLevel,
  themes?: string[],
): number {
  return filterPrimitivesForGeneration(primitives, level, themes).length
}

export function buildGeneratorCreateBody(
  level: GeneratorLevel,
  options: {
    themes?: string[]
    validate: boolean
    primitives?: GeneratorPrimitive[]
  },
): GeneratorBuildResult {
  const themes = options.themes?.length ? options.themes : undefined
  const targetCount = pickStageCountForLevel(level)
  const { min: minStages } = LEVEL_STAGE_RANGE[level]
  const pool = options.primitives?.length
    ? filterPrimitivesForGeneration(options.primitives, level, themes)
    : []

  // Явный primitives[] только если в каталоге достаточно задач для уровня.
  // Иначе бэкенд сам собирает сценарий по level (+ themes).
  if (pool.length >= minStages) {
    const picked = samplePrimitiveIds(pool, Math.min(targetCount, pool.length))
    if (picked.length >= minStages) {
      return {
        body: { level, themes, primitives: picked, validate: options.validate },
        poolSize: pool.length,
        targetCount,
        explicitPrimitiveCount: picked.length,
      }
    }
  }

  const themeLabel = themes?.length ? ` и тем «${themes.join(', ')}»` : ''
  let hint: string | undefined
  if (pool.length > 0 && pool.length < minStages) {
    hint =
      `В каталоге ${pool.length} примитив(ов) для ${levelLabel(level)}${themeLabel} — ` +
      `нужно минимум ${minStages}. Генератор запросит сценарий только по уровню на бэкенде.`
  } else if (themes?.length && pool.length === 0) {
    hint =
      `Нет примитивов для ${levelLabel(level)}${themeLabel}. ` +
      'Попробуйте другой уровень, снимите тему или сгенерируйте без фильтра тем.'
  }

  return {
    body: { level, themes, validate: options.validate },
    poolSize: pool.length,
    targetCount,
    explicitPrimitiveCount: 0,
    hint,
  }
}

/** Разбивает markdown с ## Задание N на карточки */
export function parseScenarioTasks(markdown: string): ScenarioTask[] {
  const trimmed = markdown.trim()
  if (!trimmed) return []
  
  // Ищем заголовки из 2 или 3 решеток
  const chunks = trimmed.split(/(?=^#{2,3}\s+)/m).map((c) => c.trim()).filter(Boolean)
  
  let startIndex = 0
  if (chunks.length > 1 && !chunks[0].startsWith("#")) {
    startIndex = 1
  }
  
  const filteredChunks = chunks.slice(startIndex)

  if (filteredChunks.length === 0) {
    return [{ index: 1, title: "Сценарий", body: trimmed }]
  }

  return filteredChunks.map((chunk, i) => {
    const lines = chunk.split("\n")
    const first = lines[0] ?? ""
    // Убираем решетки из заголовка
    const title = first.replace(/^#{2,3}\s*/, "").trim() || `Задание ${i + 1}`
    const body = lines.slice(1).join("\n").trim()
    return { index: i + 1, title, body }
  })
}

export function collectThemes(primitives: GeneratorPrimitive[]): string[] {
  const set = new Set<string>()
  for (const p of primitives) {
    for (const t of p.themes ?? []) {
      if (t) set.add(t)
    }
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'ru'))
}

export type ThemeLevelStat = {
  theme: string
  count: number
}

/** Темы и число примитивов только для выбранного уровня */
export function collectThemeStatsForLevel(
  primitives: GeneratorPrimitive[],
  level: GeneratorLevel,
): ThemeLevelStat[] {
  const counts = new Map<string, number>()
  for (const p of primitives) {
    if (p.level !== level) continue
    for (const t of p.themes ?? []) {
      if (!t) continue
      counts.set(t, (counts.get(t) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([theme, count]) => ({ theme, count }))
    .sort((a, b) => a.theme.localeCompare(b.theme, 'ru'))
}

export function collectThemesForLevel(primitives: GeneratorPrimitive[], level: GeneratorLevel): string[] {
  return collectThemeStatsForLevel(primitives, level).map((s) => s.theme)
}

export function collectLevels(primitives: GeneratorPrimitive[]): GeneratorLevel[] {
  const set = new Set<GeneratorLevel>()
  for (const p of primitives) {
    if (p.level === 'junior' || p.level === 'middle' || p.level === 'senior') {
      set.add(p.level)
    }
  }
  const order: GeneratorLevel[] = ['junior', 'middle', 'senior']
  return order.filter((l) => set.has(l))
}

type GeneratorApiError = {
  response?: { status?: number; data?: Record<string, unknown> }
  message?: string
}

const JWT_422_HINTS = ['not enough segments', 'invalid token', 'token has expired', 'missing authorization']

export type GeneratorApiErrorInfo = {
  message: string
  isAuthIssue: boolean
  isValidationFailed: boolean
  isRateLimited: boolean
}

export function formatGeneratorApiError(err: GeneratorApiError): GeneratorApiErrorInfo {
  const status = err?.response?.status
  const data = err?.response?.data || {}
  const raw = String(data.details || data.detail || data.error || data.message || '').trim()
  const lower = raw.toLowerCase()

  const isAuthIssue =
    status === 401 || (status === 422 && JWT_422_HINTS.some((hint) => lower.includes(hint)))

  if (isAuthIssue) {
    return {
      message: 'Сессия истекла или токен недействителен. Выйдите и войдите снова.',
      isAuthIssue: true,
      isValidationFailed: false,
      isRateLimited: false,
    }
  }

  if (status === 429) {
    return {
      message: 'Превышен лимит запросов (3 в минуту). Подождите и попробуйте снова.',
      isAuthIssue: false,
      isValidationFailed: false,
      isRateLimited: true,
    }
  }

  if (status === 422) {
    return {
      message: 'Не удалось собрать сценарий. Измените уровень или темы и нажмите «Сгенерировать» снова.',
      isAuthIssue: false,
      isValidationFailed: false,
      isRateLimited: false,
    }
  }

  if (status === 503) {
    return {
      message: 'Генератор временно недоступен. Подождите и попробуйте снова.',
      isAuthIssue: false,
      isValidationFailed: false,
      isRateLimited: false,
    }
  }

  const fallback =
    raw ||
    (err?.message?.includes('Network') ? 'Ошибка сети. Проверьте подключение и попробуйте снова.' : '') ||
    'Не удалось сгенерировать сценарий. Попробуйте позже.'

  return { message: fallback, isAuthIssue: false, isValidationFailed: false, isRateLimited: false }
}

/** Превращает технический ID темы в читаемый вид (account2 -> Account) */
export function formatThemeName(theme: string): string {
  if (!theme) return ''
  const clean = theme.replace(/\d+$/, '').replace(/[-_]/g, ' ')
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}
