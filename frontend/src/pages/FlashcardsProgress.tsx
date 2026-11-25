import type React from 'react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import api from '../services/api'
import Spinner from '../components/Common/Spinner'
import { IconArrowRight } from '../components/Common/ForgeIcons'
import { toast } from '../store/toastStore'

type FlashcardsStats = {
  total_reviewed: number
  total_learned: number
  percentage: number
}

export default function FlashcardsProgress(): React.ReactElement {
  const { t } = useTranslation()

  const [stats, setStats] = useState<FlashcardsStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchStats = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = (await api.get('/flashcards/stats')) as any
      setStats((response?.data || null) as FlashcardsStats | null)
    } catch (err: any) {
      const msg = err?.response?.data?.error || t('flashcards.fetchFailed')
      setError(msg)
      toast().error(msg)
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  if (loading) {
    return (
      <div className="app-page-shell">
        <h1 className="page-title mb-6">{t('flashcards.title')}</h1>
        <div className="forge-panel p-6 inline-flex items-center gap-3">
          <Spinner />
          <span className="text-[var(--text-secondary)]">{t('common.loading')}</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="app-page-shell">
        <h1 className="page-title mb-6">{t('flashcards.title')}</h1>
        <div className="forge-alert forge-alert--error mb-4">{error}</div>
        <button type="button" onClick={fetchStats} className="forge-btn-primary cursor-pointer">
          {t('common.retry')}
        </button>
      </div>
    )
  }

  const totalReviewed = stats?.total_reviewed ?? 0
  const totalLearned = stats?.total_learned ?? 0
  const percentage = stats?.percentage ?? 0

  return (
    <div className="app-page-shell">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <p className="forge-eyebrow">Flashcards</p>
          <h1 className="page-title mt-1">{t('flashcards.title')}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/flashcards/review" className="forge-btn-primary cursor-pointer">
            {t('flashcards.startReview', 'Начать повторение')}
            <IconArrowRight className="w-4 h-4" />
          </Link>
          <button type="button" onClick={fetchStats} className="forge-btn-secondary cursor-pointer">
            {t('common.refresh')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="forge-stat-card">
          <div className="forge-stat-card__label">{t('flashcards.totalReviewed', 'Всего повторено')}</div>
          <div className="forge-stat-card__value">{totalReviewed}</div>
        </div>
        <div className="forge-stat-card">
          <div className="forge-stat-card__label">{t('flashcards.totalLearned', 'Выучено')}</div>
          <div className="forge-stat-card__value forge-stat-card__value--accent">{totalLearned}</div>
        </div>
        <div className="forge-stat-card">
          <div className="forge-stat-card__label">{t('flashcards.progress', 'Прогресс')}</div>
          <div className="forge-stat-card__value">{Math.round(percentage)}%</div>
        </div>
        <div className="forge-stat-card">
          <div className="forge-stat-card__label">{t('flashcards.remaining', 'Осталось выучить')}</div>
          <div className="forge-stat-card__value">{Math.max(0, totalReviewed - totalLearned)}</div>
        </div>
      </div>

      <div className="mt-6 forge-panel p-6">
        <p className="text-[var(--text-secondary)]">
          {t(
            'flashcards.progressPlaceholder',
            'Таблица прогресса по всем карточкам будет здесь (статус, след. повторение, ease factor, кол-во повторений).',
          )}
        </p>
      </div>
    </div>
  )
}
