import type React from 'react'

type IconProps = { className?: string }

const base = 'shrink-0'

export function IconFlame({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M12 22c4-3 7-7 7-11a7 7 0 0 0-14 0c0 4 3 8 7 11Z" />
      <path d="M12 22c-2-2-3-4-3-6a3 3 0 0 1 6 0c0 2-1 4-3 6Z" />
    </svg>
  )
}

export function IconStar({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2l2.9 6.9L22 10l-5.5 4.7L18.2 22 12 18.2 5.8 22l1.7-7.3L2 10l7.1-1.1L12 2Z" />
    </svg>
  )
}

export function IconBolt({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z" />
    </svg>
  )
}

export function IconBook({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
    </svg>
  )
}

export function IconTarget({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  )
}

export function IconRocket({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09Z" />
      <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2Z" />
      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </svg>
  )
}

export function IconCelebrate({ className = 'w-5 h-5' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="m4 14 4-2 2-4 2 4 4 2-4 2-2 4-2-4-4-2Z" />
      <path d="M16 6l1-2 1 2 2 1-2 1-1 2-1-2-2-1Z" />
      <path d="M20 14v4M18 16h4" />
    </svg>
  )
}

export function IconWave({ className = 'w-5 h-5' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0" />
      <path d="M4 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0" />
    </svg>
  )
}

export function IconGradCap({ className = 'w-5 h-5' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M22 10 12 5 2 10l10 5 10-5Z" />
      <path d="M6 12v5c0 1 3 3 6 3s6-2 6-3v-5" />
    </svg>
  )
}

export function IconLightbulb({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12v2h8v-2a7 7 0 0 0-4-12Z" />
    </svg>
  )
}

export function IconFactory({ className = 'w-5 h-5' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M2 20h20M4 20V10l4-2v12M10 20V6l4-2v16M16 20V4l4-2v18" />
      <path d="M8 10h.01M14 8h.01M18 6h.01" />
    </svg>
  )
}

export function IconLab({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="9" y="2" width="6" height="2.25" rx="0.4" />
      <path d="M9 4.25h6L19.1 18.1a2.1 2.1 0 0 1-2 2.9H6.9a2.1 2.1 0 0 1-2-2.9L9 4.25Z" />
      <path d="M7.75 13h8.5" />
      <path
        fill="currentColor"
        fillOpacity="0.26"
        stroke="none"
        d="M8 13.35h8v3.45c0 .55-.45 1-1 1.2H9c-.55-.2-1-.65-1-1.2v-3.45Z"
      />
      <circle cx="10.75" cy="9" r="0.75" fill="currentColor" stroke="none" opacity="0.55" />
      <circle cx="13.5" cy="10.25" r="0.55" fill="currentColor" stroke="none" opacity="0.45" />
    </svg>
  )
}

export function IconWrench({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z" />
    </svg>
  )
}

export function IconKeyboard({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
    </svg>
  )
}

