import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './i18n'
import App from './App'
import { applyThemeClass, type Theme } from './store/themeStore'

const persisted = localStorage.getItem('penguinforge-theme')
const saved = persisted ? JSON.parse(persisted).state : null
const rawTheme = saved?.theme
const rawAccent = saved?.accent

function resolveInitialTheme(): Theme {
  if (rawTheme === 'green' || rawTheme === 'beige' || rawTheme === 'red') return 'cosmic'
  if (rawTheme === 'purple' || rawTheme === 'cosmic' || rawTheme === 'mist' || rawTheme === 'neon' || rawTheme === 'zen' || rawTheme === 'marble') return rawTheme
  if (rawAccent === 'green' || rawAccent === 'red') return 'cosmic'
  return 'mist'
}

applyThemeClass(resolveInitialTheme())

const rootEl = document.getElementById('root')

if (!rootEl) {
  throw new Error('Root element #root not found')
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>
)
