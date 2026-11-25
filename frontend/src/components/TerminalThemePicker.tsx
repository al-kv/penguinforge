import type React from 'react'
import { useMemo } from 'react'
import { useThemeStore } from '../store/themeStore'
import { getXtermThemes, type XtermThemeKey } from '../utils/xtermThemes'

type Props = {
  value: XtermThemeKey
  onChange: (key: XtermThemeKey) => void
  label?: string
  groupAriaLabel?: string
}

export default function TerminalThemePicker({ value, onChange, label, groupAriaLabel }: Props): React.ReactElement {
  const appTheme = useThemeStore((s) => s.theme)
  const themes = useMemo(() => getXtermThemes(appTheme), [appTheme])

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {label ? (
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] opacity-80">
          {label}
        </span>
      ) : null}
      <div
        className="inline-flex items-center gap-0.5 rounded-full border p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
        style={{ borderColor: 'var(--glass-border)', backgroundColor: 'rgba(0,0,0,0.22)' }}
        role="group"
        aria-label={groupAriaLabel ?? label}
      >
        {(Object.keys(themes) as XtermThemeKey[]).map((k) => {
          const meta = themes[k]
          const selected = value === k
          return (
            <button
              key={k}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(k)}
              title={meta.label}
              className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-[11px] font-semibold tracking-tight transition-all duration-200 ${
                selected
                  ? 'sandbox-theme-pill--active'
                  : 'text-[var(--text-secondary)] hover:bg-white/[0.07] hover:text-[var(--text-primary)]'
              }`}
            >
              <span
                className="relative h-3 w-3 shrink-0 rounded-full border border-white/25 shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
                style={{ backgroundColor: meta.theme.background }}
                aria-hidden
              >
                {selected ? (
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/35">
                    <svg className="h-2 w-2 text-[var(--icon-accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3.5} aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </span>
                ) : null}
              </span>
              <span className="pr-0.5">{meta.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function useAppXtermThemes() {
  const appTheme = useThemeStore((s) => s.theme)
  return useMemo(() => getXtermThemes(appTheme), [appTheme])
}
