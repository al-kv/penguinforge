import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import en from './locales/en'
import ru from './locales/ru'

type SupportedLanguage = 'en' | 'ru'

function getInitialLanguage(): SupportedLanguage {
  if (typeof window === 'undefined') return 'en'
  const saved = localStorage.getItem('lang')
  if (saved === 'ru' || saved === 'en') return saved

  const browser = (navigator.language || 'en').toLowerCase()
  return browser.startsWith('ru') ? 'ru' : 'en'
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ru: { translation: ru },
  },
  lng: getInitialLanguage(),
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
})

i18n.on('languageChanged', (lng) => {
  if (typeof window === 'undefined') return
  localStorage.setItem('lang', String(lng))
})

export default i18n
