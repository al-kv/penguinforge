import { create } from 'zustand'
import api from '../services/api'
import { bootstrapAuthSession } from '../utils/authSession'
import {
  clearAllAuth,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  getAuthStorage,
  persistAuthTokens,
  type StoredUser,
} from '../utils/authStorage'

type User = StoredUser

type AuthStoreState = {
  token: string | null
  refreshToken: string | null
  user: User | null
  profileOpen: boolean
  sessionReady: boolean
  isAuthenticated: () => boolean
  setAuth: (payload: { token?: string | null; refreshToken?: string | null; user?: User | null }) => void
  logout: () => void
  syncFromStorage: () => void
  bootstrapSession: () => Promise<void>
  refreshMe: () => Promise<User | null>
  toggleProfile: () => void
  setProfileOpen: (value: boolean) => void
}

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  token: typeof window !== 'undefined' ? getAccessToken() : null,
  refreshToken: typeof window !== 'undefined' ? getRefreshToken() : null,
  user: typeof window !== 'undefined' ? getStoredUser() : null,
  profileOpen: false,
  sessionReady: false,
  isAuthenticated: () => Boolean(get().token || get().refreshToken),
  setAuth: ({ token, refreshToken, user }) => {
    if (typeof window !== 'undefined') {
      const accessToken = token ?? getAccessToken()
      if (accessToken) {
        persistAuthTokens({
          accessToken,
          refreshToken: typeof refreshToken === 'undefined' ? getRefreshToken() : refreshToken,
          user: user ?? getStoredUser(),
        })
      } else if (user) {
        getAuthStorage().setItem('user', JSON.stringify(user))
      }
    }

    set({
      token: token || null,
      refreshToken: typeof refreshToken === 'undefined' ? get().refreshToken : refreshToken || null,
      user: user ?? get().user ?? null,
    })
  },
  logout: () => {
    // Fire-and-forget: отзываем refresh на бэке (POST /auth/logout),
    // но не блокируем UI — если бэк недоступен, всё равно чистим локально.
    const refresh = getRefreshToken()
    if (refresh) {
      api
        .post('/auth/logout', {}, { headers: { Authorization: `Bearer ${refresh}` } })
        .catch(() => { /* ignore: локальная очистка всё равно выполнится */ })
    }
    if (typeof window !== 'undefined') clearAllAuth()
    set({ token: null, refreshToken: null, user: null })
  },
  syncFromStorage: () => {
    if (typeof window === 'undefined') {
      set({ token: null, refreshToken: null, user: null })
      return
    }
    set({
      token: getAccessToken(),
      refreshToken: getRefreshToken(),
      user: getStoredUser(),
    })
  },
  bootstrapSession: async () => {
    try {
      const result = await bootstrapAuthSession()
      set({
        token: result.accessToken ?? getAccessToken(),
        refreshToken: getRefreshToken(),
        user: result.user,
        sessionReady: true,
      })
    } catch {
      get().syncFromStorage()
      set({ sessionReady: true })
    }
  },
  refreshMe: async () => {
    try {
      const res = (await api.get('/auth/me')) as any
      const nextUser = (res?.data || null) as User | null
      get().setAuth({ token: get().token ?? getAccessToken(), user: nextUser })
      return nextUser
    } catch {
      return null
    }
  },
  toggleProfile: () => set((state) => ({ profileOpen: !state.profileOpen })),
  setProfileOpen: (value) => set({ profileOpen: value }),
}))
