import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Цветовые темы интерфейса */
export type Theme = 'purple' | 'cosmic' | 'mist' | 'neon' | 'zen' | 'marble'

/** Подписи тем в UI (id в коде не меняем — только отображение) */
export const THEME_META: Record<
  Theme,
  { label: string; subtitle: string; title: string }
> = {
  mist: {
    label: 'Туманная',
    subtitle: 'сланец · персик',
    title: 'Туманная — спокойная палитра slate, peach и coral',
  },
  purple: {
    label: 'Горная',
    subtitle: 'слива · закат',
    title: 'Горная — тёмный дашборд, слива и оранжевый акцент',
  },
  cosmic: {
    label: 'Космическая',
    subtitle: 'ночь · циан',
    title: 'Космическая — глубокий космос, неоновый циан и фиолетовая туманность',
  },
  neon: {
    label: 'Неоновая',
    subtitle: 'web3 · розовый',
    title: 'Неоновая — угольный фон и розово-оранжевый glow',
  },
  zen: {
    label: 'Онсэн',
    subtitle: 'япония · терракота',
    title: 'Онсэн — тёмный charcoal и терракотовый акцент',
  },
  marble: {
    label: 'Техно',
    subtitle: 'уголь · циан · янтарь',
    title: 'Техно — футуристический дашборд: неоновый циан и янтарные CTA',
  },
}

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
}

const THEME_CLASSES = ['theme-purple', 'theme-cosmic', 'theme-mist', 'theme-neon', 'theme-zen', 'theme-marble', 'theme-green', 'theme-beige', 'theme-red'] as const
const LEGACY_CLASSES = ['light', 'warm', 'dark', 'accent-purple', 'accent-green', 'accent-red']

function normalizeTheme(value: unknown, legacyAccent?: unknown): Theme {
  if (value === 'green' || value === 'beige' || value === 'red') return 'cosmic'
  if (value === 'purple' || value === 'cosmic' || value === 'mist' || value === 'neon' || value === 'zen' || value === 'marble') return value
  if (legacyAccent === 'green' || legacyAccent === 'red') return 'cosmic'
  return 'mist'
}

export function applyThemeClass(theme: Theme) {
  const root = document.documentElement
  for (const cls of [...THEME_CLASSES, ...LEGACY_CLASSES]) {
    root.classList.remove(cls)
  }
  root.classList.add(`theme-${theme}`)
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: 'mist',
      setTheme: (theme: Theme) => {
        applyThemeClass(theme)
        set({ theme })
      },
    }),
    {
      name: 'penguinforge-theme',
      version: 10,
      migrate: (persistedState: any) => {
        const nextTheme = normalizeTheme(persistedState?.theme, persistedState?.accent)
        return { theme: nextTheme }
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          const nextTheme = normalizeTheme((state as any).theme)
          state.theme = nextTheme
          applyThemeClass(nextTheme)
        }
      },
    }
  )
)
