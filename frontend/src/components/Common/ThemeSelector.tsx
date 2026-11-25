import type React from 'react'
import { useThemeStore, THEME_META, type Theme } from '../../store/themeStore'

const THEME_SWATCHES: Record<Theme, string> = {
  mist: 'bg-gradient-to-b from-[#B2C1C8] via-[#E8CAA3] to-[#FF8B8B]',
  purple: 'bg-gradient-to-br from-[#FF8C42] via-[#2A2431] to-[#241B2F]',
  cosmic: 'bg-gradient-to-br from-[#00D2FF] via-[#1a1040] to-[#050714]',
  neon: 'bg-gradient-to-br from-[#fafafa] via-[#d4d4d8] to-zinc-950',
  zen: 'bg-gradient-to-br from-[#C04D31] via-[#121212] to-[#0D0D0D]',
  marble: 'bg-gradient-to-br from-[#22D3EE] via-[#FF8400] to-[#0A0B0F]',
}

const THEME_ORDER: Theme[] = ['mist', 'purple', 'cosmic', 'neon', 'zen', 'marble']

type Props = {
  variant?: 'compact' | 'full'
  onChange?: () => void
}

export default function ThemeSelector({ variant = 'full', onChange }: Props): React.ReactElement {
  const theme = useThemeStore((s) => s.theme)
  const setTheme = useThemeStore((s) => s.setTheme)

  const pick = (id: Theme) => {
    setTheme(id)
    onChange?.()
  }

  const options = THEME_ORDER.map((id) => ({
    id,
    swatch: THEME_SWATCHES[id],
    ...THEME_META[id],
  }))

  if (variant === 'compact') {
    return (
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">Тема</span>
        <div className="flex items-center gap-1.5">
          {options.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => pick(item.id)}
              className={`h-7 w-7 rounded-full border-2 transition-all duration-300 ${item.swatch} ${
                theme === item.id ? 'scale-110 ring-2 ring-[var(--icon-accent)] ring-offset-1 ring-offset-[var(--page-bg)]' : 'opacity-75 hover:opacity-100 hover:scale-105'
              }`}
              style={{ borderColor: theme === item.id ? 'var(--icon-accent)' : 'var(--glass-border)' }}
              title={item.title}
              aria-label={item.title}
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-2">
      {options.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => pick(item.id)}
          className="forge-theme-card p-2.5 rounded-2xl border text-left transition-all duration-300"
          style={
            theme === item.id
              ? {
                  borderColor: 'var(--icon-accent)',
                  backgroundColor: 'var(--icon-accent-soft)',
                  boxShadow: '0 0 28px -8px var(--glow-color)',
                }
              : { borderColor: 'var(--glass-border)' }
          }
        >
          <div className={`h-12 rounded-xl mb-2 ${item.swatch} shadow-inner`} />
          <span
            className={`block text-[11px] font-semibold ${theme === item.id ? 'text-[var(--icon-accent)]' : 'text-[var(--text-primary)]'}`}
          >
            {item.label}
          </span>
          <span className="block text-[10px] text-[var(--text-secondary)] mt-0.5">{item.subtitle}</span>
        </button>
      ))}
    </div>
  )
}
