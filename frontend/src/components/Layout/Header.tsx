import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../store/authStore'
import { useDashboardStore } from '../../store/dashboardStore'
import { toast } from '../../store/toastStore'
import api from '../../services/api'
import { LayoutContextProvider } from './LayoutContext'
import MiniDonutChart from '../Dashboard/MiniDonutChart'

// Стандартные варианты аватарок
const AVATAR_OPTIONS = ['🐧', '🐱', '🐶', '🦊', '🐼', '🐨', '🦁', '🐯', '🦅', '🦉', '🐙', '🦋', '🔥', '⚡', '💎', '🎯', '🚀', '🌟']

export default function Header({
  expandedLeftContent,
}: {
  expandedLeftContent?: React.ReactNode
}): React.ReactElement {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user) || {}
  const toggleProfile = useAuthStore(state => state.toggleProfile)
  const profileOpen = useAuthStore(state => state.profileOpen)
  const setProfileOpen = useAuthStore(state => state.setProfileOpen)
  const stats = useDashboardStore((s) => s.stats)
  const setDashboardStats = useDashboardStore((s) => s.setStats)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [headerQuery, setHeaderQuery] = useState('')
  // Состояния аватарки
  const [selectedAvatar, setSelectedAvatar] = useState(() => localStorage.getItem('userAvatar') || '')
  const [avatarImage, setAvatarImage] = useState(() => localStorage.getItem('userAvatarImage') || '')
  const [showAvatarPicker, setShowAvatarPicker] = useState(false)
  const [showAvatarModal, setShowAvatarModal] = useState(false)
  const [showSettingsPanel, setShowSettingsPanel] = useState(false)
  const [xpPreview, setXpPreview] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Состояние переключателя темы
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('theme') === 'dark')

  // Состояние переключателя языка
  const [langOpen, setLangOpen] = useState(false)
  const langRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    localStorage.setItem('theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  useEffect(() => {
    if (!langOpen) return
    const onPointerDown = (e: PointerEvent) => {
      const el = langRef.current
      if (!el) return
      if (e.target instanceof Node && el.contains(e.target)) return
      setLangOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [langOpen])

  useEffect(() => {
    if (!profileOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [profileOpen])

  // Обработчики аватарки
  const handleAvatarSelect = (avatar: string) => {
    setSelectedAvatar(avatar)
    setAvatarImage('')
    localStorage.setItem('userAvatar', avatar)
    localStorage.removeItem('userAvatarImage')
    setShowAvatarPicker(false)
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        const base64 = reader.result as string
        setAvatarImage(base64)
        setSelectedAvatar('')
        localStorage.setItem('userAvatarImage', base64)
        localStorage.removeItem('userAvatar')
      }
      reader.readAsDataURL(file)
    }
  }

  const handleRemoveAvatar = () => {
    setSelectedAvatar('')
    setAvatarImage('')
    localStorage.removeItem('userAvatar')
    localStorage.removeItem('userAvatarImage')
    setShowAvatarPicker(false)
  }

  // Получаем отображаемую аватарку
  const displayAvatar = avatarImage || selectedAvatar || (user.username || user.email || 'U').slice(0, 1).toUpperCase()
  const isImageAvatar = !!avatarImage

  const levelRaw = (user as any)?.current_level as 'junior' | 'middle' | 'senior' | undefined
  const xpRaw = typeof (user as any)?.xp === 'number' ? ((user as any).xp as number) : undefined

  const thresholds = {
    junior: 0,
    middle: 1500,
    senior: 5000,
  }

  const derivedLevel = (() => {
    if (!xpRaw) return 'junior'
    if (xpRaw >= thresholds.senior) return 'senior'
    if (xpRaw >= thresholds.middle) return 'middle'
    return 'junior'
  })()

  const level = (levelRaw || derivedLevel) as 'junior' | 'middle' | 'senior'
  const xp = typeof xpPreview === 'number' ? xpPreview : (xpRaw ?? 0)

  const nextLevel = level === 'junior' ? 'middle' : level === 'middle' ? 'senior' : null
  const progressPct = (() => {
    if (level === 'junior') return Math.min(100, ((xp - thresholds.junior) / (thresholds.middle - thresholds.junior)) * 100)
    if (level === 'middle') return Math.min(100, ((xp - thresholds.middle) / (thresholds.senior - thresholds.middle)) * 100)
    return 100
  })()
  const xpToNext = (() => {
    if (!nextLevel) return 0
    return Math.max(0, thresholds[nextLevel] - xp)
  })()

  const currentLang = i18n.language === 'ru' ? 'ru' : 'en'

  const handleSelectLanguage = (next: string) => {
    i18n.changeLanguage(next)
    setLangOpen(false)
  }

  const handleLogout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  const handleNavClick = () => {
    setProfileOpen(false)
    setMobileOpen(false)
  }

  const desktopNavLinkClassName = ({ isActive }: { isActive: boolean }) => {
    return [
      'relative inline-flex items-center px-2 py-2 transition-colors',
      'after:content-[""] after:absolute after:left-1/2 after:-translate-x-1/2 after:bottom-0 after:h-[2px] after:rounded-full',
      'after:bg-gradient-to-r after:from-[var(--accent-pink)] after:via-[var(--accent-purple)] after:to-[var(--accent-cyan)]',
      'after:w-full after:origin-center after:scale-x-0 after:transition-transform after:duration-200',
      isActive
        ? 'text-slate-950 dark:text-white after:scale-x-100'
        : 'text-slate-700 hover:text-slate-950 dark:text-white/80 dark:hover:text-white glass-focus hover:after:scale-x-100',
    ].join(' ')
  }

  const mobileNavLinkClassName = ({ isActive }: { isActive: boolean }) => {
    return [
      'min-h-11 inline-flex items-center px-3 py-2 rounded-xl glass-btn glass-focus transition-all',
      isActive
        ? 'glass-accent text-white shadow-md'
        : 'glass-chip text-slate-950 dark:text-white hover:glass-panel',
    ].join(' ')
  }

  useEffect(() => {
    if (!profileOpen) return
    if (stats) return
    let cancelled = false
    ;(async () => {
      try {
        const [analyticsRes, flashcardsRes] = (await Promise.all([
          api.get('/analytics/stats'),
          api.get('/flashcards/stats'),
        ])) as any
        if (cancelled) return
        const analytics = (analyticsRes?.data || {}) as any
        const flashcards = (flashcardsRes?.data || {}) as any
        setDashboardStats({
          due_today: Number(analytics?.due_today || 0),
          total_cards: Number(flashcards?.total_reviewed || 0),
          mature_cards: Number(flashcards?.total_learned || 0),
          success_rate: Number(analytics?.success_rate || 0),
        })
      } catch {
        if (cancelled) return
        setDashboardStats(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [profileOpen, setDashboardStats, stats])


  return (
    <>
      <header
        className={
          profileOpen
            ? 'fixed inset-0 z-50 overflow-hidden'
            : 'sticky top-0 z-40'
        }
      >
        <div className="max-w-7xl mx-auto px-4 pt-4 h-full">
          <div
            className={`glass-panel-strong rounded-3xl ${profileOpen ? 'h-[calc(100vh-2rem)] overflow-hidden' : ''}`}
          >
            {/* Main grid: when profileOpen, has 2 rows; otherwise 1 row */}
            <div className={`grid grid-cols-12 ${profileOpen ? '' : ''}`}>
              {/* Row 1, Col 1-9: Logo, search, nav */}
              <div className="col-span-6 sm:col-span-7 lg:col-span-9 px-3 sm:px-4 py-2 sm:py-3 min-h-[56px] flex items-center">
                <div className="flex items-center gap-4 min-w-0 w-full">
                  <Link
                    to="/learning"
                    className="text-xl font-bold tracking-tight shrink-0 [@media(max-width:399px)]:hidden ml-4"
                  >
                    {t('app.name')}
                  </Link>

                  <div className="hidden md:block flex-1 min-w-0 relative">
                    <nav className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-5 min-w-0">
                      <NavLink to="/learning" onClick={handleNavClick} className={desktopNavLinkClassName}>
                        {t('nav.dashboard')}
                      </NavLink>
                      <span className="h-4 w-px bg-white/10" aria-hidden="true" />
                      <NavLink to="/man" onClick={handleNavClick} className={desktopNavLinkClassName}>
                        MAN
                      </NavLink>
                      <span className="h-4 w-px bg-white/10" aria-hidden="true" />
                      <NavLink to="/commands" onClick={handleNavClick} className={desktopNavLinkClassName}>
                        {t('nav.commands', 'Команды')}
                      </NavLink>
                      <span className="h-4 w-px bg-white/10" aria-hidden="true" />
                      <NavLink to="/flashcards/review" onClick={handleNavClick} className={desktopNavLinkClassName}>
                        {t('nav.flashcards')}
                      </NavLink>
                      <span className="h-4 w-px bg-white/10" aria-hidden="true" />
                      <NavLink to="/exercises" onClick={handleNavClick} className={desktopNavLinkClassName}>
                        {t('nav.exercises')}
                      </NavLink>
                      <span className="h-4 w-px bg-white/10" aria-hidden="true" />
                      <NavLink to="/analytics" onClick={handleNavClick} className={desktopNavLinkClassName}>
                        {t('nav.analytics')}
                      </NavLink>
                      <span className="h-4 w-px bg-white/10" aria-hidden="true" />
                      <NavLink to="/reviews" onClick={handleNavClick} className={desktopNavLinkClassName}>
                        {t('nav.reviews', 'Отзывы')}
                      </NavLink>
                    </nav>
                  </div>
                </div>
              </div>

              {/* Row 1, Col 10-12: Profile controls */}
              <div className="col-span-6 sm:col-span-5 lg:col-span-3 flex items-center justify-end gap-2 sm:gap-3 shrink-0 px-3 sm:px-4 py-2 sm:py-3">
                <>
                  <button
                    type="button"
                    onClick={() => setMobileOpen((v) => !v)}
                    className="md:hidden ui-icon-btn glass-focus relative overflow-hidden shrink-0 flex-none min-w-11 min-h-11 w-11 h-11"
                    aria-label={t('nav.toggle')}
                    aria-expanded={mobileOpen}
                  >
                    <span
                      className="absolute inset-0 opacity-70"
                      style={{
                        background:
                          'radial-gradient(circle at 30% 20%, rgba(255,45,117,0.30), transparent 60%), radial-gradient(circle at 70% 80%, rgba(6,182,212,0.22), transparent 55%)',
                      }}
                      aria-hidden="true"
                    />
                    <span
                      className="relative h-5 w-6 block"
                      aria-hidden="true"
                    >
                      <span
                        className={`absolute left-0 top-0 h-[2px] w-full rounded-full transition-transform duration-200 origin-center ${
                          mobileOpen ? 'translate-y-[9px] rotate-45' : 'translate-y-0 rotate-0'
                        }`}
                        style={{ background: 'linear-gradient(90deg, var(--accent-pink), var(--accent-purple), var(--accent-cyan))' }}
                      />
                      <span
                        className={`absolute left-0 top-1/2 -translate-y-1/2 h-[2px] w-full rounded-full transition-all duration-200 ${
                          mobileOpen ? 'opacity-0 scale-x-0' : 'opacity-100 scale-x-100'
                        }`}
                        style={{ background: 'linear-gradient(90deg, var(--accent-pink), var(--accent-purple), var(--accent-cyan))' }}
                      />
                      <span
                        className={`absolute left-0 bottom-0 h-[2px] w-full rounded-full transition-transform duration-200 origin-center ${
                          mobileOpen ? '-translate-y-[9px] -rotate-45' : 'translate-y-0 rotate-0'
                        }`}
                        style={{ background: 'linear-gradient(90deg, var(--accent-pink), var(--accent-purple), var(--accent-cyan))' }}
                      />
                    </span>
                  </button>

                  <div ref={langRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setLangOpen((v) => !v)}
                      className="min-h-10 min-w-10 px-3 py-2 rounded-xl glass-chip glass-btn glass-focus inline-flex items-center justify-center gap-1 text-slate-900 dark:text-white text-xs"
                      aria-label={t('language.label')}
                      aria-haspopup="menu"
                      aria-expanded={langOpen}
                    >
                      <span className="font-semibold">{currentLang.toUpperCase()}</span>
                      <span className="opacity-80">▾</span>
                    </button>

                    {langOpen && (
                      <div role="menu" className="absolute right-0 mt-2 w-44 rounded-xl overflow-hidden glass-panel z-50">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleSelectLanguage('ru')}
                          className={`w-full text-left px-4 py-3 text-slate-900/90 dark:text-white/90 hover:bg-black/5 dark:hover:bg-white/10 active:bg-black/10 dark:active:bg-white/15 ${
                            currentLang === 'ru' ? 'font-semibold' : ''
                          }`}
                        >
                          (RU) {t('language.russian')}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleSelectLanguage('en')}
                          className={`w-full text-left px-4 py-3 text-slate-900/90 dark:text-white/90 hover:bg-black/5 dark:hover:bg-white/10 active:bg-black/10 dark:active:bg-white/15 ${
                            currentLang === 'en' ? 'font-semibold' : ''
                          }`}
                        >
                          (EN) {t('language.english')}
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setDarkMode((v) => !v)}
                    className="min-h-10 min-w-10 inline-flex items-center justify-center p-2 rounded-xl glass-chip glass-btn glass-focus"
                    aria-label={t('common.toggleDarkMode')}
                  >
                    {darkMode ? (
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="text-slate-900/80 dark:text-white/90"
                      >
                        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
                      </svg>
                    ) : (
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="text-slate-900/80 dark:text-white/90"
                      >
                        <circle cx="12" cy="12" r="4" />
                        <path d="M12 2v2" />
                        <path d="M12 20v2" />
                        <path d="M4.93 4.93l1.41 1.41" />
                        <path d="M17.66 17.66l1.41 1.41" />
                        <path d="M2 12h2" />
                        <path d="M20 12h2" />
                        <path d="M4.93 19.07l1.41-1.41" />
                        <path d="M17.66 6.34l1.41-1.41" />
                      </svg>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleProfile}
                      className="ui-icon-btn glass-focus relative overflow-hidden"
                      aria-label={t('header.openProfile')}
                      aria-expanded={profileOpen}
                    >
                      <div
                        className="absolute inset-[6px] rounded-2xl"
                        style={{
                          border: '2px dashed rgba(255, 255, 255, 0.22)',
                        }}
                        aria-hidden="true"
                      />
                      <div className="absolute inset-[10px] rounded-2xl glass-accent" aria-hidden="true" />
                      <span className="relative z-10 text-white font-bold">
                        {(user.username || user.email || 'U').slice(0, 1).toUpperCase()}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleProfile}
                      className="ui-icon-btn glass-focus h-10 w-10 hidden sm:inline-flex"
                      aria-label={t('header.openProfile')}
                      aria-expanded={profileOpen}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className={`h-5 w-5 transition-transform duration-200 ${profileOpen ? 'rotate-180' : 'rotate-0'}`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </button>
                  </div>
                </>
              </div>
            </div>

            {/* Row 2: Simple message when profileOpen */}

          {/* Mobile menu - outside the main grid */}
          {mobileOpen && (
            <nav className="md:hidden border-t glass-divider px-4 pb-4">
              <div className="flex flex-col gap-2 pt-3">
                <NavLink to="/learning" onClick={handleNavClick} className={mobileNavLinkClassName}>
                  {t('nav.dashboard')}
                </NavLink>
                <NavLink to="/man" onClick={handleNavClick} className={mobileNavLinkClassName}>
                  MAN
                </NavLink>
                <NavLink to="/commands" onClick={handleNavClick} className={mobileNavLinkClassName}>
                  {t('nav.commands', 'Команды')}
                </NavLink>
                <NavLink to="/flashcards/review" onClick={handleNavClick} className={mobileNavLinkClassName}>
                  {t('nav.flashcards')}
                </NavLink>
                <NavLink to="/exercises" onClick={handleNavClick} className={mobileNavLinkClassName}>
                  {t('nav.exercises')}
                </NavLink>
                <NavLink to="/analytics" onClick={handleNavClick} className={mobileNavLinkClassName}>
                  {t('nav.analytics')}
                </NavLink>
                <NavLink to="/reviews" onClick={handleNavClick} className={mobileNavLinkClassName}>
                  {t('nav.reviews', 'Отзывы')}
                </NavLink>
              </div>
            </nav>
          )}
        </div>
      </div>
    </header>

    {/* Avatar Full View Modal */}
    {showAvatarModal && (
      <div 
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
        onClick={() => setShowAvatarModal(false)}
      >
        <div className="relative max-w-md w-full mx-4">
          <button
            onClick={() => setShowAvatarModal(false)}
            className="absolute -top-12 right-0 text-white/80 hover:text-white"
          >
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          
          <div className="aspect-square rounded-3xl overflow-hidden bg-gradient-to-br from-[#2dd4bf]/20 to-[#14b8a6]/20 flex items-center justify-center">
            {isImageAvatar ? (
              <img 
                src={avatarImage} 
                alt="Avatar" 
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-9xl">
                {displayAvatar}
              </div>
            )}
          </div>
          
          <div className="mt-4 text-center text-white">
            <div className="font-bold text-lg">{user.username || user.email || t('common.user')}</div>
            <button
              onClick={(e) => {
                e.stopPropagation()
                setShowAvatarModal(false)
                setShowAvatarPicker(true)
              }}
              className="mt-4 px-6 py-2 rounded-full glass-accent text-white text-sm font-medium hover:scale-105 transition-transform shadow-lg"
            >
              {t('header.changeAvatar', 'Сменить аватар')}
            </button>
          </div>
        </div>
      </div>
    )}
  </>
)
}
