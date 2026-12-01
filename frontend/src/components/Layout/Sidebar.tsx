import type React from 'react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { CAREER_PATHS } from '../../data/careerPaths'
import { getNavAccent, navAccentSidebarClass } from '../../utils/forgeZones'
import {
  SIDEBAR_LOGOUT_ICON,
  sidebarIconForPath,
  sidebarIconForRoute,
} from './sidebarNavIcons'
import logo from '../logo/Penguinforgelogonofon.png'

type NavItem = {
  to: string
  label: string
  icon: React.ReactNode
  accent?: 'daily' | 'career'
  pathSlug?: string
  levelKey?: string
}

type NavGroup = {
  label?: string
  hint?: string
  items: NavItem[]
}

const PATH_NAV_LABELS: Record<string, string> = {
  'linux-junior-admin': 'Linux Junior Admin',
  'linux-middle-admin': 'Linux Middle Admin',
  'devops-practitioner': 'DevOps Practitioner',
  'troubleshooting-master': 'Troubleshooting Master',
  'cyber-defense-analyst': 'Cyber Defense Analyst',
}

function pathNavItem(slug: string, accent?: NavItem['accent']): NavItem {
  const meta = CAREER_PATHS.find((p) => p.slug === slug)
  return {
    to: `/paths/${slug}`,
    label: PATH_NAV_LABELS[slug] ?? meta?.groupLabel ?? slug,
    icon: sidebarIconForPath(slug),
    accent,
    pathSlug: slug,
    levelKey: meta?.levelKey,
  }
}

