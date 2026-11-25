export type StoredUser = {
  id?: string
  email?: string
  username?: string
  created_at?: string
  last_login?: string
  current_level?: 'junior' | 'middle' | 'senior'
  xp?: number
}

export function isRememberMe(): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem('remember_me') === 'true'
}

export function getAuthStorage(): Storage {
  return isRememberMe() ? localStorage : sessionStorage
}

export function getSecondaryAuthStorage(): Storage {
  return isRememberMe() ? sessionStorage : localStorage
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null
  return getAuthStorage().getItem('access_token') || getSecondaryAuthStorage().getItem('access_token')
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null
  return getAuthStorage().getItem('refresh_token') || getSecondaryAuthStorage().getItem('refresh_token')
}

export function getStoredUser(): StoredUser | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = getAuthStorage().getItem('user')
    return raw ? (JSON.parse(raw) as StoredUser) : null
  } catch {
    return null
  }
}

export function setRememberMe(enabled: boolean, savedEmail?: string): void {
  if (typeof window === 'undefined') return
  if (enabled) {
    localStorage.setItem('remember_me', 'true')
    if (savedEmail) localStorage.setItem('saved_email', savedEmail)
  } else {
    localStorage.removeItem('remember_me')
    localStorage.removeItem('saved_email')
  }
}

/** Сохраняет токены в правильное хранилище и убирает дубли из второго. */
export function persistAuthTokens(payload: {
  accessToken: string
  refreshToken?: string | null
  user?: StoredUser | null
  rememberMe?: boolean
}): void {
  if (typeof window === 'undefined') return

  if (typeof payload.rememberMe === 'boolean') {
    setRememberMe(payload.rememberMe)
  }

  const primary = getAuthStorage()
  const secondary = getSecondaryAuthStorage()

  secondary.removeItem('access_token')
  secondary.removeItem('refresh_token')
  secondary.removeItem('user')

  primary.setItem('access_token', payload.accessToken)
  if (payload.refreshToken) primary.setItem('refresh_token', payload.refreshToken)
  else primary.removeItem('refresh_token')

  if (payload.user) primary.setItem('user', JSON.stringify(payload.user))
  else primary.removeItem('user')
}

export function setAccessToken(accessToken: string): void {
  if (typeof window === 'undefined') return
  getSecondaryAuthStorage().removeItem('access_token')
  getAuthStorage().setItem('access_token', accessToken)
}

export function setRefreshToken(refreshToken: string): void {
  if (typeof window === 'undefined') return
  getSecondaryAuthStorage().removeItem('refresh_token')
  getAuthStorage().setItem('refresh_token', refreshToken)
}

/** Очищает сессию, но сохраняет remember_me и saved_email. */
export function clearAuthTokens(): void {
  if (typeof window === 'undefined') return
  for (const key of ['access_token', 'refresh_token', 'user'] as const) {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  }
}

/** Полный выход — включая флаг «Запомнить меня». */
export function clearAllAuth(): void {
  if (typeof window === 'undefined') return
  clearAuthTokens()
  localStorage.removeItem('remember_me')
}

export function hasAuthSession(): boolean {
  return Boolean(getAccessToken() || getRefreshToken())
}
