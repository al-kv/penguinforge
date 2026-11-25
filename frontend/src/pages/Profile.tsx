import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useOutletContext } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { useThemeStore } from '../store/themeStore'
import ThemeSelector from '../components/Common/ThemeSelector'
import Spinner from '../components/Common/Spinner'
import { toast } from '../store/toastStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'

type NotificationSettings = {
  email: boolean
  dailyReminders: boolean
}

type LanguageOption = {
  id: 'ru' | 'en' | 'de' | 'fr' | 'es' | 'it' | 'pt' | 'tr'
  label: string
  flag: string
}

function IconLock(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M7 10V8a5 5 0 0 1 10 0v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7.5 10h9A2.5 2.5 0 0 1 19 12.5v5A2.5 2.5 0 0 1 16.5 20h-9A2.5 2.5 0 0 1 5 17.5v-5A2.5 2.5 0 0 1 7.5 10Z" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function IconCheckCircle(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4" />
      <path stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" />
    </svg>
  )
}

// SVG-компоненты флагов (так как Windows не поддерживает эмодзи флагов)
function FlagRU(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true" {...props}>
      <rect width="24" height="6" fill="#fff" />
      <rect y="6" width="24" height="6" fill="#0039a6" />
      <rect y="12" width="24" height="6" fill="#d52b1e" />
    </svg>
  )
}

function FlagGB(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true" {...props}>
      <rect width="24" height="18" fill="#012169" />
      <path d="M0 0l24 18M24 0L0 18" stroke="#fff" strokeWidth="3" />
      <path d="M12 0v18M0 9h24" stroke="#fff" strokeWidth="5" />
      <path d="M12 0v18M0 9h24" stroke="#c8102e" strokeWidth="3" />
      <path d="M0 0l24 18M24 0L0 18" stroke="#c8102e" strokeWidth="1.5" />
    </svg>
  )
}

function FlagDE(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true" {...props}>
      <rect width="24" height="6" fill="#000" />
      <rect y="6" width="24" height="6" fill="#dd0000" />
      <rect y="12" width="24" height="6" fill="#ffce00" />
    </svg>
  )
}

function FlagFR(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true" {...props}>
      <rect width="8" height="18" fill="#0055a4" />
      <rect x="8" width="8" height="18" fill="#fff" />
      <rect x="16" width="8" height="18" fill="#ef4135" />
    </svg>
  )
}

function FlagES(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true" {...props}>
      <rect width="24" height="4.5" fill="#aa151b" />
      <rect y="4.5" width="24" height="9" fill="#f1bf00" />
      <rect y="13.5" width="24" height="4.5" fill="#aa151b" />
    </svg>
  )
}

function FlagIT(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true" {...props}>
      <rect width="8" height="18" fill="#009246" />
      <rect x="8" width="8" height="18" fill="#fff" />
      <rect x="16" width="8" height="18" fill="#ce2b37" />
    </svg>
  )
}

function FlagPT(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true" {...props}>
      <rect width="9" height="18" fill="#006600" />
      <rect x="9" width="15" height="18" fill="#ff0000" />
    </svg>
  )
}

function FlagTR(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true" {...props}>
      <rect width="24" height="18" fill="#e30a17" />
      <circle cx="8" cy="9" r="4" fill="#fff" />
      <circle cx="8.5" cy="9" r="3.2" fill="#e30a17" />
      <path d="M12 9l5 2.5-1.5-2.5 1.5-2.5-5 2.5z" fill="#fff" />
    </svg>
  )
}

const flagComponents: Record<LanguageOption['id'], React.FC<React.SVGProps<SVGSVGElement>>> = {
  ru: FlagRU,
  en: FlagGB,
  de: FlagDE,
  fr: FlagFR,
  es: FlagES,
  it: FlagIT,
  pt: FlagPT,
  tr: FlagTR,
}

