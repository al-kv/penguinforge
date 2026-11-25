import axios from 'axios'
import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  hasAuthSession,
  persistAuthTokens,
  setAccessToken,
  setRefreshToken,
} from './authStorage'

const env = (import.meta as any).env
const API_BASE_RAW = env?.VITE_API_URL ? String(env.VITE_API_URL).trim().replace(/\/$/, '') : ''
const PAGE_IS_HTTPS = typeof window !== 'undefined' && window.location?.protocol === 'https:'
const API_BASE_UPGRADED =
  PAGE_IS_HTTPS && API_BASE_RAW.startsWith('http://')
    ? `https://${API_BASE_RAW.slice('http://'.length)}`
    : API_BASE_RAW
const API_BASE = API_BASE_UPGRADED || ''
const AUTH_API_BASE = API_BASE ? `${API_BASE.replace(/\/+api$/i, '')}/api` : '/api'

/** Обновляет access token по refresh token (без axios interceptors). */
export async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return null

  try {
    const response = await axios.post(
      `${AUTH_API_BASE}/auth/refresh`,
      {},
      { headers: { Authorization: `Bearer ${refreshToken}` } },
    )
    const newAccessToken = response.data?.access_token
    const newRefreshToken = response.data?.refresh_token
    if (!newAccessToken) return null
    setAccessToken(newAccessToken)
    if (newRefreshToken) setRefreshToken(newRefreshToken)
    return newAccessToken
  } catch {
    return null
  }
}

export type BootstrapResult = {
  authenticated: boolean
  accessToken: string | null
  user: ReturnType<typeof getStoredUser>
}

/** Восстановление сессии при открытии сайта. */
export async function bootstrapAuthSession(): Promise<BootstrapResult> {
  if (typeof window === 'undefined') {
    return { authenticated: false, accessToken: null, user: null }
  }

  if (!hasAuthSession()) {
    return { authenticated: false, accessToken: null, user: null }
  }

  let accessToken = getAccessToken()
  const refreshToken = getRefreshToken()

  if (refreshToken) {
    const refreshed = await refreshAccessToken()
    if (refreshed) accessToken = refreshed
  }

  if (!accessToken && !refreshToken) {
    clearAuthTokens()
    return { authenticated: false, accessToken: null, user: null }
  }

  let user = getStoredUser()
  if (accessToken) {
    try {
      const me = await axios.get(`${AUTH_API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      user = me.data ?? user
      persistAuthTokens({ accessToken, refreshToken, user })
    } catch {
      if (!refreshToken) {
        clearAuthTokens()
        return { authenticated: false, accessToken: null, user: null }
      }
    }
  }

  return {
    authenticated: Boolean(accessToken || refreshToken),
    accessToken,
    user,
  }
}

export function saveLoginSession(payload: {
  accessToken: string
  refreshToken?: string | null
  user?: ReturnType<typeof getStoredUser>
  rememberMe: boolean
  savedEmail?: string
}): void {
  persistAuthTokens({
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    user: payload.user,
    rememberMe: payload.rememberMe,
  })
  if (payload.rememberMe && payload.savedEmail) {
    localStorage.setItem('saved_email', payload.savedEmail)
  }
}
