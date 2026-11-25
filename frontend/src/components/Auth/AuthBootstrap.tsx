import type React from 'react'
import { useEffect, useState } from 'react'
import { useAuthStore } from '../../store/authStore'

type Props = { children: React.ReactNode }

/** Восстанавливает сессию при загрузке (refresh token + /auth/me). */
export default function AuthBootstrap({ children }: Props): React.ReactElement {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    useAuthStore
      .getState()
      .bootstrapSession()
      .finally(() => {
        if (!cancelled) setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (!ready) {
    return (
      <div className="min-h-screen app-bg flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-cyan-400" />
      </div>
    )
  }

  return <>{children}</>
}
