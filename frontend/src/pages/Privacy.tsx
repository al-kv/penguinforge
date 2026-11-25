import type React from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

export default function Privacy(): React.ReactElement {
  const { t } = useTranslation()

  return (
    <div className="landing-page min-h-screen" style={{ backgroundColor: 'var(--page-bg)' }}>
      <div className="absolute inset-0 app-bg" aria-hidden />
      <div className="relative z-10 p-6 sm:p-10 max-w-3xl mx-auto">
        <Link to="/" className="forge-link mb-8 inline-flex text-[var(--text-secondary)] hover:text-[var(--icon-accent)]">
          ← PenguinForge
        </Link>
        <p className="forge-eyebrow">Legal</p>
        <h1 className="page-title mt-2 mb-3">{t('privacy.title')}</h1>
        <p className="text-[var(--text-secondary)] mb-8">{t('privacy.updatedAt')}</p>

        <div className="forge-panel p-6 sm:p-8 space-y-6 text-[var(--text-secondary)] leading-relaxed">
          <p className="text-[var(--text-primary)]">{t('privacy.intro')}</p>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">{t('privacy.dataTitle')}</h2>
            <div className="space-y-2">
              <p>{t('privacy.dataPoint1')}</p>
              <p>{t('privacy.dataPoint2')}</p>
              <p>{t('privacy.dataPoint3')}</p>
            </div>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">{t('privacy.storageTitle')}</h2>
            <p>{t('privacy.storageText')}</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">{t('privacy.cookiesTitle')}</h2>
            <p>{t('privacy.cookiesText')}</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">{t('privacy.contactTitle')}</h2>
            <p>{t('privacy.contactText')}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
