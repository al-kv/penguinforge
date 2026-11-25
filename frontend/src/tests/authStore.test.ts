import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useAuthStore } from '../store/authStore'

// Простые моки для localStorage и sessionStorage, так как тест запускается в Node
class StorageMock {
  private store: Record<string, string> = {}
  getItem(key: string) { return this.store[key] || null }
  setItem(key: string, value: string) { this.store[key] = String(value) }
  removeItem(key: string) { delete this.store[key] }
  clear() { this.store = {} }
}

const localStorageMock = new StorageMock()
const sessionStorageMock = new StorageMock()

vi.stubGlobal('localStorage', localStorageMock)
vi.stubGlobal('sessionStorage', sessionStorageMock)
vi.stubGlobal('window', {})

describe('useAuthStore', () => {
  beforeEach(() => {
    localStorageMock.clear()
    sessionStorageMock.clear()
    useAuthStore.setState({
      token: null,
      refreshToken: null,
      user: null,
      profileOpen: false,
    })
  })

  it('должен правильно инициализироваться с пустыми значениями', () => {
    const state = useAuthStore.getState()
    expect(state.token).toBeNull()
    expect(state.refreshToken).toBeNull()
    expect(state.user).toBeNull()
    expect(state.isAuthenticated()).toBe(false)
  })

  it('должен сохранять токен в localStorage при remember_me', () => {
    localStorageMock.setItem('remember_me', 'true')
    
    useAuthStore.getState().setAuth({
      token: 'access_token_123',
      refreshToken: 'refresh_token_456',
      user: { username: 'testuser', xp: 500 },
    })

    expect(localStorageMock.getItem('access_token')).toBe('access_token_123')
    expect(localStorageMock.getItem('refresh_token')).toBe('refresh_token_456')
    expect(JSON.parse(localStorageMock.getItem('user') || '{}').username).toBe('testuser')
    
    const state = useAuthStore.getState()
    expect(state.token).toBe('access_token_123')
    expect(state.refreshToken).toBe('refresh_token_456')
    expect(state.user?.username).toBe('testuser')
    expect(state.isAuthenticated()).toBe(true)
  })

  it('должен сохранять токен в sessionStorage, если remember_me отключен', () => {
    localStorageMock.setItem('remember_me', 'false')

    useAuthStore.getState().setAuth({
      token: 'session_access_token',
      refreshToken: 'session_refresh_token',
      user: { username: 'sessionuser' },
    })

    expect(sessionStorageMock.getItem('access_token')).toBe('session_access_token')
    expect(sessionStorageMock.getItem('refresh_token')).toBe('session_refresh_token')
    expect(localStorageMock.getItem('access_token')).toBeNull()
  })

  it('должен корректно очищать данные при logout', () => {
    localStorageMock.setItem('remember_me', 'true')
    useAuthStore.getState().setAuth({
      token: 'jwt_token',
      refreshToken: 'refresh_token',
      user: { username: 'user1' },
    })

    useAuthStore.getState().logout()

    expect(localStorageMock.getItem('access_token')).toBeNull()
    expect(localStorageMock.getItem('refresh_token')).toBeNull()
    expect(localStorageMock.getItem('user')).toBeNull()
    
    const state = useAuthStore.getState()
    expect(state.token).toBeNull()
    expect(state.user).toBeNull()
  })

  it('должен управлять открытием/закрытием профиля', () => {
    expect(useAuthStore.getState().profileOpen).toBe(false)
    useAuthStore.getState().toggleProfile()
    expect(useAuthStore.getState().profileOpen).toBe(true)
    useAuthStore.getState().setProfileOpen(false)
    expect(useAuthStore.getState().profileOpen).toBe(false)
  })
})
