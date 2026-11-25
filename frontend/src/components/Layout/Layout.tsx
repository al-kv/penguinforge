import type React from 'react'
import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import { forgeZoneClass, forgeZoneShellClass, getForgeZoneFromPath } from '../../utils/forgeZones'
import ToastContainer from '../Common/ToastContainer'
import { LayoutContextProvider } from './LayoutContext'
import { useAuthStore } from '../../store/authStore'
import ThemeSelector from '../Common/ThemeSelector'
import { getCareerLevelInfo } from '../../utils/careerLevel'

export type LayoutOutletContext = {
  setHeaderLeft: (node: React.ReactNode) => void
}

function ProfileDropdown(): React.ReactElement {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({})
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  const displayName = user?.username || user?.email?.split('@')[0] || 'Пользователь'
  const email = user?.email || ''
  
  const xp = typeof (user as { xp?: number })?.xp === 'number' ? (user as { xp: number }).xp : 0
  const levelInfo = getCareerLevelInfo(xp)
  const levelLabel = levelInfo.label.toUpperCase()
  const levelProgress = levelInfo.percent

  useEffect(() => {
    if (!isOpen || !buttonRef.current) return

    const syncPosition = () => {
      const rect = buttonRef.current!.getBoundingClientRect()
      setMenuStyle({
        top: rect.bottom + 8,
        right: Math.max(16, window.innerWidth - rect.right),
      })
    }

    syncPosition()
    window.addEventListener('resize', syncPosition)
    window.addEventListener('scroll', syncPosition, true)
    return () => {
      window.removeEventListener('resize', syncPosition)
      window.removeEventListener('scroll', syncPosition, true)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (dropdownRef.current?.contains(target) || buttonRef.current?.contains(target)) return
      setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen])

  const menu = isOpen
    ? createPortal(
        <>
          <div
            className="fixed inset-0 z-[120] bg-black/20"
            aria-hidden
            onClick={() => setIsOpen(false)}
          />
          <div
            ref={dropdownRef}
            role="menu"
            className="fixed z-[130] w-72 max-h-[min(80vh,calc(100vh-5rem))] overflow-y-auto overflow-x-hidden rounded-2xl border shadow-2xl forge-panel isolate"
            style={{
              ...menuStyle,
              borderColor: 'var(--glass-border)',
              boxShadow: 'var(--glass-shadow)',
            }}
          >
            <div className="p-4 border-b" style={{ borderColor: 'var(--glass-border)' }}>
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-xl overflow-hidden flex items-center justify-center shrink-0"
                  style={{ backgroundImage: 'var(--btn-gradient)' }}
                >
                  <img
                    src="https://i.pravatar.cc/150?u=profile"
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-[var(--text-primary)] text-sm truncate">{displayName}</h3>
                  {email ? (
                    <p className="text-xs text-[var(--text-secondary)] truncate">{email}</p>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex items-center gap-3">
                <div
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border shrink-0"
                  style={{ backgroundColor: 'var(--icon-accent-soft)', borderColor: 'var(--glass-border)' }}
                >
                  <svg className="w-4 h-4 text-[var(--icon-accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span className="text-xs font-bold text-[var(--icon-accent)]">{levelLabel}</span>
                </div>
                <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--track-bg)', border: '1px solid var(--track-border)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${levelProgress}%`, backgroundImage: 'linear-gradient(90deg, var(--chart-accent-1), var(--chart-accent-2))' }}
                  />
                </div>
              </div>
            </div>

            <div className="p-2">
              <Link
                to="/learning"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors hover:bg-white/[0.05]"
                style={{ color: 'var(--text-primary)' }}
              >
                <svg className="w-5 h-5 text-[var(--icon-accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <span className="text-sm">Личный кабинет</span>
              </Link>

              <Link
                to="/profile"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors hover:bg-white/[0.05]"
                style={{ color: 'var(--text-primary)' }}
              >
                <svg className="w-5 h-5 text-[var(--icon-accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span className="text-sm">Настройки</span>
              </Link>

              <Link
                to="/analytics"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors hover:bg-white/[0.05]"
                style={{ color: 'var(--text-primary)' }}
              >
                <svg className="w-5 h-5 text-[var(--icon-accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2z" />
                </svg>
                <span className="text-sm">Аналитика</span>
              </Link>

              <div className="h-px my-2" style={{ backgroundColor: 'var(--glass-border)' }} />

              <div className="px-3 py-2.5">
                <ThemeSelector variant="compact" />
              </div>

              <div className="h-px my-2" style={{ backgroundColor: 'var(--glass-border)' }} />

              <button
                type="button"
                onClick={() => {
                  logout()
                  setIsOpen(false)
                  navigate('/')
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[#a1a1aa] hover:bg-[#a1a1aa]/10 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span className="text-sm">Выйти из системы</span>
              </button>
            </div>
          </div>
        </>,
        document.body,
      )
    : null

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className="h-10 w-10 rounded-xl overflow-hidden flex items-center justify-center text-white font-semibold shrink-0 ring-2 transition-all forge-emblem"
        style={{ borderColor: 'var(--glass-border)' }}
        aria-expanded={isOpen}
        aria-haspopup="menu"
      >
        <img
          src="https://i.pravatar.cc/150?u=profile"
          alt={displayName}
          className="w-full h-full object-cover"
        />
      </button>
      {menu}
    </div>
  )
}

function TopBarRight(): React.ReactElement {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        className="h-11 w-11 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg)] hover:border-[var(--ring)] hover:shadow-[0_0_20px_-10px_var(--glow-color)] transition-all flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        aria-label="Уведомления"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 10-12 0c0 7-3 7-3 7h18s-3 0-3-7" />
          <path d="M13.73 21a2 2 0 01-3.46 0" />
        </svg>
      </button>

      <ProfileDropdown />
    </div>
  )
}

export default function Layout(): React.ReactElement {
  const location = useLocation()
  const forgeZone = getForgeZoneFromPath(location.pathname)
  const [headerLeft, setHeaderLeft] = useState<React.ReactNode>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sidebar_collapsed') === '1'
    } catch {
      return false
    }
  })

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('sidebar_collapsed', next ? '1' : '0')
      } catch {
        // игнорируем
      }
      return next
    })
  }

  return (
    <div className="min-h-screen text-[var(--text-primary)] relative app-shell">
      <div className="app-bg fixed inset-0 pointer-events-none" style={{ zIndex: 0 }} />

      {/* Grid overlay removed — caused visible stripes through glass panels */}

      <div
        className={`app-shell-grid min-h-screen relative transition-all duration-300 ${
          sidebarCollapsed ? 'app-shell-grid--collapsed' : ''
        }`}
      >
        <div className="relative z-30 overflow-visible">
          <Sidebar collapsed={sidebarCollapsed} onToggleCollapsed={toggleSidebar} />
        </div>
        <div className={`min-h-screen min-w-0 flex flex-col ${forgeZoneShellClass(forgeZone)}`}>
          <ToastContainer />
          <div className={`shrink-0 z-30 px-6 sm:px-8 pt-6 sm:pt-8 ${forgeZoneClass(forgeZone)}`}>
            <div className="forge-app-topbar forge-app-topbar--slot">
              <div className="flex items-start justify-between gap-4 max-w-7xl mx-auto">
                <div className="min-w-0 flex-1">{headerLeft}</div>
                <TopBarRight />
              </div>
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto">
            <main className="px-6 sm:px-8 pb-6 sm:pb-8">
              <LayoutContextProvider value={{ inHeaderExpanded: false }}>
                <div className={forgeZoneClass(forgeZone)}>
                  <div className="w-full flex justify-center">
                    <div className="w-full max-w-7xl app-page-shell">
                      <Outlet context={{ setHeaderLeft }} />
                    </div>
                  </div>
                </div>
              </LayoutContextProvider>
            </main>
          </div>
        </div>
      </div>
    </div>
  )
}