export default function Profile(): React.ReactElement {
  const { t } = useTranslation()
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const user = useAuthStore((s) => s.user)
  const refreshMe = useAuthStore((s) => s.refreshMe)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [hasChanges, setHasChanges] = useState(false)
  
  const displayName = user?.username || user?.email || 'Пользователь'
  
  // Поля профиля
  const [usernameValue, setUsernameValue] = useState(displayName)
  const [email, setEmail] = useState(user?.email || '')
  
  // Тема — используем глобальное хранилище (оформление + акцент)
  const setTheme = useThemeStore((s) => s.setTheme)

  const languageOptions: LanguageOption[] = [
    { id: 'ru', label: 'Русский', flag: '🇷🇺' },
    { id: 'en', label: 'English', flag: '🇬🇧' },
    { id: 'de', label: 'Deutsch', flag: '🇩🇪' },
    { id: 'fr', label: 'Français', flag: '🇫🇷' },
    { id: 'es', label: 'Español', flag: '🇪🇸' },
    { id: 'it', label: 'Italiano', flag: '🇮🇹' },
    { id: 'pt', label: 'Português', flag: '🇵🇹' },
    { id: 'tr', label: 'Türkçe', flag: '🇹🇷' },
  ]
  const [language, setLanguage] = useState<LanguageOption['id']>('ru')
  const [languageOpen, setLanguageOpen] = useState(false)
  const languageTriggerRef = useRef<HTMLButtonElement>(null)
  const languageMenuRef = useRef<HTMLDivElement>(null)
  const [languageMenuStyle, setLanguageMenuStyle] = useState<React.CSSProperties>({})

  const syncLanguageMenuPosition = useCallback(() => {
    if (!languageTriggerRef.current) return
    const rect = languageTriggerRef.current.getBoundingClientRect()
    setLanguageMenuStyle({
      top: rect.bottom + 8,
      left: rect.left,
      width: rect.width,
    })
  }, [])

  const [changePasswordOpen, setChangePasswordOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [changePasswordError, setChangePasswordError] = useState('')
  
  // Уведомления
  const [notifications, setNotifications] = useState<NotificationSettings>({
    email: true,
    dailyReminders: false
  })

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Профиль и настройки</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">Управляйте аккаунтом, темой и безопасностью</p>
      </div>
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  useEffect(() => {
    if (!languageOpen) return

    syncLanguageMenuPosition()
    window.addEventListener('resize', syncLanguageMenuPosition)
    window.addEventListener('scroll', syncLanguageMenuPosition, true)
    return () => {
      window.removeEventListener('resize', syncLanguageMenuPosition)
      window.removeEventListener('scroll', syncLanguageMenuPosition, true)
    }
  }, [languageOpen, syncLanguageMenuPosition])

  useEffect(() => {
    if (!languageOpen) return

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (
        languageTriggerRef.current?.contains(target) ||
        languageMenuRef.current?.contains(target)
      ) {
        return
      }
      setLanguageOpen(false)
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [languageOpen])

  useEffect(() => {
    if (!languageOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLanguageOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [languageOpen])

  const fetchMe = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      await refreshMe()
    } catch {
      setError(t('profile.fetchFailed', 'Не удалось загрузить профиль'))
    } finally {
      setLoading(false)
    }
  }, [refreshMe, t])

  useEffect(() => {
    if (!user) {
      fetchMe()
    }
  }, [fetchMe, user])

  const handleSave = () => {
    toast().success('Настройки сохранены!')
    setHasChanges(false)
  }

  const closeChangePassword = () => {
    setChangePasswordOpen(false)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmNewPassword('')
    setChangePasswordError('')
  }

  const submitChangePassword = () => {
    const current = currentPassword.trim()
    const next = newPassword
    const confirm = confirmNewPassword

    if (!current || !next || !confirm) {
      setChangePasswordError('Заполните все поля для смены пароля')
      return
    }
    if (next.length < 8) {
      setChangePasswordError('Новый пароль должен быть минимум 8 символов')
      return
    }
    if (next !== confirm) {
      setChangePasswordError('Новый пароль и подтверждение не совпадают')
      return
    }

    toast().success('Пароль обновлён (заглушка)')
    closeChangePassword()
  }

  const handleCancel = () => {
    setUsernameValue(displayName)
    setEmail(user?.email || '')
    setTheme('purple')
    setNotifications({ email: true, dailyReminders: false })
    setHasChanges(false)
  }

  const toggleNotification = (key: keyof NotificationSettings) => {
    setNotifications(prev => ({ ...prev, [key]: !prev[key] }))
    setHasChanges(true)
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="rounded-2xl landing-panel p-12 flex items-center justify-center">
          <Spinner />
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen">
      <div className="max-w-3xl mx-auto pb-20 px-4 sm:px-6 lg:px-8">
        {error && (
          <div className="rounded-2xl p-4 mb-6 border border-[#27272a] bg-[#a1a1aa]/10 text-[#d4d4d8]">
            {error}
          </div>
        )}

        {/* Profile Hero */}
        <div className="rounded-2xl landing-panel p-6 mb-6">
          <div className="flex items-center gap-5">
            {/* Avatar */}
            <div className="relative shrink-0 group">
              <div
                className="w-20 h-20 rounded-2xl flex items-center justify-center overflow-hidden ring-2 ring-white/[0.06]"
                style={{ backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)' }}
              >
                <span className="text-3xl font-black">{displayName.charAt(0).toUpperCase()}</span>
              </div>
              <button className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg flex items-center justify-center landing-btn text-[var(--text-primary)] opacity-0 group-hover:opacity-100 transition-opacity">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
            </div>

            {/* Name + email inline */}
            <div className="flex-1 min-w-0">
              <h2 className="forge-heading-md truncate">{displayName}</h2>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5 truncate">{user?.email || ''}</p>
            </div>
          </div>

          {/* Inline form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5 pt-5" style={{ borderTop: '1px solid var(--glass-border)' }}>
            <div>
              <label className="forge-field-label">Имя пользователя</label>
              <input
                type="text"
                value={usernameValue}
                onChange={(e) => { setUsernameValue(e.target.value); setHasChanges(true) }}
                className="px-4 py-3 text-sm landing-input"
              />
            </div>
            <div>
              <label className="forge-field-label">Email адрес</label>
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setHasChanges(true) }}
                className="px-4 py-3 text-sm landing-input"
              />
            </div>
          </div>
        </div>

        {/* Appearance + Language — side by side on sm+ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">

          {/* Appearance card */}
          <div className="rounded-2xl landing-panel p-5">
            <h3 className="forge-section-heading mb-1 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--icon-accent)]" />Тема оформления
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)] mb-3">Фон, стекло, кнопки и акценты всего интерфейса</p>
            <ThemeSelector onChange={() => setHasChanges(true)} />
          </div>

          {/* Language card */}
          <div className="rounded-2xl landing-panel p-5">
            <h3 className="forge-section-heading mb-3 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a1a1aa]" />Язык интерфейса
            </h3>

          <div className="relative">
            <button
              ref={languageTriggerRef}
              type="button"
              onClick={() => setLanguageOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 landing-input"
              aria-expanded={languageOpen}
              aria-haspopup="listbox"
            >
              <div className="flex items-center gap-3">
                {(() => {
                  const FlagComponent = flagComponents[language] || FlagRU
                  return <FlagComponent className="shrink-0 rounded overflow-hidden" />
                })()}
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  {languageOptions.find((o) => o.id === language)?.label ?? 'Русский'}
                </span>
              </div>
              <svg className="w-5 h-5 text-[var(--text-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {languageOpen && createPortal(
              <div
                ref={languageMenuRef}
                role="listbox"
                className="fixed z-[130] rounded-xl forge-panel overflow-hidden max-h-56 overflow-y-auto overscroll-contain thin-scrollbar isolate"
                style={{
                  ...languageMenuStyle,
                  border: '1px solid var(--glass-border)',
                  boxShadow: 'var(--glass-shadow)',
                }}
              >
                {languageOptions.map((opt) => {
                  const active = opt.id === language
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setLanguage(opt.id)
                        setLanguageOpen(false)
                        setHasChanges(true)
                      }}
                      className="w-full flex items-center justify-between px-4 py-3 text-left transition-colors"
                      style={
                        active
                          ? { backgroundColor: 'var(--icon-accent-soft)' }
                          : { backgroundColor: 'transparent' }
                      }
                    >
                      <div className="flex items-center gap-3">
                        {(() => {
                          const FlagComponent = flagComponents[opt.id]
                          return <FlagComponent className="shrink-0 rounded overflow-hidden" />
                        })()}
                        <span className={`text-sm font-medium ${active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
                          {opt.label}
                        </span>
                      </div>
                      {active && (
                        <svg className="w-5 h-5 text-[var(--icon-accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>
                  )
                })}
              </div>,
              document.body
            )}
          </div>
        </div>
        </div>

        {/* Notifications Section */}
        <div className="rounded-2xl landing-panel p-5 mb-6">
          <h3 className="forge-section-heading mb-4 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a1a1aa]" />Уведомления
          </h3>
          <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Email оповещения</h3>
              <p className="text-xs text-[var(--text-secondary)]">Получать новости о новых курсах и обновлениях</p>
            </div>
            <button
              onClick={() => toggleNotification('email')}
              className="relative w-12 h-6 rounded-full transition-colors"
              style={{ backgroundColor: notifications.email ? 'var(--toggle-on)' : 'var(--toggle-off)' }}
            >
              <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                notifications.email ? 'left-7' : 'left-1'
              }`} />
            </button>
          </div>
          
          <div className="h-px" style={{ backgroundColor: 'var(--glass-border)' }} />
          
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Ежедневные напоминания</h3>
              <p className="text-xs text-[var(--text-secondary)]">Напоминать о запланированных занятиях</p>
            </div>
            <button
              onClick={() => toggleNotification('dailyReminders')}
              className="relative w-12 h-6 rounded-full transition-colors"
              style={{ backgroundColor: notifications.dailyReminders ? 'var(--toggle-on)' : 'var(--toggle-off)' }}
            >
              <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                notifications.dailyReminders ? 'left-7' : 'left-1'
              }`} />
            </button>
          </div>
        </div>
        </div>

        {/* Security Section */}
        <div className="rounded-2xl landing-panel p-5 mb-6">
          <h3 className="forge-section-heading mb-4 flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a1a1aa]" />Безопасность
          </h3>
          <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Смена пароля</h3>
              <p className="text-xs text-[var(--text-secondary)]">Последнее изменение: 3 месяца назад</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setChangePasswordOpen(true)
                setChangePasswordError('')
              }}
              className="px-4 py-2 rounded-lg text-sm font-medium landing-btn"
            >
              Изменить пароль
            </button>
          </div>
          
          <div className="h-px" style={{ backgroundColor: 'var(--glass-border)' }} />
          
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-medium text-[var(--text-primary)]">Двухфакторная аутентификация (2FA)</h3>
              <p className="text-xs text-[var(--text-secondary)]">Дополнительная защита вашего аккаунта</p>
            </div>
            <button className="px-4 py-2 rounded-lg text-sm font-medium landing-btn">
              Настроить 2FA
            </button>
          </div>
        </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={handleCancel}
            className="px-5 py-2.5 rounded-full text-sm font-medium landing-btn-ghost"
          >
            Отмена
          </button>
          <button
            onClick={handleSave}
            disabled={!hasChanges}
            className="forge-btn-primary px-6 py-2.5 rounded-full disabled:pointer-events-none disabled:opacity-40"
          >
            Сохранить изменения
          </button>
        </div>
      </div>

      {changePasswordOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={closeChangePassword}
            className="absolute inset-0 bg-black/70"
            aria-label="Закрыть"
          />
          <div className="relative w-full max-w-lg rounded-3xl landing-panel overflow-hidden">
            <div className="p-8">
              <div className="flex flex-col items-center text-center">
                <div className="h-14 w-14 rounded-2xl bg-[#27272a] border border-[#27272a] flex items-center justify-center text-[#a1a1aa]">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 10-8 0v4h8z" />
                  </svg>
                </div>
                <h3 className="card-title">Смена пароля</h3>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">Обновите ваш пароль для защиты аккаунта PenguinForge</p>
              </div>

              {changePasswordError && (
                <div className="mt-6 rounded-2xl border border-[#27272a] bg-[#a1a1aa]/10 px-4 py-3 text-sm text-[#d4d4d8]">
                  {changePasswordError}
                </div>
              )}

              <div className="mt-8 space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-[var(--text-primary)] mb-2">Текущий пароль</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                      <IconLock className="text-[var(--text-secondary)]" />
                    </div>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value)
                        if (changePasswordError) setChangePasswordError('')
                      }}
                      className="w-full pl-11 pr-4 py-3 landing-input"
                      placeholder="Введите старый пароль"
                      autoComplete="current-password"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[var(--text-primary)] mb-2">Новый пароль</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                      <IconLock className="text-[var(--text-secondary)]" />
                    </div>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value)
                        if (changePasswordError) setChangePasswordError('')
                      }}
                      className="w-full pl-11 pr-4 py-3 landing-input"
                      placeholder="Минимум 8 символов"
                      autoComplete="new-password"
                    />
                  </div>
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">Должен содержать буквы, цифры и символы.</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[var(--text-primary)] mb-2">Подтвердите новый пароль</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                      <IconCheckCircle className="text-[var(--text-secondary)]" />
                    </div>
                    <input
                      type="password"
                      value={confirmNewPassword}
                      onChange={(e) => {
                        setConfirmNewPassword(e.target.value)
                        if (changePasswordError) setChangePasswordError('')
                      }}
                      className="w-full pl-11 pr-4 py-3 landing-input"
                      placeholder="Повторите новый пароль"
                      autoComplete="new-password"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={submitChangePassword}
                className="mt-8 w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold landing-btn"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 10-8 0v4h8z" />
                </svg>
                Сохранить изменения
              </button>

              <button
                type="button"
                onClick={closeChangePassword}
                className="mt-4 w-full text-sm font-semibold landing-btn-ghost"
              >
                Отмена
              </button>

              <div className="mt-6 pt-6 border-t border-white/10 flex items-start gap-3 text-xs text-[var(--text-secondary)]">
                <svg className="w-5 h-5 text-[var(--text-secondary)] mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 10-8 0v4h8z" />
                </svg>
                <p>Мы рекомендуем менять пароль каждые 3-6 месяцев для обеспечения максимальной безопасности вашего аккаунта PenguinForge.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer links */}
      <div className="text-center py-6 text-xs text-[var(--text-secondary)] space-x-4">
        <button onClick={() => {}} className="hover:text-[var(--text-primary)] transition-colors">Конфиденциальность</button>
        <span className="opacity-30">·</span>
        <button onClick={() => {}} className="hover:text-[var(--text-primary)] transition-colors">Условия</button>
        <span className="opacity-30">·</span>
        <button onClick={() => {}} className="hover:text-[var(--text-primary)] transition-colors">Поддержка</button>
      </div>
    </div>
  )
}