export function IconArrowRight({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} forge-link__arrow forge-btn-arrow ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

export function IconArrowLeft({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  )
}

export function IconChevronRight({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
}

export function IconChevronDown({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export function IconExternal({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  )
}

/** Иконка ответа помощника (вместо emoji) */
export function IconAssistant({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <rect x="5" y="8" width="14" height="10" rx="3" />
      <circle cx="9.5" cy="13" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="13" r="1" fill="currentColor" stroke="none" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
      <path d="M12 18v2" />
    </svg>
  )
}

/** Личный кабинет — профиль пользователя в круге */
export function IconCabinet({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="9.75" r="3.15" />
      <path d="M6.75 19.25c0-2.85 2.35-5.15 5.25-5.15s5.25 2.3 5.25 5.15" />
    </svg>
  )
}

/** Карточки — веер из трёх карт с ромбом */
export function IconFlashcard({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <g transform="rotate(-14 8.5 14)">
        <rect x="4.5" y="6.5" width="8" height="12.5" rx="1.5" />
        <circle cx="6" cy="8" r="0.65" fill="currentColor" stroke="none" />
      </g>
      <g transform="rotate(14 15.5 14)">
        <rect x="11.5" y="6.5" width="8" height="12.5" rx="1.5" />
        <circle cx="18.25" cy="17.25" r="0.65" fill="currentColor" stroke="none" />
      </g>
      <rect x="7.25" y="4.75" width="9.5" height="14.5" rx="1.75" />
      <path d="M12 10.25 13.85 12.25 12 14.25 10.15 12.25Z" />
      <circle cx="9" cy="6.75" r="0.7" fill="currentColor" stroke="none" />
      <circle cx="15" cy="17.25" r="0.7" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** Упражнения — пустой лист + ручка */
export function IconClipboardCheck({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4.25" y="3.25" width="11.25" height="17.75" rx="1.85" />
      <path d="M16.5 4.25h2.5" />
      <path d="M17.75 6.25 12.75 14.5" />
      <path d="M12.75 14.5 10.75 16.75" />
    </svg>
  )
}

/** Терминал — сессия shell */
export function IconTerminal({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M6 9l3 3-3 3" />
      <path d="M11 15h7" />
    </svg>
  )
}

/** Человек за ноутбуком — общая база Junior / Middle */
function AdminAtPcBase(): React.ReactElement {
  return (
    <g transform="translate(-0.75 0.5)">
      <circle cx="11.25" cy="7.25" r="2.25" />
      <path d="M8 9.75c1.5-.75 3-.95 4.5-.95s3 .2 4.5.95" />
      <rect x="4" y="10.75" width="12.5" height="9.25" rx="1.85" />
      <circle cx="10.25" cy="15.25" r="1.35" />
      <path d="M3.5 20.5h13.5" />
    </g>
  )
}

function RomanLevel({ level }: { level: 1 | 2 }): React.ReactElement {
  if (level === 1) {
    return <path d="M20.75 5.75v4" />
  }
  return (
    <>
      <path d="M18.15 5.75v4" />
      <path d="M21.55 5.75v4" />
    </>
  )
}

/** Junior Administrator — за ноутбуком + I */
export function IconJunior({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <AdminAtPcBase />
      <RomanLevel level={1} />
    </svg>
  )
}

/** Middle Administrator — за ноутбуком + II */
export function IconMiddle({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <AdminAtPcBase />
      <RomanLevel level={2} />
    </svg>
  )
}

/** DevOps Practitioner — две параллельные шестерёнки */
export function IconPipeline({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="8" cy="12" r="4.25" />
      <circle cx="8" cy="12" r="1.35" />
      <path d="M8 6.9v1.5M8 17.1v1.5M4.1 12h1.5M11.9 12h1.5" />
      <circle cx="16" cy="12" r="4.25" />
      <circle cx="16" cy="12" r="1.35" />
      <path d="M16 6.9v1.5M16 17.1v1.5M12.1 12h1.5M19.9 12h1.5" />
    </svg>
  )
}

/** Troubleshooting — шестерёнка сверху + треугольник с «!» (читаемо в бейдже) */
export function IconTroubleshoot({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="7.5" r="4.6" />
      <circle cx="12" cy="7.5" r="1.55" />
      <path d="M12 2.25v1.85M12 12.65v1.85M7.15 7.5h1.85M16 7.5h1.85" />
      <path d="M12 13.75 5.75 22h12.5L12 13.75Z" />
      <path d="M12 16.5v4" />
      <circle cx="12" cy="21.25" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** Cyber Defense — угроза на периметре */
export function IconShieldAlert({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M12 8v4" />
      <circle cx="12" cy="16" r="0.5" fill="currentColor" />
    </svg>
  )
}

/** Blue Team — защита подтверждена */
export function IconShieldCheck({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  )
}

/** Кибербезопасность — щит + замок (читаемо в мелком бейдже) */
export function IconCyberSecurity({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="M9.5 12.75V10.25a2.5 2.5 0 0 1 5 0v2.5" />
      <rect x="9.25" y="12.75" width="5.5" height="4.75" rx="0.85" />
    </svg>
  )
}

/** Симуляция рабочего дня */
export function IconProductionDay({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6l4 2.5" />
    </svg>
  )
}

/** Расследования — лупа + шляпа детектива (крупно для бейджа) */
export function IconInvestigation({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3.5 10.25c0-1 3.75-2.25 8.5-2.25s8.5 1.25 8.5 2.25" />
      <path d="M6.5 10.25 7.25 6.75Q12 4 16.75 6.75l.75 3.5" />
      <path d="M7 8.5h10" />
      <circle cx="12" cy="15.25" r="6.25" />
      <path d="M16.75 19.25 22 22.5" />
    </svg>
  )
}

/** Конструктор сценариев — лампочка + шестерёнка */
export function IconGenerator({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 2.75a5.75 5.75 0 0 0-3.75 9.9V15.5h7.5v-2.85A5.75 5.75 0 0 0 12 2.75Z" />
      <path d="M9.25 16.5h5.5" />
      <path d="M10.25 18.5h3.5" />
      <circle cx="16.75" cy="17.25" r="3.25" />
      <circle cx="16.75" cy="17.25" r="1" />
      <path d="M16.75 13.75v1.5M16.75 19.25v1.5M13.25 17.25h1.5M19.25 17.25h1.5" />
    </svg>
  )
}

/** Chaos — сбой / инцидент */
export function IconChaos({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <path d="M12 9v4" />
      <circle cx="12" cy="17" r="0.5" fill="currentColor" />
    </svg>
  )
}

/** Прогресс / аналитика */
export function IconAnalytics({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 20V4" />
      <path d="M3 20h18" />
      <path d="M7 16v-4M11 16V8M15 16v-6M19 16V6" />
    </svg>
  )
}

/** Отзывы */
export function IconFeedback({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V6a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v9Z" />
      <path d="M8 9h8M8 13h5" />
    </svg>
  )
}

/** Guilds — гильдии */
export function IconGuild({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 2 4 5v6.5c0 4.7 3.2 9 8 10.5 4.8-1.5 8-5.8 8-10.5V5l-8-3Z" />
      <path d="M9 11.5 11 13.5 15.5 9" />
    </svg>
  )
}

/** Multiplayer — групповые комнаты */
export function IconMultiplayer({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="9" cy="8" r="3.25" />
      <path d="M3.25 20c0-3.15 2.55-5.5 5.75-5.5s5.75 2.35 5.75 5.5" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M15.5 20c0-2.35 1.1-4.15 3.35-4.75" />
    </svg>
  )
}

/** Настройки */
export function IconSettings({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

/** MAN-справочник — папка с надписью MAN */
export function IconManPage({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path
        d="M3 7.75h6.25l1.75 2.25H20.25c.55 0 1 .45 1 1v9.75c0 .55-.45 1-1 1H3.75c-.55 0-1-.45-1-1V8.75c0-.55.45-1 1-1Z"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <text
        x="12"
        y="17"
        fill="currentColor"
        stroke="none"
        fontSize="7.75"
        fontWeight="800"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        textAnchor="middle"
        letterSpacing="-0.35"
      >
        MAN
      </text>
    </svg>
  )
}

/** Выход */
export function IconLogout({ className = 'w-4 h-4' }: IconProps): React.ReactElement {
  return (
    <svg className={`${base} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  )
}
