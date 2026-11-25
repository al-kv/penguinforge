import type { Theme } from '../store/themeStore'

export type XtermThemeKey = 'classic' | 'nord' | 'solarized'

export type XtermThemeDef = {
  label: string
  theme: Record<string, string>
}

// Единая палитра для всех тем (One Dark / Vercel style)
const VERGEL_THEME = {
  background: '#09090b',
  foreground: '#fafafa',
  cursor: '#a78bfa',
  selectionBackground: 'rgba(167, 139, 250, 0.25)',
  black: '#18181b',
  red: '#ef4444',
  green: '#10b981',
  yellow: '#f59e0b',
  blue: '#3b82f6',
  magenta: '#a855f7',
  cyan: '#06b6d4',
  white: '#e4e4e7',
  brightBlack: '#52525b',
  brightRed: '#f87171',
  brightGreen: '#34d399',
  brightYellow: '#fbbf24',
  brightBlue: '#60a5fa',
  brightMagenta: '#c084fc',
  brightCyan: '#22d3ee',
  brightWhite: '#ffffff',
}

const PURPLE: Record<XtermThemeKey, XtermThemeDef> = {
  classic: { label: 'Plum', theme: { ...VERGEL_THEME } },
  nord: { label: 'Dusk', theme: { ...VERGEL_THEME } },
  solarized: { label: 'Summit', theme: { ...VERGEL_THEME } },
}

const COSMIC: Record<XtermThemeKey, XtermThemeDef> = {
  classic: { label: 'Nebula', theme: { ...VERGEL_THEME } },
  nord: { label: 'Orbit', theme: { ...VERGEL_THEME } },
  solarized: { label: 'Void', theme: { ...VERGEL_THEME } },
}

const MIST: Record<XtermThemeKey, XtermThemeDef> = {
  classic: { label: 'Slate', theme: { ...VERGEL_THEME } },
  nord: { label: 'Peach', theme: { ...VERGEL_THEME } },
  solarized: { label: 'Coral', theme: { ...VERGEL_THEME } },
}

const NEON: Record<XtermThemeKey, XtermThemeDef> = {
  classic: { label: 'Tokyo', theme: { ...VERGEL_THEME } },
  nord: { label: 'Ember', theme: { ...VERGEL_THEME } },
  solarized: { label: 'Flare', theme: { ...VERGEL_THEME } },
}

const ZEN: Record<XtermThemeKey, XtermThemeDef> = {
  classic: { label: 'Onsen', theme: { ...VERGEL_THEME } },
  nord: { label: 'Forest', theme: { ...VERGEL_THEME } },
  solarized: { label: 'Lantern', theme: { ...VERGEL_THEME } },
}

const MARBLE: Record<XtermThemeKey, XtermThemeDef> = {
  classic: { label: 'Carbon', theme: { ...VERGEL_THEME } },
  nord: { label: 'Circuit', theme: { ...VERGEL_THEME } },
  solarized: { label: 'Amber', theme: { ...VERGEL_THEME } },
}

export function getXtermThemes(appTheme: Theme): Record<XtermThemeKey, XtermThemeDef> {
  if (appTheme === 'cosmic') return COSMIC
  if (appTheme === 'mist') return MIST
  if (appTheme === 'neon') return NEON
  if (appTheme === 'zen') return ZEN
  if (appTheme === 'marble') return MARBLE
  return PURPLE
}
