import type React from 'react'
import {
  IconAnalytics,
  IconBolt,
  IconBook,
  IconCabinet,
  IconChaos,
  IconClipboardCheck,
  IconFlashcard,
  IconGenerator,
  IconInvestigation,
  IconMultiplayer,
  IconGuild,
  IconJunior,
  IconLab,
  IconManPage,
  IconMiddle,
  IconPipeline,
  IconProductionDay,
  IconShieldAlert,
  IconCyberSecurity,
  IconTerminal,
  IconTroubleshoot,
  IconFeedback,
  IconSettings,
  IconLogout,
} from '../Common/ForgeIcons'

/** Иконки сайдбара — те же семантики, что на страницах разделов */
const nav = 'sidebar-nav-icon'

export const PATH_SIDEBAR_ICONS: Record<string, React.ReactElement> = {
  'linux-junior-admin': <IconJunior className={`${nav} sidebar-nav-icon--boost`} />,
  'linux-middle-admin': <IconMiddle className={`${nav} sidebar-nav-icon--boost`} />,
  'devops-practitioner': <IconPipeline className={`${nav} sidebar-nav-icon--boost`} />,
  'troubleshooting-master': <IconTroubleshoot className={`${nav} sidebar-nav-icon--boost sidebar-nav-icon--boost-strong`} />,
  'cyber-defense-analyst': <IconShieldAlert className={nav} />,
}

export const ROUTE_SIDEBAR_ICONS: Record<string, React.ReactElement> = {
  '/daily': <IconBolt className={`${nav} sidebar-nav-icon--fill`} />,
  '/learning': <IconCabinet className={nav} />,
  '/flashcards/review': <IconFlashcard className={`${nav} sidebar-nav-icon--boost`} />,
  '/exercises': <IconClipboardCheck className={`${nav} sidebar-nav-icon--boost`} />,
  '/commands': <IconBook className={nav} />,
  '/terminal': <IconTerminal className={nav} />,
  '/production-day': <IconProductionDay className={nav} />,
  '/incidents': <IconInvestigation className={`${nav} sidebar-nav-icon--boost`} />,
  '/multiplayer': <IconMultiplayer className={nav} />,
  '/guilds': <IconGuild className={nav} />,
  '/scenario-generator': <IconGenerator className={nav} />,
  '/lab': <IconLab className={nav} />,
  '/chaos': <IconChaos className={nav} />,
  '/blue-team': <IconCyberSecurity className={nav} />,
  '/man': <IconManPage className={`${nav} sidebar-nav-icon--boost`} />,
  '/analytics': <IconAnalytics className={nav} />,
  '/reviews': <IconFeedback className={nav} />,
  '/profile': <IconSettings className={nav} />,
}

export const SIDEBAR_LOGOUT_ICON = <IconLogout className={nav} />

export function sidebarIconForPath(slug: string): React.ReactElement {
  return PATH_SIDEBAR_ICONS[slug] ?? <IconBook className={nav} />
}

export function sidebarIconForRoute(to: string): React.ReactElement {
  if (ROUTE_SIDEBAR_ICONS[to]) return ROUTE_SIDEBAR_ICONS[to]
  const prefix = Object.keys(ROUTE_SIDEBAR_ICONS).find((route) => to.startsWith(`${route}/`))
  return prefix ? ROUTE_SIDEBAR_ICONS[prefix] : <IconBook className={nav} />
}
