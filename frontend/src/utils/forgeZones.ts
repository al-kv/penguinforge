/** Цветовая идентичность режимов практики, специализаций и отдельных разделов */
export type ForgeZone = 'lab' | 'chaos' | 'security' | 'generator' | 'incidents'

/** slug карьерного пути → зона акцента */
export const PATH_SLUG_ZONE: Record<string, ForgeZone> = {
  'devops-practitioner': 'lab',
  'troubleshooting-master': 'chaos',
  'cyber-defense-analyst': 'security',
}

/** level из API → зона акцента */
export const PATH_LEVEL_ZONE: Record<string, ForgeZone> = {
  specialization_devops: 'lab',
  specialization_troubleshooting: 'chaos',
  specialization_cybersecurity: 'security',
  specialization_cyberdefense: 'security',
}

export function getForgeZoneFromPath(pathname: string): ForgeZone | null {
  if (pathname.startsWith('/scenario-generator') || pathname.startsWith('/generator')) return 'generator'
  if (pathname.startsWith('/incidents')) return 'incidents'
  if (pathname.startsWith('/lab')) return 'lab'
  if (pathname.startsWith('/chaos')) return 'chaos'
  if (pathname.startsWith('/blue-team')) return 'security'

  const pathMatch = pathname.match(/^\/paths\/([^/]+)/)
  if (pathMatch?.[1]) {
    const zone = PATH_SLUG_ZONE[pathMatch[1]]
    if (zone) return zone
  }

  return null
}

export function getForgeZoneForPathSlug(slug: string): ForgeZone | null {
  return PATH_SLUG_ZONE[slug] ?? null
}

export function getForgeZoneForLevel(level: string): ForgeZone | null {
  return PATH_LEVEL_ZONE[level] ?? null
}

export function forgeZoneShellClass(zone: ForgeZone | null): string {
  return zone ? `forge-zone-shell forge-zone--${zone}` : ''
}

/** Акценты зоны (заголовок, кнопки) — без overflow на том же узле */
export function forgeZoneClass(zone: ForgeZone | null): string {
  return zone ? `forge-zone forge-zone--${zone}` : ''
}

export function pathAccentClass(zone: ForgeZone | null): string {
  return zone ? `forge-path-accent forge-path-accent--${zone}` : ''
}

export type PathAccent = ForgeZone | 'junior' | 'middle' | 'senior'

export function getPathAccent(slug: string, level?: string): PathAccent | null {
  const zone = getForgeZoneForPathSlug(slug) ?? (level ? getForgeZoneForLevel(level) : null)
  if (zone) return zone
  if (level === 'junior' || level === 'middle' || level === 'senior') return level
  if (slug.includes('junior')) return 'junior'
  if (slug.includes('middle')) return 'middle'
  if (slug.includes('senior')) return 'senior'
  return null
}

export function pathAccentClassFromMeta(slug: string, level?: string): string {
  const accent = getPathAccent(slug, level)
  return accent ? `forge-path-accent forge-path-accent--${accent}` : ''
}

export function pathLevelLabel(level: string): string {
  const labels: Record<string, string> = {
    junior: 'Junior',
    middle: 'Middle',
    senior: 'Senior',
    specialization_devops: 'DevOps',
    specialization_troubleshooting: 'Troubleshooting',
    specialization_cybersecurity: 'Cyber Security',
    specialization_cyberdefense: 'Cyber Defense',
    specialization_import: 'Импорт',
  }
  return labels[level] ?? level
}

/** Акцент эмблемы сайдбара — совпадает с зоной страницы / уровнем пути */
export type NavAccent = ForgeZone | 'junior' | 'middle' | 'senior' | 'daily' | 'default'

/** @deprecated alias */
export type NavGlow = NavAccent

/**
 * Цвет эмблемы = то, что пользователь видит на странице:
 * - zone-shell (lab, chaos, …) из Layout
 * - уровень пути (junior/middle) или специализация на PathDetail / Learning
 * - иначе акцент текущей темы
 */
export function getNavAccent(item: {
  to: string
  accent?: 'daily' | 'career'
  pathSlug?: string
  levelKey?: string
}): NavAccent {
  if (item.accent === 'daily') return 'daily'

  const zone = getForgeZoneFromPath(item.to)
  if (zone) return zone

  const pathSlug = item.pathSlug ?? item.to.match(/^\/paths\/([^/]+)/)?.[1]
  if (pathSlug) {
    const pathAccent = getPathAccent(pathSlug, item.levelKey)
    if (pathAccent) return pathAccent
  }

  return 'default'
}

/** @deprecated use getNavAccent */
export function getNavGlow(item: Parameters<typeof getNavAccent>[0]): NavGlow {
  return getNavAccent(item)
}

export function navAccentSidebarClass(accent: NavAccent): string {
  return `forge-sidebar-link--nav-${accent}`
}

export function navGlowSidebarClass(glow: NavGlow): string {
  return navAccentSidebarClass(glow)
}
