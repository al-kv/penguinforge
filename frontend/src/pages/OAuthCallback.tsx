import { useEffect, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { saveLoginSession } from '../utils/authSession'
import Spinner from '../components/Common/Spinner'

function safeJsonParse(raw: string | null): unknown {
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function readOAuthParams(location: ReturnType<typeof useLocation>): URLSearchParams {
  const fromSearch = new URLSearchParams(location.search)
  if (fromSearch.get('access_token') || fromSearch.get('token')) return fromSearch
  const hash = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash
  const hashQuery = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : hash
  return new URLSearchParams(hashQuery)
}

export default function OAuthCallback() {
  const location = useLocation()
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)

  const params = useMemo(() => readOAuthParams(location), [location])

  useEffect(() => {
    const token = params.get('access_token') || params.get('token')
    const refreshToken = params.get('refresh_token')
    const userObj = safeJsonParse(params.get('user')) as Record<string, unknown> | null

    if (token) {
      saveLoginSession({
        accessToken: token,
        refreshToken,
        user: userObj as any,
        rememberMe: true,
      })
      setAuth({ token, refreshToken: refreshToken || undefined, user: userObj as any })
      navigate('/learning', { replace: true })
      return
    }

    navigate('/login', { replace: true })
  }, [navigate, params, setAuth])

  return (
    <div className="min-h-screen app-bg flex items-center justify-center p-6" style={{ color: 'var(--text-primary)' }}>
      <div className="forge-panel p-8 max-w-md w-full text-center">
        <Spinner className="mx-auto mb-4" />
        <div className="text-lg font-semibold forge-display">Входим в аккаунт…</div>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Подождите несколько секунд.</p>
      </div>
    </div>
  )
}
