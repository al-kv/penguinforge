import type React from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import api from '../services/api'
import { saveLoginSession } from '../utils/authSession'
import { getRedirectFromSearch, loginLinkFor, registerLinkFor } from '../utils/appLinks'
import { toast } from '../store/toastStore'
import { useAuthStore } from '../store/authStore'
import TiltedCard from '../components/TiltedCard'

type SvgProps = React.SVGProps<SVGSVGElement>

type LoginPanelMode = 'login' | 'forgot'

function IconGoogle(props: SvgProps) {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" {...props}>
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303C33.648 32.658 29.266 36 24 36c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.963 3.037l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.651-.389-3.917z" />
      <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 16.108 19.0 12 24 12c3.059 0 5.842 1.154 7.963 3.037l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 7.671 6.306 14.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.197l-6.191-5.238C29.207 35.091 26.715 36 24 36c-5.245 0-9.612-3.316-11.279-7.946l-6.52 5.025C9.518 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.257-2.262 4.18-4.085 5.565l.003-.002 6.191 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.651-.389-3.917z" />
    </svg>
  )
}

function IconYandex(props: SvgProps) {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" {...props}>
      <circle cx="24" cy="24" r="20" fill="#FF0000" />
      <path fill="#FFFFFF" d="M24.8 35h-3.2V27.3l-7.3-12.2h3.7l5.2 8.8 5.2-8.8h3.7l-7.3 12.2V35z" />
    </svg>
  )
}

function IconVK(props: SvgProps) {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" {...props}>
      <path fill="#0077FF" d="M24 4C12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20S35.045 4 24 4zm10.53 28.34h-3.23c-1.24 0-1.62-1.0-3.85-3.23-1.94-1.83-2.79-2.06-3.26-2.06-.66 0-.84.19-.84 1.11v2.94c0 .78-.25 1.24-2.3 1.24-3.4 0-7.17-2.06-9.82-5.86C7.2 20.61 6.4 16.5 6.4 15.71c0-.43.16-.83.99-.83h3.23c.82 0 1.13.36 1.45 1.24 1.62 4.68 4.33 8.79 5.45 8.79.43 0 .62-.2.62-1.31v-4.8c-.13-2.2-.78-2.38-.78-3.16 0-.39.31-.75.8-.75h5.08c.69 0 .94.36.94 1.16v6.48c0 .69.29.94.49.94.43 0 .78-.25 1.56-1.03 2.42-2.73 4.16-6.95 4.16-6.95.23-.5.52-.97 1.24-.97h3.23c.97 0 1.18.5.97 1.16-.39 1.8-4.2 7.17-4.2 7.17-.34.55-.47.8 0 1.42.34.46 1.47 1.44 2.22 2.29 1.36 1.54 2.4 2.83 2.68 3.72.26.89-.18 1.33-1.07 1.33z" />
    </svg>
  )
}

function IconGitHub(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.203 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
    </svg>
  )
}
function IconTelegram(props: SvgProps) {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" {...props}>
      <path fill="#29B6F6" d="M24 4C12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20S35.045 4 24 4z" />
      <path fill="#fff" d="M34.92 14.77c.22-1.45-1.1-2.26-2.28-1.78L11.3 21.24c-1.47.58-1.45 2.66.03 3.2l5.72 2.07 13.29-8.38c.63-.39 1.2.16.73.6l-10.78 9.72-.41 6.06c.6 0 .86-.27 1.18-.59l2.83-2.75 5.88 4.35c1.08.6 1.86.29 2.13-1.0l4.02-18.75z" />
    </svg>
  )
}

