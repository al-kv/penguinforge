import type React from 'react'
import { useEffect } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { IconGradCap } from '../components/Common/ForgeIcons'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import { getCareerLevelInfo } from '../utils/careerLevel'

function getLevelInfo(xp: number) {
  return getCareerLevelInfo(xp)
}

export default function AfterRegister(): React.ReactElement {
  const user = useAuthStore((s) => s.user)
  const refreshMe = useAuthStore((s) => s.refreshMe)
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()

  const username = (() => {
    if (typeof window === 'undefined') return ''
    return String(sessionStorage.getItem('after_register_username') || '').trim()
  })()

  const displayName = username || user?.username || user?.email || 'друг'
  const xp = user?.xp ?? 0
  const levelInfo = getLevelInfo(xp)

  useEffect(() => {
    refreshMe().catch(() => {})
    sessionStorage.removeItem('after_register_username')
  }, [refreshMe])

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title mb-1">Добро пожаловать, {displayName}!</h1>
        <p className="text-[var(--text-secondary)]">
          Аккаунт создан. Начните обучение — карьерные пути, лаборатории и упражнения уже доступны.
        </p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [displayName, setHeaderLeft])

  return (
    <div className="max-w-7xl">
      <div className="rounded-2xl landing-panel p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div
              className="h-10 w-10 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)' }}
            >
              <IconGradCap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[var(--text-primary)] font-semibold">Уровень: {levelInfo.label}</div>
              <div className="text-sm text-[var(--text-secondary)]">
                {levelInfo.isMaxLevel
                  ? `${xp} XP · максимальный уровень`
                  : `${levelInfo.current}/${levelInfo.max} XP до уровня ${levelInfo.nextLabel}`}
              </div>
            </div>
          </div>
          <div className="text-2xl font-bold text-[var(--text-primary)]">{levelInfo.percent}%</div>
        </div>
        <div
          className="h-3 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--track-bg)', border: '1px solid var(--track-border)' }}
        >
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${levelInfo.percent}%`, backgroundImage: 'linear-gradient(90deg, var(--chart-accent-1), var(--chart-accent-2))' }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="rounded-2xl landing-panel p-5">
          <div className="text-2xl font-semibold text-[var(--text-primary)]">0</div>
          <div className="mt-1 text-sm text-[var(--text-secondary)]">Завершено курсов</div>
        </div>
        <div className="rounded-2xl landing-panel p-5">
          <div className="text-2xl font-semibold text-[var(--text-primary)]">{xp}</div>
          <div className="mt-1 text-sm text-[var(--text-secondary)]">XP очков</div>
        </div>
        <div className="rounded-2xl landing-panel p-5">
          <div className="text-2xl font-semibold text-[var(--text-primary)]">0</div>
          <div className="mt-1 text-sm text-[var(--text-secondary)]">Дней подряд</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          to="/learning"
          className="inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#fafafa] to-[#a1a1aa] hover:opacity-90 transition-opacity"
        >
          Перейти к обучению
        </Link>
        <Link
          to="/paths/linux-junior-admin"
          className="inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold border border-white/15 hover:bg-white/[0.06] transition-colors"
        >
          Карьерный путь Linux Junior
        </Link>
      </div>
    </div>
  )
}
