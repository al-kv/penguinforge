import type React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import LogoWithCircle from '../Common/LogoWithCircle'

type SocialButtonProps = {
  label: string
  children: React.ReactNode
}

function SocialButton({ label, children }: SocialButtonProps): React.ReactElement {
  return (
    <button
      type="button"
      className="ui-icon-btn glass-focus inline-flex items-center justify-center text-slate-800 dark:text-white/85"
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}

export default function Footer(): React.ReactElement {
  const { t } = useTranslation()
  const year = new Date().getFullYear()

  return (
    <footer className="mt-10 pb-8">
      <div className="max-w-7xl mx-auto px-4">
        <div className="glass-panel-strong rounded-3xl">
          <div className="px-6 pt-7 pb-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div>
                <div className="flex items-center gap-3">
                  <LogoWithCircle size={54} />
                  <div>
                    <div className="text-base font-semibold text-slate-950 dark:text-white tracking-tight">{t('app.name')}</div>
                    <div className="text-sm text-slate-600 dark:text-white/65">{t('footer.tagline')}</div>
                  </div>
                </div>
                <div className="mt-3 text-sm text-slate-700 dark:text-white/70 leading-relaxed hidden sm:block">{t('footer.about')}</div>
              </div>

              <div>
                <div className="text-sm font-semibold text-slate-950 dark:text-white/85">{t('footer.contactsTitle')}</div>
                <div className="mt-3 space-y-2 text-sm text-slate-700 dark:text-white/70">
                  <div className="flex items-center gap-2">
                    <span className="opacity-80">•</span>
                    <span>Aleksandr Kaurov</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="opacity-80">•</span>
                    <span>Aleksandr Seliverstov</span>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-sm font-semibold text-slate-950 dark:text-white/85">{t('footer.navigationTitle')}</div>
                <div className="mt-3 grid gap-2 text-sm">
                  <Link to="/dashboard" className="text-slate-700 hover:text-slate-950 dark:text-white/70 dark:hover:text-white transition-colors">
                    {t('nav.dashboard')}
                  </Link>
                  <Link to="/commands" className="text-slate-700 hover:text-slate-950 dark:text-white/70 dark:hover:text-white transition-colors">
                    {t('nav.commands', 'Команды')}
                  </Link>
                  <Link to="/flashcards/review" className="text-slate-700 hover:text-slate-950 dark:text-white/70 dark:hover:text-white transition-colors">
                    {t('nav.flashcards')}
                  </Link>
                  <Link to="/exercises" className="text-slate-700 hover:text-slate-950 dark:text-white/70 dark:hover:text-white transition-colors">
                    {t('nav.exercises')}
                  </Link>
                  <Link to="/analytics" className="text-slate-700 hover:text-slate-950 dark:text-white/70 dark:hover:text-white transition-colors">
                    {t('nav.analytics')}
                  </Link>
                  <Link to="/reviews" className="text-slate-700 hover:text-slate-950 dark:text-white/70 dark:hover:text-white transition-colors">
                    {t('nav.reviews', 'Отзывы')}
                  </Link>
                </div>
              </div>

              <div>
                <div className="text-sm font-semibold text-slate-950 dark:text-white/85">{t('footer.socialTitle')}</div>
                <div className="mt-3 flex gap-3">
                  <SocialButton label={t('footer.social.telegram')}>
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21 4 3 11l7 2 2 7 3-4 5 4 1-16Z" />
                    </svg>
                  </SocialButton>
                  <SocialButton label={t('footer.social.github')}>
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M9 19c-4 1.5-4-2.5-5-3m10 6v-3.2c0-.9.3-1.4.8-1.8-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.6.1-3.3 0 0 1-.3 3.4 1.2 1-.3 2-.4 3-.4s2 .1 3 .4c2.4-1.5 3.4-1.2 3.4-1.2.6 1.7.2 3 .1 3.3.8.8 1.2 1.9 1.2 3.2 0 4.7-2.8 5.7-5.5 6 .5.4.9 1.1.9 2.2V22" />
                    </svg>
                  </SocialButton>
                  <SocialButton label={t('footer.social.web')}>
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <path d="M2 12h20" />
                      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z" />
                    </svg>
                  </SocialButton>
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-center">
              <div className="text-sm text-slate-600 dark:text-white/60 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                <span>
                  © {year} {t('app.name')}
                </span>
                <span className="text-slate-400 dark:text-white/30">|</span>
                <Link
                  to="/privacy"
                  className="text-slate-700 hover:text-slate-950 dark:text-white/70 dark:hover:text-white transition-colors glass-focus"
                >
                  {t('footer.privacyPolicy')}
                </Link>
                <span className="text-slate-400 dark:text-white/30">|</span>
                <Link
                  to="/terms"
                  className="text-slate-700 hover:text-slate-950 dark:text-white/70 dark:hover:text-white transition-colors glass-focus"
                >
                  {t('footer.terms')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