function IconEnvelope(props: SvgProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M4 6.5C4 5.12 5.12 4 6.5 4h11C18.88 4 20 5.12 20 6.5v11c0 1.38-1.12 2.5-2.5 2.5h-11C5.12 20 4 18.88 4 17.5v-11Z" stroke="currentColor" strokeWidth="1.5" />
      <path d="m6.5 7 5.5 4 5.5-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconLock(props: SvgProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M7 10V8a5 5 0 0 1 10 0v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7.5 10h9A2.5 2.5 0 0 1 19 12.5v5A2.5 2.5 0 0 1 16.5 20h-9A2.5 2.5 0 0 1 5 17.5v-5A2.5 2.5 0 0 1 7.5 10Z" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function IconUser(props: SvgProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.5" />
      <path d="M4 20c0-4 4-6 8-6s8 2 8 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

export default function Auth(): React.ReactElement {
  const MotionDiv = motion.div
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const setAuth = useAuthStore((s) => s.setAuth)
  const logout = useAuthStore((s) => s.logout)

  const isRegister = useMemo(() => location.pathname === '/register', [location.pathname])
  const postAuthRedirect = useMemo(() => getRedirectFromSearch(location.search), [location.search])
  const loginPath = postAuthRedirect ? loginLinkFor(postAuthRedirect) : '/login'
  const registerPath = postAuthRedirect ? registerLinkFor(postAuthRedirect) : '/register'

  const [email, setEmail] = useState(() => localStorage.getItem('saved_email') || '')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [rememberMe, setRememberMe] = useState(() => {
    const saved = localStorage.getItem('remember_me')
    return saved === null ? true : saved === 'true'
  })
  const [loginMode, setLoginMode] = useState<LoginPanelMode>('login')
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('')
  const [langOpen, setLangOpen] = useState(false)
  const langRef = useRef<HTMLDivElement | null>(null)

  const currentLang = i18n.language === 'ru' ? 'ru' : 'en'

  const handleSelectLanguage = (next: string) => {
    i18n.changeLanguage(next)
    setLangOpen(false)
  }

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
    setError('')
    setLoginMode('login')
    setRecoveryIdentifier('')
  }, [isRegister])

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const identifier = (username || email).trim()
      const emailTrimmed = email.trim()
      const passwordTrimmed = password
      const loginEmail = (emailTrimmed || identifier).trim()
      const response = await api.post('/auth/login', { email: loginEmail, password: passwordTrimmed, remember_me: rememberMe })
      saveLoginSession({
        accessToken: response.data.access_token,
        refreshToken: response.data.refresh_token,
        user: response.data.user,
        rememberMe,
        savedEmail: email.trim() || username.trim(),
      })
      setAuth({ token: response.data.access_token, refreshToken: response.data.refresh_token, user: response.data.user })
      toast().success(t('auth.loggedIn'))
      const hasAfterRegisterFlag =
        typeof window !== 'undefined' && Boolean(sessionStorage.getItem('after_register_username'))

      if (hasAfterRegisterFlag) {
        sessionStorage.removeItem('after_register_username')
        navigate(postAuthRedirect || '/learning')
        return
      }

      navigate(postAuthRedirect || '/learning')
    } catch (err: any) {
      const status = err?.response?.status
      const backendError = err?.response?.data?.error || ''
      let msg: string
      
      // Сетевые ошибки
      if (err?.isSSLError || err?.code === 'ERR_CERT_AUTHORITY_INVALID' || err?.message?.includes('CERT_AUTHORITY_INVALID')) {
        msg = 'Ошибка SSL сертификата сервера panel.mylink-tech-website.ru. Попробуйте:\n1. Обновить страницу\n2. Проверить настройки безопасности браузера\n3. Обратиться к администратору для исправления сертификата'
      } else if (err?.code === 'ERR_NETWORK' || err?.message?.includes('Network Error')) {
        msg = 'Сервер недоступен. Проверьте подключение к интернету.'
      } else if (err?.code === 'ECONNREFUSED' || err?.message?.includes('Connection refused')) {
        msg = 'Не удалось подключиться к серверу. Сервер可能 не запущен.'
      } else if (backendError === 'Invalid credentials') {
        msg = 'Неверный email/логин или пароль. Проверьте введенные данные.'
      } else if (backendError === 'User not found') {
        msg = 'Пользователь не найден. Проверьте email/логин или зарегистрируйтесь.'
      } else if (backendError === 'Invalid password') {
        msg = 'Неверный пароль. Попробуйте снова.'
      } else if (status === 401) {
        msg = backendError || 'Ошибка авторизации. Проверьте email/логин и пароль.'
      } else if (status === 403) {
        msg = backendError || 'Доступ запрещен. Обратитесь к администратору.'
      } else if (status === 404) {
        msg = backendError || 'Пользователь не найден. Проверьте данные или зарегистрируйтесь.'
      } else if (status >= 500) {
        msg = 'Сервер временно недоступен. Попробуйте позже или сообщите администратору.'
      } else {
        msg = err?.response?.data?.message || err?.message || t('auth.loginFailed')
      }
      
      setError(msg)
      toast().error(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const usernameTrimmed = username.trim()
      const emailTrimmed = email.trim()
      const passwordTrimmed = password
      const inviteFromUrl = new URLSearchParams(window.location.search).get('invite') || undefined
      const response = await api.post('/auth/register', {
        username: usernameTrimmed,
        email: emailTrimmed,
        password: passwordTrimmed,
        ...(inviteFromUrl ? { invite_code: inviteFromUrl } : {}),
      })
      saveLoginSession({
        accessToken: response.data.access_token,
        refreshToken: response.data.refresh_token,
        user: response.data.user,
        rememberMe: true,
        savedEmail: emailTrimmed || usernameTrimmed,
      })
      setAuth({
        token: response.data.access_token,
        refreshToken: response.data.refresh_token,
        user: response.data.user,
      })
      sessionStorage.setItem('after_register_username', usernameTrimmed)
      toast().success(t('auth.accountCreated'))
      navigate(postAuthRedirect || '/after-register')
    } catch (err: any) {
      const status = err?.response?.status
      const backendError = err?.response?.data?.error || ''
      // Подробный лог для диагностики (особенно при 500)
      console.error('[AUTH /register error]', {
        status,
        statusText: err?.response?.statusText,
        data: err?.response?.data,
        message: err?.message,
        code: err?.code,
        isSSLError: err?.isSSLError,
      })
      let msg: string
      
      // Сетевые ошибки
      if (err?.isSSLError || err?.code === 'ERR_CERT_AUTHORITY_INVALID' || err?.message?.includes('CERT_AUTHORITY_INVALID')) {
        msg = 'Ошибка SSL сертификата сервера panel.mylink-tech-website.ru. Попробуйте:\n1. Обновить страницу\n2. Проверить настройки безопасности браузера\n3. Обратиться к администратору для исправления сертификата'
      } else if (err?.code === 'ERR_NETWORK' || err?.message?.includes('Network Error')) {
        msg = 'Сервер недоступен. Проверьте подключение к интернету.'
      } else if (err?.code === 'ECONNREFUSED' || err?.message?.includes('Connection refused')) {
        msg = 'Не удалось подключиться к серверу. Сервер可能 не запущен.'
      } else if (backendError === 'Username already exists') {
        msg = 'Этот логин уже занят. Выберите другой логин.'
      } else if (backendError === 'Email already exists') {
        msg = 'Этот email уже зарегистрирован. Попробуйте войти или используйте другой email.'
      } else if (backendError === 'User already exists') {
        msg = 'Пользователь уже существует. Попробуйте войти.'
      } else if (backendError === 'Invalid email') {
        msg = 'Неверный формат email. Проверьте введенные данные.'
      } else if (backendError === 'Password too short') {
        msg = 'Пароль слишком короткий. Используйте минимум 6 символов.'
      } else if (backendError === 'Password too weak') {
        msg = 'Пароль слишком простой. Используйте буквы, цифры и символы.'
      } else if (status === 409) {
        msg = 'Пользователь с такими данными уже существует.'
      } else if (status === 400) {
        // Показываем реальный текст от бэка (валидация email/пароля/username)
        msg = backendError || 'Неверные данные. Проверьте все поля формы.'
      } else if (status === 403) {
        msg = backendError || 'Неверный инвайт-код. Проверьте ссылку или напишите в Telegram.'
      } else if (status === 503) {
        msg = 'Регистрация временно недоступна. Попробуйте позже.'
      } else if (status >= 500) {
        msg = 'Сервер временно недоступен. Попробуйте позже или сообщите администратору.'
      } else {
        msg = err?.response?.data?.message || err?.message || t('auth.registrationFailed')
      }
      
      setError(msg)
      toast().error(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleSocial = (provider: string) => {
    toast().info(`${provider} OAuth временно недоступен`) 
  }

  const handleForgotPassword = () => {
    setError('')
    setLoginMode('forgot')
  }

  const handleRecovery = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    toast().info(t('auth.forgotPasswordSoon'))
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#0a0a0c] flex items-center justify-center p-4 sm:p-6">
      {/* Background gradients from Landing */}
      <div
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse 80% 50% at 20% 40%, rgba(139, 92, 246, 0.15), transparent),
            radial-gradient(ellipse 60% 40% at 80% 60%, rgba(6, 182, 212, 0.12), transparent),
            #0a0a0c
          `,
        }}
      />

      {/* Language switcher */}
      <div ref={langRef} className="absolute top-4 right-4 z-20">
        <button
          type="button"
          onClick={() => setLangOpen((v) => !v)}
          className="px-3 py-2 rounded-xl landing-btn text-sm"
        >
          {currentLang.toUpperCase()} ▾
        </button>
        {langOpen && (
          <div className="absolute right-0 mt-2 w-40 rounded-xl landing-panel overflow-hidden">
            <button
              onClick={() => handleSelectLanguage('ru')}
              className={`w-full text-left px-4 py-3 text-sm text-white/80 hover:bg-white/[0.05] ${currentLang === 'ru' ? 'font-semibold' : ''}`}
            >
              (RU) Русский
            </button>
            <button
              onClick={() => handleSelectLanguage('en')}
              className={`w-full text-left px-4 py-3 text-sm text-white/80 hover:bg-white/[0.05] ${currentLang === 'en' ? 'font-semibold' : ''}`}
            >
              (EN) English
            </button>
          </div>
        )}
      </div>

      {/* Feature badges */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 hidden sm:flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.04] backdrop-blur-sm text-[11px] font-medium text-white/50">
          <span className="h-1.5 w-1.5 rounded-full bg-[#a1a1aa]" /> Sandbox
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.04] backdrop-blur-sm text-[11px] font-medium text-white/50">
          <span className="h-1.5 w-1.5 rounded-full bg-[#a1a1aa]" /> Daily Challenges
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.04] backdrop-blur-sm text-[11px] font-medium text-white/50">
          <span className="h-1.5 w-1.5 rounded-full bg-[#a1a1aa]" /> Production Day
        </span>
      </div>

      {/* Auth card with TiltedCard and 3D flip */}
      <div className="relative z-10 w-full max-w-[440px]">
        <TiltedCard containerWidth="100%" scaleOnHover={1.02} rotateAmplitude={6} tiltMultiplier={0.8} glow={false}>
          <div className="relative w-full flex items-center">
            <MotionDiv
              className="relative w-full [transform-style:preserve-3d]"
              animate={{ rotateY: isRegister ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 120, damping: 18, mass: 0.9 }}
              style={{ perspective: 1000 }}
            >
              {/* Login side */}
              <div
                className={`w-full [backface-visibility:hidden] flex items-center ${
                  isRegister ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
              >
                <div className="relative w-full">
                  {/* Border gradient effect */}
                  <div
                    className="pointer-events-none absolute inset-0 z-[2] rounded-3xl"
                    style={{
                      padding: '1px',
                      background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.5), rgba(6, 182, 212, 0.5))',
                      WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
                      WebkitMaskComposite: 'xor',
                      maskComposite: 'exclude',
                      opacity: 0.9,
                    }}
                  />

                  <form
                    onSubmit={loginMode === 'login' ? handleLogin : handleRecovery}
                    className="relative z-[1] w-full overflow-hidden rounded-3xl landing-panel"
                  >
                    {/* Tabs - hidden in recovery mode */}
                    {loginMode !== 'forgot' && (
                      <div className="flex border-b border-white/10">
                        <button
                          type="button"
                          onClick={() => navigate(loginPath)}
                          className={`flex-1 py-4 text-sm font-medium transition-colors relative ${
                            !isRegister ? 'text-white' : 'text-white/50 hover:text-white/70'
                          }`}
                        >
                          Вход
                          {!isRegister && (
                            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#a5b4fc] to-[#67e8f9]" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(registerPath)}
                          className={`flex-1 py-4 text-sm font-medium transition-colors relative ${
                            isRegister ? 'text-white' : 'text-white/50 hover:text-white/70'
                          }`}
                        >
                          Регистрация
                          {isRegister && (
                            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#a5b4fc] to-[#67e8f9]" />
                          )}
                        </button>
                      </div>
                    )}

                    {/* Header */}
                    <div className={`px-6 sm:px-8 ${loginMode === 'forgot' ? 'pt-8 pb-4' : 'pt-8 pb-4'}`}>
                      <h2 className="text-3xl sm:text-4xl font-black text-center tracking-tight">
                        {loginMode === 'login' ? (
                          <><span className="text-white">С возвращением</span></>
                        ) : (
                          <span className="bg-gradient-to-r from-[#a5b4fc] to-[#67e8f9] bg-clip-text text-transparent">{t('auth.recoveryTitle')}</span>
                        )}
                      </h2>
                      <p className="mt-3 text-white/50 text-center text-sm leading-relaxed">
                        {loginMode === 'login' ? t('auth.welcomeBackSubtitle') : t('auth.recoverySubtitle')}
                      </p>
                    </div>

                    <div className="px-6 sm:px-8 pb-6">
                      {error && !isRegister && (
                        <div className="rounded-xl border border-[#27272a] bg-[#a1a1aa]/10 text-[#d4d4d8] p-3 mb-4 text-sm">
                          {error}
                        </div>
                      )}

                      {loginMode === 'login' ? (
                        <>
                          {/* Email field with icon */}
                          <div className="space-y-2 mb-4">
                            <label className="block text-xs uppercase tracking-wider text-white/50">
                              {t('auth.email')}
                            </label>
                            <div className="relative">
                              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                                <IconEnvelope className="text-white/40" />
                              </div>
                              <input
                                type="email"
                                name="email"
                                autoComplete="email"
                                placeholder={t('auth.emailPlaceholder')}
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-white placeholder:text-white/25 focus:border-[#a5b4fc]/40 focus:bg-white/[0.05] focus:ring-1 focus:ring-[#a5b4fc]/20 focus:outline-none transition-all duration-200"
                                required
                              />
                            </div>
                          </div>

                          {/* Password field with icon */}
                          <div className="space-y-2 mb-4">
                            <label className="block text-xs uppercase tracking-wider text-white/50">
                              {t('auth.password')}
                            </label>
                            <div className="relative">
                              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                                <IconLock className="text-white/40" />
                              </div>
                              <input
                                type="password"
                                name="password"
                                autoComplete="current-password"
                                placeholder={t('auth.passwordPlaceholder')}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-white placeholder:text-white/25 focus:border-[#a5b4fc]/40 focus:bg-white/[0.05] focus:ring-1 focus:ring-[#a5b4fc]/20 focus:outline-none transition-all duration-200"
                                required
                              />
                            </div>
                          </div>

                          {/* Remember me and Forgot password */}
                          <div className="mt-4 flex items-center justify-between gap-4">
                            <label className="inline-flex items-center gap-2 text-sm text-white/60 select-none">
                              <input
                                type="checkbox"
                                checked={rememberMe}
                                onChange={(e) => setRememberMe(e.target.checked)}
                                className="h-4 w-4 rounded border-white/20 bg-white/10 accent-[#a5b4fc]"
                              />
                              {t('auth.rememberMe')}
                            </label>
                            <button
                              type="button"
                              onClick={handleForgotPassword}
                              className="text-sm landing-btn-ghost"
                            >
                              {t('auth.forgotPassword')}
                            </button>
                          </div>

                          {/* Submit button */}
                          <button
                            type="submit"
                            disabled={loading}
                            className="group relative mt-6 w-full overflow-hidden rounded-full py-4 font-bold text-white shadow-[0_8px_32px_-6px_rgba(139,92,246,0.45)] ring-1 ring-white/15 transition-all duration-300 hover:shadow-[0_12px_40px_-4px_rgba(139,92,246,0.6)] hover:ring-white/25 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
                            style={{ background: 'var(--btn-gradient)' }}
                          >
                            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 to-white/10 opacity-0 transition-opacity group-hover:opacity-100" />
                            <span className="relative">{loading ? t('auth.loggingIn') : t('auth.login')}</span>
                          </button>

                          {/* Divider - or continue with */}
                          <div className="relative my-6">
                            <div className="absolute inset-0 flex items-center">
                              <div className="w-full h-px bg-white/10" />
                            </div>
                            <div className="relative flex justify-center text-xs uppercase tracking-widest text-white/40">
                              <span className="px-3">Или войдите через</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-center gap-3 mb-3">
                            <button
                              type="button"
                              onClick={() => handleSocial('Google')}
                              disabled
                              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl landing-btn disabled:opacity-50"
                            >
                              <IconGoogle />
                              <span className="text-white/80 text-sm">Google</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSocial('GitHub')}
                              disabled
                              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl landing-btn disabled:opacity-50"
                            >
                              <IconGitHub />
                              <span className="text-white/80 text-sm">GitHub</span>
                            </button>
                          </div>

                          {/* Footer link */}
                          <p className="text-center mt-6 text-sm text-white/50">
                            {t('auth.dontHaveAccount')}{' '}
                            <button
                              type="button"
                              onClick={() => navigate(registerPath)}
                              className="font-semibold landing-btn-ghost"
                            >
                              {t('auth.createAccount')}
                            </button>
                          </p>
                        </>
                      ) : (
                        <>
                          {/* Recovery form - styled like mockup */}
                          <div className="space-y-2 mb-4">
                            <label className="block text-xs font-medium text-white/70">
                              {t('auth.recoveryIdentifierLabel')}
                            </label>
                            <div className="relative">
                              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                                <IconEnvelope className="text-white/40" />
                              </div>
                              <input
                                type="email"
                                autoComplete="email"
                                placeholder={t('auth.recoveryIdentifierPlaceholder')}
                                value={recoveryIdentifier}
                                onChange={(e) => setRecoveryIdentifier(e.target.value)}
                                className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/[0.02] border border-white/10 text-white placeholder:text-white/30 focus:border-[#a5b4fc]/50 focus:bg-white/[0.04] focus:outline-none transition-all"
                                required
                              />
                            </div>
                          </div>

                          <button
                            type="submit"
                            className="w-full py-4 rounded-xl font-semibold landing-btn"
                          >
                            {t('auth.sendRecovery')}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setLoginMode('login')
                              setRecoveryIdentifier('')
                            }}
                            className="mt-4 w-full py-3 flex items-center justify-center gap-2 text-sm landing-btn-ghost"
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="m15 18-6-6 6-6"/>
                            </svg>
                            {t('auth.backToLogin')}
                          </button>
                        </>
                      )}
                    </div>
                  </form>
                </div>
              </div>

              {/* Register side (flipped) */}
              <div
                className={`absolute inset-0 w-full [backface-visibility:hidden] [transform:rotateY(180deg)] flex items-center ${
                  isRegister ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <div className="relative w-full">
                  {/* Border gradient effect */}
                  <div
                    className="pointer-events-none absolute inset-0 z-[2] rounded-3xl"
                    style={{
                      padding: '1px',
                      background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.5), rgba(6, 182, 212, 0.5))',
                      WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
                      WebkitMaskComposite: 'xor',
                      maskComposite: 'exclude',
                      opacity: 0.9,
                    }}
                  />

                  <form onSubmit={handleRegister} className="relative z-[1] w-full overflow-visible rounded-3xl landing-panel">
                    {/* Tabs */}
                    <div className="flex border-b border-white/10">
                      <button
                        type="button"
                        onClick={() => navigate(loginPath)}
                        className={`flex-1 py-4 text-sm font-medium transition-colors relative ${
                          !isRegister ? 'text-white' : 'text-white/50 hover:text-white/70'
                        }`}
                      >
                        Вход
                        {!isRegister && (
                          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#a5b4fc] to-[#67e8f9]" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(registerPath)}
                        className={`flex-1 py-4 text-sm font-medium transition-colors relative ${
                          isRegister ? 'text-white' : 'text-white/50 hover:text-white/70'
                        }`}
                      >
                        Регистрация
                        {isRegister && (
                          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#a5b4fc] to-[#67e8f9]" />
                        )}
                      </button>
                    </div>

                    {/* Header */}
                    <div className="px-6 sm:px-8 pt-8 pb-4 min-w-full">
                      <h2 className="text-3xl sm:text-4xl font-black text-center tracking-tight">
                        <span className="bg-gradient-to-r from-[#a5b4fc] to-[#67e8f9] bg-clip-text text-transparent">{t('auth.registerTitle')}</span>
                      </h2>
                      <p className="mt-3 text-white/50 text-center text-sm leading-relaxed">
                        {t('auth.registerSubtitle')}
                      </p>
                    </div>

                    <div className="px-6 sm:px-8 pb-6">
                      {error && isRegister && (
                        <div className="rounded-xl border border-[#27272a] bg-[#a1a1aa]/10 text-[#d4d4d8] p-3 mb-4 text-sm">
                          {error}
                        </div>
                      )}

                      {/* Username field with icon */}
                      <div className="space-y-2 mb-4">
                        <label className="block text-xs uppercase tracking-wider text-white/50">
                          {t('auth.username')}
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                            <IconUser className="text-white/40" />
                          </div>
                          <input
                            type="text"
                            placeholder={t('auth.usernamePlaceholder')}
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/[0.02] border border-white/10 text-white placeholder:text-white/30 focus:border-[#a5b4fc]/50 focus:bg-white/[0.04] focus:outline-none transition-all"
                            required
                          />
                        </div>
                      </div>

                      {/* Email field with icon */}
                      <div className="space-y-2 mb-4">
                        <label className="block text-xs uppercase tracking-wider text-white/50">
                          {t('auth.email')}
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                            <IconEnvelope className="text-white/40" />
                          </div>
                          <input
                            type="email"
                            autoComplete="email"
                            placeholder={t('auth.emailPlaceholder')}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/[0.02] border border-white/10 text-white placeholder:text-white/30 focus:border-[#a5b4fc]/50 focus:bg-white/[0.04] focus:outline-none transition-all"
                            required
                          />
                        </div>
                      </div>

                      {/* Password field with icon */}
                      <div className="space-y-2 mb-6">
                        <label className="block text-xs uppercase tracking-wider text-white/50">
                          {t('auth.password')}
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                            <IconLock className="text-white/40" />
                          </div>
                          <input
                            type="password"
                            autoComplete="new-password"
                            placeholder={t('auth.passwordPlaceholder')}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full pl-11 pr-4 py-3 rounded-xl bg-white/[0.02] border border-white/10 text-white placeholder:text-white/30 focus:border-[#a5b4fc]/50 focus:bg-white/[0.04] focus:outline-none transition-all"
                            required
                          />
                        </div>
                      </div>

                      {/* Submit button */}
                      <button
                        type="submit"
                        disabled={loading}
                        className="group relative w-full overflow-hidden rounded-full py-4 font-bold text-white shadow-[0_8px_32px_-6px_rgba(139,92,246,0.45)] ring-1 ring-white/15 transition-all duration-300 hover:shadow-[0_12px_40px_-4px_rgba(139,92,246,0.6)] hover:ring-white/25 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
                        style={{ background: 'var(--btn-gradient)' }}
                      >
                        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 to-white/10 opacity-0 transition-opacity group-hover:opacity-100" />
                        <span className="relative">{loading ? t('auth.creating') : t('auth.createAccount')}</span>
                      </button>

                      {/* Divider - or continue with */}
                      <div className="relative my-5">
                        <div className="absolute inset-0 flex items-center">
                          <div className="w-full h-px bg-white/10" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase tracking-widest text-white/40">
                          <span className="px-3">ИЛИ ЧЕРЕЗ</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-3 mb-5">
                        <button
                          type="button"
                          onClick={() => handleSocial('Google')}
                          disabled
                          className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl landing-btn disabled:opacity-50"
                        >
                          <IconGoogle />
                          <span className="text-white/80 text-sm">Google</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSocial('GitHub')}
                          disabled
                          className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl landing-btn disabled:opacity-50"
                        >
                          <IconGitHub />
                          <span className="text-white/80 text-sm">GitHub</span>
                        </button>
                      </div>

                      {/* Footer link */}
                      <p className="text-center mt-6 text-sm text-white/50">
                        {t('auth.alreadyHaveAccount')}{' '}
                        <button
                          type="button"
                          onClick={() => navigate(loginPath)}
                          className="font-semibold landing-btn-ghost"
                        >
                          {t('auth.login')}
                        </button>
                      </p>
                    </div>
                  </form>
                </div>
              </div>
            </MotionDiv>
          </div>
        </TiltedCard>
      </div>
    </div>
  )
}
