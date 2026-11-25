import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import logo from '../components/logo/Penguinforgelogonofon.png'
import {
  LandingCardsTeaser,
  LandingCareerPaths,
  LandingCtaSection,
  LandingLabDemo,
  LandingPathSection,
  LandingSimulatorDemo,
} from '../components/landing/LandingProductSections'
import LandingHero from '../components/landing/LandingHero'
// LandingHeroScene / ForgeAmbientBackdrop intentionally disabled for plain landing
import { IconArrowRight } from '../components/Common/ForgeIcons'
import { LandingAuthProvider } from '../components/landing/LandingAuth'
import { useAuthStore } from '../store/authStore'
import { hasAuthSession } from '../utils/authStorage'
import { getCareerLevelInfo } from '../utils/careerLevel'

// Компонент выпадающего меню профиля для лендинга
function LandingProfileDropdown(): React.ReactElement {
  const [isOpen, setIsOpen] = React.useState(false)
  const [darkMode, setDarkMode] = React.useState(true)
  const dropdownRef = React.useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  
  const displayName = user?.username || user?.email || 'User'
  const email = user?.email || 'user@forge.com'
  
  const xp = typeof (user as { xp?: number })?.xp === 'number' ? (user as { xp: number }).xp : 0
  const levelInfo = getCareerLevelInfo(xp)
  const levelLabel = levelInfo.label.toUpperCase()
  const levelProgress = levelInfo.percent

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="h-10 w-10 rounded-full overflow-hidden flex items-center justify-center font-semibold shrink-0 ring-2 transition-all"
        style={{ backgroundImage: 'var(--btn-gradient)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
      >
        <img 
          src="https://i.pravatar.cc/150?u=profile" 
          alt={displayName}
          className="w-full h-full object-cover"
        />
      </button>

      {isOpen && (
        <div
          className="absolute right-0 top-12 w-72 rounded-2xl border shadow-2xl overflow-hidden z-50 forge-panel"
          style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg-strong)', boxShadow: 'var(--glass-shadow)' }}
        >
          <div className="p-4 border-b" style={{ borderColor: 'var(--glass-border)' }}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl overflow-hidden flex items-center justify-center shrink-0 ring-1" style={{ borderColor: 'var(--glass-border)', background: 'var(--icon-accent-soft)' }}>
                <img 
                  src="https://i.pravatar.cc/150?u=profile" 
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-[var(--text-primary)] text-sm truncate">{displayName}</h3>
                <p className="text-xs text-[var(--text-secondary)] truncate">{email}</p>
              </div>
            </div>
            
            <div className="mt-3 flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border" style={{ backgroundColor: 'var(--icon-accent-soft)', borderColor: 'var(--glass-border)' }}>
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
            <Link to="/learning" onClick={() => setIsOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-[var(--text-primary)] hover:bg-white/[0.04]">
              <svg className="w-5 h-5 text-[var(--icon-accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span className="text-sm">Личный кабинет</span>
            </Link>
            
            <Link to="/profile" onClick={() => setIsOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-[var(--text-primary)] hover:bg-white/[0.04]">
              <svg className="w-5 h-5 text-[var(--icon-accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="text-sm">Настройки</span>
            </Link>
            
            <Link to="/analytics" onClick={() => setIsOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-[var(--text-primary)] hover:bg-white/[0.04]">
              <svg className="w-5 h-5 text-[var(--icon-accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2z" />
              </svg>
              <span className="text-sm">Аналитика</span>
            </Link>
            
            <div className="h-px my-2" style={{ backgroundColor: 'var(--glass-border)' }} />
            
            <div className="flex items-center justify-between px-3 py-2.5">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-[var(--icon-accent)]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M21.64,13a1,1,0,0,0-1.05-.14,8.05,8.05,0,0,1-3.37.73A8.15,8.15,0,0,1,9.08,5.49a8.59,8.59,0,0,1,.25-2A1,1,0,0,0,8,2.36,10.14,10.14,0,1,0,22,14.05,1,1,0,0,0,21.64,13Zm-9.5,6.69A8.14,8.14,0,0,1,7.08,5.22v.27A10.15,10.15,0,0,0,17.22,15.63a9.79,9.79,0,0,0,2.1-.22A8.11,8.11,0,0,1,12.14,19.73Z" />
                </svg>
                <span className="text-sm text-[var(--text-secondary)]">Темная тема</span>
              </div>
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="relative w-12 h-6 rounded-full transition-colors"
                style={{ backgroundColor: darkMode ? 'var(--icon-accent)' : 'var(--track-bg)' }}
              >
                <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${darkMode ? 'left-7' : 'left-1'}`} />
              </button>
            </div>
            
            <div className="h-px my-2" style={{ backgroundColor: 'var(--glass-border)' }} />
            
            <button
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
      )}
    </div>
  )
}


export default function Landing(): React.ReactElement {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const reduceMotion = useReducedMotion()
  const isAuthenticated = !!user || hasAuthSession()

  const handleLoginClick = () => {
    navigate(isAuthenticated ? '/learning' : '/login')
  }

  return (
    <LandingAuthProvider authenticated={isAuthenticated}>
    <div
      className="landing-page landing-page--plain min-h-screen relative overflow-hidden"
      style={{ background: 'var(--page-bg)' }}
    >
      <div>
        <header className="forge-nav">
          <div className="forge-nav-inner">
              <div className="flex items-center gap-3 min-w-0">
                <button
                onClick={() => navigate('/')}
                className="shrink-0 h-9 w-9 rounded-full overflow-hidden cursor-pointer ring-1 ring-[var(--glass-border)] hover:ring-[var(--ring)] transition-all"
                >
                  <img src={logo} alt="PenguinForge" className="h-full w-full object-cover" />
                </button>
                <button 
                onClick={() => navigate('/')}
                className="font-semibold tracking-tight text-[var(--text-primary)] truncate cursor-pointer hover:opacity-80 transition-opacity"
                >
                  PenguinForge
                </button>
              </div>

            <nav className="hidden lg:flex items-center gap-7 text-sm text-[var(--text-secondary)]">
              <a href="#career-paths" className="landing-nav-link">Пути</a>
              <a href="#lab" className="landing-nav-link">Лаборатория</a>
              <a href="#simulator" className="landing-nav-link">Симулятор</a>
              <a href="#trainers" className="landing-nav-link">Тренажёры</a>
            </nav>

            <div className="flex items-center gap-2 sm:gap-3">
              <button type="button" onClick={handleLoginClick} className="forge-btn-ghost px-3 py-2">
                {isAuthenticated ? 'Кабинет' : 'Войти'}
              </button>
              {isAuthenticated ? (
                <Link to="/terminal" className="forge-btn-primary text-sm !py-2.5 !px-5">
                  Терминал
                  <IconArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <Link to="/register" className="forge-btn-primary text-sm !py-2.5 !px-5">
                  Начать
                  <IconArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>
        </header>
      </div>

      <main>
        <LandingHero isAuthenticated={isAuthenticated} />

        <LandingCareerPaths />
        <LandingLabDemo />
        <LandingSimulatorDemo />
        <LandingPathSection />
        <LandingCardsTeaser />
        <LandingCtaSection isAuthenticated={isAuthenticated} />

      </main>

      {/* Footer */}
      <footer className="relative border-t border-[var(--glass-border)]" style={{ backgroundColor: 'var(--page-bg)' }}>
        <div className="max-w-7xl mx-auto px-6 py-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => navigate('/')}
                className="w-8 h-8 rounded-lg overflow-hidden bg-white/5 border border-white/10 cursor-pointer hover:opacity-80 transition-opacity"
              >
                <img src={logo} alt="PenguinForge" className="w-full h-full object-cover" />
              </button>
              <button 
                onClick={() => navigate('/')}
                className="text-sm font-semibold text-[var(--text-primary)] cursor-pointer hover:opacity-80 transition-opacity"
              >
                PenguinForge
              </button>
            </div>

            <nav className="hidden md:flex items-center gap-8 text-sm text-[var(--text-secondary)]">
              <Link to="/privacy" className="hover:text-[var(--text-primary)] transition-colors">Политика конфиденциальности</Link>
              <Link to="/terms" className="hover:text-[var(--text-primary)] transition-colors">Условия использования</Link>
              <a href="#contact" className="hover:text-[var(--text-primary)] transition-colors">Связаться с нами</a>
            </nav>

            <div className="flex items-center gap-3">
              <button className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-all">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 4 3 11l7 2 2 7 3-4 5 4 1-16Z" />
                </svg>
              </button>
              <button className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-all">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <path d="M8.6 13.5 15.4 17.5" />
                  <path d="M15.4 6.5 8.6 10.5" />
                </svg>
              </button>
              <button className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-all">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16v16H4z" />
                  <path d="m22 6-10 7L2 6" />
                </svg>
              </button>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-[var(--glass-border)] text-center text-xs text-[var(--text-secondary)]">
            © {new Date().getFullYear()} PenguinForge. Все права защищены. Создано для будущего DevOps.
          </div>
        </div>
      </footer>
    </div>
    </LandingAuthProvider>
  )
}