function SidebarItem({
  to,
  label,
  icon,
  active,
  collapsed,
  accent,
  pathSlug,
  levelKey,
}: {
  to: string
  label: string
  icon: React.ReactNode
  active: boolean
  collapsed: boolean
  accent?: NavItem['accent']
  pathSlug?: string
  levelKey?: string
}): React.ReactElement {
  const accentClass =
    accent === 'daily' ? 'forge-sidebar-link--daily' : accent === 'career' ? 'forge-sidebar-link--career' : ''
  const navClass = navAccentSidebarClass(getNavAccent({ to, accent, pathSlug, levelKey }))

  return (
    <Link
      to={to}
      className={[
        'forge-sidebar-link',
        collapsed ? 'forge-sidebar-link--collapsed' : '',
        active ? 'forge-sidebar-link--active' : '',
        accentClass,
        navClass,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-current={active ? 'page' : undefined}
      title={label}
    >
      {active && !collapsed && (
        <span className="forge-sidebar-active-bg" />
      )}
      {collapsed ? (
        <span
          className={`forge-icon-badge forge-icon-badge--md forge-icon-badge--glass relative z-10 ${accent === 'daily' ? 'forge-icon-badge--daily' : ''} ${active ? 'forge-icon-badge--glass-active' : ''}`}
        >
          <span className="forge-icon-badge__glow" aria-hidden />
          {icon}
        </span>
      ) : (
        <>
          <span
            className={`forge-icon-badge forge-icon-badge--sm relative z-10 shrink-0 ${accent === 'daily' ? 'forge-icon-badge--daily' : ''}`}
          >
            {icon}
          </span>
            <span className="relative z-10 flex items-center gap-2 min-w-0 flex-1 leading-tight">
            <span className="forge-sidebar-label">{label}</span>
            {accent === 'career' && (
              <span className="forge-sidebar-start-badge shrink-0">Старт</span>
            )}
            {accent === 'daily' && !active && (
              <span className="forge-sidebar-daily-dot shrink-0" aria-hidden />
            )}
          </span>
        </>
      )}
    </Link>
  )
}

export default function Sidebar({
  collapsed = false,
  onToggleCollapsed,
}: {
  collapsed?: boolean
  onToggleCollapsed?: () => void
}): React.ReactElement {
  const location = useLocation()
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const dailyNavItem: NavItem = {
    to: '/daily',
    label: 'Ежедневный вызов',
    accent: 'daily',
    icon: sidebarIconForRoute('/daily'),
  }

  const navGroups: NavGroup[] = [
    {
      label: 'Основное',
      items: [
        {
          to: '/learning',
          label: 'Личный кабинет',
          icon: sidebarIconForRoute('/learning'),
        },
      ],
    },
    {
      label: 'Разминка',
      items: [
        {
          to: '/flashcards/review',
          label: 'Карточки',
          icon: sidebarIconForRoute('/flashcards/review'),
        },
        {
          to: '/exercises',
          label: 'Упражнения',
          icon: sidebarIconForRoute('/exercises'),
        },
        {
          to: '/commands',
          label: 'Команды',
          icon: sidebarIconForRoute('/commands'),
        },
      ],
    },
    {
      label: 'Карьерный путь',
      hint: 'Начни с Linux Junior Admin',
      items: [
        pathNavItem('linux-junior-admin', 'career'),
        pathNavItem('linux-middle-admin'),
      ],
    },
    {
      label: 'Специализация',
      items: [
        pathNavItem('devops-practitioner'),
        pathNavItem('troubleshooting-master'),
        pathNavItem('cyber-defense-analyst'),
      ],
    },
    {
      label: 'Практика',
      items: [
        {
          to: '/terminal',
          label: 'Терминал',
          icon: sidebarIconForRoute('/terminal'),
        },
        {
          to: '/production-day',
          label: 'Симуляция рабочего дня',
          icon: sidebarIconForRoute('/production-day'),
        },
        {
          to: '/incidents',
          label: 'Расследования',
          icon: sidebarIconForRoute('/incidents'),
        },
        {
          to: '/multiplayer',
          label: 'Командные игры',
          icon: sidebarIconForRoute('/multiplayer'),
        },
        {
          to: '/guilds',
          label: 'Гильдии',
          icon: sidebarIconForRoute('/guilds'),
        },
        {
          to: '/scenario-generator',
          label: 'Конструктор сценариев',
          icon: sidebarIconForRoute('/scenario-generator'),
        },
        {
          to: '/lab',
          label: 'Лаборатория',
          icon: sidebarIconForRoute('/lab'),
        },
        {
          to: '/chaos',
          label: 'Инциденты и отказы',
          icon: sidebarIconForRoute('/chaos'),
        },
        {
          to: '/findings',
          label: 'Находки',
          icon: sidebarIconForRoute('/chaos'),
        },
        {
          to: '/blue-team',
          label: 'Кибербезопасность',
          icon: sidebarIconForRoute('/blue-team'),
        },
      ],
    },
    {
      label: 'Справка и прочее',
      items: [
        {
          to: '/man',
          label: 'MAN (справочник)',
          icon: sidebarIconForRoute('/man'),
        },
        {
          to: '/analytics',
          label: 'Мой прогресс',
          icon: sidebarIconForRoute('/analytics'),
        },
      ],
    },
  ]

  const settingsItem: NavItem = {
    to: '/profile',
    label: 'Настройки',
    icon: sidebarIconForRoute('/profile'),
  }

  const isItemActive = (to: string): boolean =>
    location.pathname === to || (to !== '/learning' && location.pathname.startsWith(`${to}/`))

  /** Закреплённо раскрытые темы (можно несколько) */
  const [openGroups, setOpenGroups] = useState<Set<number>>(() => new Set([0, 1, 2, 3, 4]))
  // После клика «свернуть» не даём hover снова раскрыть эту группу, пока курсор над ней.
  const [hoverSuppressedGroup, setHoverSuppressedGroup] = useState<number | null>(null)

  const toggleGroup = (gi: number): void => {
    setOpenGroups((prev) => {
      const next = new Set(prev)
      if (next.has(gi)) {
        next.delete(gi)
        setHoverSuppressedGroup(gi)
      } else {
        next.add(gi)
        setHoverSuppressedGroup(null)
      }
      return next
    })
  }

  const mainNavItems = [dailyNavItem, ...navGroups.flatMap((group) => group.items)]

  const renderFooter = (compact: boolean): React.ReactElement => (
    <div className={compact ? 'forge-sidebar-collapsed-footer shrink-0 space-y-0' : 'pt-0.5 pb-2 space-y-0'}>
      <SidebarItem
        to={settingsItem.to}
        label={settingsItem.label}
        icon={settingsItem.icon}
        active={isItemActive(settingsItem.to)}
        collapsed={collapsed}
      />
      <button
        type="button"
        onClick={handleLogout}
        className={`forge-sidebar-link w-full ${collapsed ? 'forge-sidebar-link--collapsed forge-sidebar-link--nav-default' : ''}`}
        title="Выход"
      >
        <span
          className={`forge-icon-badge relative z-10 shrink-0 ${collapsed ? 'forge-icon-badge--md forge-icon-badge--glass' : 'forge-icon-badge--sm'}`}
        >
          {collapsed ? <span className="forge-icon-badge__glow" aria-hidden /> : null}
          {SIDEBAR_LOGOUT_ICON}
        </span>
        {!collapsed && <span className="relative z-10 forge-sidebar-label">Выход</span>}
      </button>
      {!collapsed ? (
        <a
          href="mailto:penguinforge@mail.ru"
          title="Написать нам на почту"
          className="mt-1 block px-3 text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          penguinforge@mail.ru
        </a>
      ) : null}
    </div>
  )

  return (
    <aside
      className={`forge-sidebar forge-sidebar--dense sticky top-0 h-screen flex flex-col transition-all duration-300 relative group overflow-visible ${collapsed ? 'forge-sidebar--collapsed' : ''}`}
    >
      {typeof onToggleCollapsed === 'function' && (
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="forge-sidebar-toggle"
          aria-label={collapsed ? 'Развернуть меню' : 'Свернуть меню'}
          title={collapsed ? 'Развернуть меню' : 'Свернуть меню'}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {collapsed ? <path d="M9 18l6-6-6-6" /> : <path d="M15 18l-6-6 6-6" />}
          </svg>
        </button>
      )}

      <div className={`px-2 shrink-0 flex items-center ${collapsed ? 'justify-center py-1' : 'py-1.5'}`}>
        <Link to="/learning" className={`flex items-center hover:opacity-90 transition-opacity ${collapsed ? '' : 'gap-2.5'}`}>
          <div
            className={`forge-emblem overflow-hidden shrink-0 ${collapsed ? 'h-7 w-7 forge-emblem--glass' : 'h-8 w-8'}`}
            title="PenguinForge"
          >
            <img src={logo} alt="PenguinForge" className="h-full w-full object-cover" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-bold text-[13px] text-[var(--text-primary)] leading-tight truncate">PenguinForge</div>
            </div>
          )}
        </Link>
      </div>

      <nav
        className={`forge-sidebar-scroll flex-1 min-h-0 px-1.5 py-0 overflow-x-hidden no-scrollbar flex flex-col ${
          collapsed ? 'overflow-y-hidden' : 'overflow-y-hidden'
        }`}
      >
        {collapsed ? (
          <div className="forge-sidebar-collapsed-main flex-1 min-h-0 flex flex-col justify-evenly overflow-hidden">
            {mainNavItems.map((item) => (
              <SidebarItem
                key={item.to}
                to={item.to}
                label={item.label}
                icon={item.icon}
                active={isItemActive(item.to)}
                collapsed
                accent={item.accent}
                pathSlug={item.pathSlug}
                levelKey={item.levelKey}
              />
            ))}
            <SidebarItem
              to={settingsItem.to}
              label={settingsItem.label}
              icon={settingsItem.icon}
              active={isItemActive(settingsItem.to)}
              collapsed
            />
            <button
              type="button"
              onClick={handleLogout}
              className="forge-sidebar-link w-full forge-sidebar-link--collapsed forge-sidebar-link--nav-default"
              title="Выход"
            >
              <span className="forge-icon-badge forge-icon-badge--md forge-icon-badge--glass relative z-10 shrink-0">
                <span className="forge-icon-badge__glow" aria-hidden />
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </span>
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar">
              <div className="pb-0.5">
                <SidebarItem
                  to={dailyNavItem.to}
                  label={dailyNavItem.label}
                  icon={dailyNavItem.icon}
                  active={isItemActive(dailyNavItem.to)}
                  collapsed={false}
                  accent={dailyNavItem.accent}
                />
              </div>
              {navGroups.map((group, gi) => {
                const groupOpen = openGroups.has(gi)
                return (
                <div
                  key={gi}
                  className={[
                    'forge-sidebar-group',
                    groupOpen ? 'forge-sidebar-group--open' : '',
                    hoverSuppressedGroup === gi ? 'forge-sidebar-group--hover-suppressed' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onMouseLeave={() => setHoverSuppressedGroup((g) => (g === gi ? null : g))}
                >
                  <div className="forge-sidebar-divider h-px bg-[var(--glass-border)] opacity-50" />
                  {group.label && (
                    <button
                      type="button"
                      className="forge-sidebar-group-label forge-sidebar-group-button"
                      onClick={(event) => {
                        toggleGroup(gi)
                        event.currentTarget.blur()
                      }}
                      aria-expanded={groupOpen}
                    >
                      <span className="forge-sidebar-group-button__label">{group.label}</span>
                      <svg
                        className={`forge-sidebar-group-chevron ${groupOpen ? 'forge-sidebar-group-chevron--open' : ''}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.25"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden
                      >
                        <path d="M9 18l6-6-6-6" />
                      </svg>
                    </button>
                  )}
                  {group.hint && (
                    <span className="forge-sidebar-group-hint">{group.hint}</span>
                  )}
                  <div className="forge-sidebar-group-items space-y-0 pb-0.5">
                    {group.items.map((item) => (
                      <SidebarItem
                        key={item.to}
                        to={item.to}
                        label={item.label}
                        icon={item.icon}
                        active={isItemActive(item.to)}
                        collapsed={false}
                        accent={item.accent}
                        pathSlug={item.pathSlug}
                        levelKey={item.levelKey}
                      />
                    ))}
                  </div>
                </div>
              )})}
            </div>
            <div className="forge-sidebar-divider h-px bg-[var(--glass-border)] opacity-50 mt-0.5 shrink-0" />
            {renderFooter(false)}
          </>
        )}
      </nav>
    </aside>
  )
}
