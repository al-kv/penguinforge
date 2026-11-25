const REDIRECT_PARAM = 'redirect'

/** Internal app paths only — blocks open redirects. */
export function sanitizeAppRedirect(
  path: string | null | undefined,
  origin?: string,
): string | null {
  if (!path) return null
  const trimmed = path.trim()
  if (!trimmed) return null
  // Браузер трактует обратный слэш как "/": "/\\evil.com" == "//evil.com".
  if (trimmed.includes('\\')) return null
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null
  const base = origin ?? (typeof window !== 'undefined' ? window.location.origin : undefined)
  if (!base) return null
  let url: URL
  try {
    url = new URL(trimmed, base)
  } catch {
    return null
  }
  if (url.origin !== base) return null
  if (url.pathname.startsWith('/login') || url.pathname.startsWith('/register')) return null
  return `${url.pathname}${url.search}${url.hash}`
}

export function getRedirectFromSearch(search: string): string | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  return sanitizeAppRedirect(params.get(REDIRECT_PARAM))
}

export function registerLinkFor(appPath: string): string {
  return `/register?${REDIRECT_PARAM}=${encodeURIComponent(appPath)}`
}

export function loginLinkFor(appPath: string): string {
  return `/login?${REDIRECT_PARAM}=${encodeURIComponent(appPath)}`
}

export function resolveAppHref(appPath: string, isAuthenticated: boolean): string {
  return isAuthenticated ? appPath : registerLinkFor(appPath)
}
