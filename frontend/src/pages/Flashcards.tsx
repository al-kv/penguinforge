import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useOutletContext } from 'react-router-dom'
import Confetti from '../components/Confetti'
import Spinner from '../components/Common/Spinner'
import ForgeTabs from '../components/Common/ForgeTabs'
import { IconCelebrate } from '../components/Common/ForgeIcons'
import api from '../services/api'
import { useAuthStore } from '../store/authStore'
import { toast } from '../store/toastStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'

type Flashcard = {
  id: string
  command_id?: string
  question?: string
  question_ru?: string
  answer?: string
  answer_ru?: string
  examples?: string[]
  description?: string
  description_ru?: string
  command_description?: string
  command_description_ru?: string
  explanation?: string
  explanation_ru?: string
  how_it_works?: string
  how_it_works_ru?: string
}

type FlashcardsResponse = {
  deck_name?: string
  deck_title?: string
  total?: number
  cards?: Flashcard[]
  items?: Flashcard[]
}

type LevelChoice = 'junior' | 'middle' | 'senior'

export default function Flashcards(): React.ReactElement {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const refreshMe = useAuthStore((s) => s.refreshMe)
  const currentLevel = useAuthStore((s) => s.user?.current_level)
  const [selectedLevel, setSelectedLevel] = useState<LevelChoice>((currentLevel || 'junior') as LevelChoice)
  const [flashcards, setFlashcards] = useState<Flashcard[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [deckName, setDeckName] = useState<string>('')
  const [sessionCount, setSessionCount] = useState(0)
  const [showCompletion, setShowCompletion] = useState(false)

  const levelRef = useRef(currentLevel)

  useEffect(() => {
    levelRef.current = currentLevel
  }, [currentLevel])

  const isFlippedRef = useRef(isFlipped)
  const handleReviewRef = useRef<((quality: number) => void) | null>(null)
  const levelManuallySelectedRef = useRef(false)

  const selectedDifficulty = useMemo(() => {
    if (selectedLevel === 'middle') return 'intermediate'
    if (selectedLevel === 'senior') return 'advanced'
    return 'beginner'
  }, [selectedLevel])
  
  useEffect(() => {
    if (levelManuallySelectedRef.current) return
    if (!currentLevel) return
    if (currentLevel !== selectedLevel) {
      setSelectedLevel(currentLevel as LevelChoice)
    }
  }, [currentLevel, selectedLevel])

  const fetchFlashcards = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = (await api.get('/flashcards/due', {
        params: {
          level: selectedLevel,
          difficulty: selectedDifficulty,
          limit: 20,
        },
      })) as any
      const data = (response?.data || {}) as FlashcardsResponse
      const cards = (Array.isArray(data.cards) ? data.cards : Array.isArray(data.items) ? data.items : []) as Flashcard[]
      setFlashcards(cards)
      setDeckName(String(data.deck_name || data.deck_title || '').trim())
      setCurrentIndex(0)
      setIsFlipped(false)
    } catch (err: any) {
      const msg = err?.response?.data?.error || t('flashcards.fetchFailed')
      setError(msg)
      toast().error(msg)
    } finally {
      setLoading(false)
    }
  }, [selectedDifficulty, selectedLevel, t])

  useEffect(() => {
    fetchFlashcards()
  }, [fetchFlashcards])

  useEffect(() => {
    isFlippedRef.current = isFlipped
  }, [isFlipped])

  useEffect(() => {
    handleReviewRef.current = handleReview
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      if (e.code === 'Space') {
        e.preventDefault()
        setIsFlipped((v) => !v)
      }

      if (e.code === 'Enter' && isFlippedRef.current) {
        e.preventDefault()
        handleReviewRef.current?.(2)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const card = flashcards[currentIndex]
  const questionText = card ? (i18n.language === 'ru' ? card.question_ru || card.question : card.question) : ''
  const answerText = card ? (i18n.language === 'ru' ? card.answer_ru || card.answer : card.answer) : ''
  const examples = useMemo(() => {
    if (!card) return [] as string[]
    return Array.isArray(card.examples) ? card.examples.filter((x) => typeof x === 'string' && x.trim().length > 0) : []
  }, [card])

  const progressPercent = useMemo(() => {
    if (!flashcards.length) return 0
    return ((currentIndex + 1) / flashcards.length) * 100
  }, [currentIndex, flashcards.length])

  useEffect(() => {
    setHeaderLeft(
      <div>
        <div className="mt-2">
          <h1 className="page-title">{t('flashcards.title')}</h1>
          <p className="app-shell-subtitle max-w-2xl">
            Интерактивные карточки для изучения Linux команд. Повторяйте и запоминайте основные команды терминала.
          </p>
        </div>
      </div>
    )

    return () => {
      setHeaderLeft(null)
    }
  }, [setHeaderLeft, t])

  async function handleReview(quality: number) {
    if (!card || submitting) return

    setSubmitting(true)
    setError('')

    try {
      await api.post(`/flashcards/${card.id}/review`, {
        quality,
      })

      const prevLevel = levelRef.current
      const nextUser = await refreshMe()
      const nextLevel = nextUser?.current_level
      if (prevLevel && nextLevel && prevLevel !== nextLevel) {
        toast().success(t('profile.levelUp', `Поздравляем! Вы достигли уровня ${nextLevel}!`))
      }

      if (currentIndex < flashcards.length - 1) {
        setCurrentIndex((i) => i + 1)
        setIsFlipped(false)
        setSessionCount((c) => c + 1)
      } else {
        setSessionCount((c) => c + 1)
        setShowCompletion(true)
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || t('flashcards.submitFailed')
      setError(msg)
      toast().error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleFinish = () => {
    navigate('/learning')
  }

  const handleContinue = async () => {
    setLoading(true)
    try {
      const response = (await api.get('/flashcards/due', {
        params: {
          skip_reviewed: true,
          level: selectedLevel,
          difficulty: selectedDifficulty,
          limit: 20,
        },
      })) as any
      const data = (response?.data || {}) as FlashcardsResponse
      const newCards = (Array.isArray(data.cards) ? data.cards : Array.isArray(data.items) ? data.items : []) as Flashcard[]
      const nextDeckName = String(data.deck_name || data.deck_title || '').trim()
      if (newCards.length > 0) {
        setFlashcards(newCards)
        setCurrentIndex(0)
        setIsFlipped(false)
        setShowCompletion(false)
        setSessionCount(0)
        if (nextDeckName) setDeckName(nextDeckName)
      } else {
        toast().info(t('flashcards.noMoreCards', 'Нет больше карточек для изучения'))
        await fetchFlashcards()
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || t('flashcards.fetchFailed')
      toast().error(msg)
    } finally {
      setLoading(false)
    }
  }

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

  if (error && flashcards.length === 0) {
    return (
      <div className="app-page-shell">
        <h1 className="page-title mb-6">{t('flashcards.title')}</h1>
        <div className="forge-alert forge-alert--error mb-4">{error}</div>
        <button type="button" onClick={fetchFlashcards} className="forge-btn-primary cursor-pointer">
          {t('common.retry')}
        </button>
      </div>
    )
  }

  if (flashcards.length === 0 && !showCompletion) {
    return (
      <div className="p-6 sm:p-8 max-w-7xl">
      </div>
    )
  }

  if (showCompletion) {
    return (
      <>
        <Confetti active={showCompletion} />
        <div className="app-page-shell">
          <h1 className="page-title mb-6">{t('flashcards.title')}</h1>
          <div className="forge-panel p-8 text-center">
            <IconCelebrate className="w-12 h-12 mx-auto mb-4 text-[var(--icon-accent)]" />
            <div className="text-xl font-bold text-[var(--text-primary)] mb-2">
              {t('flashcards.greatJob', 'Отличная работа!')}
            </div>
            <div className="text-[var(--text-secondary)] mb-6">
              {t('flashcards.completedCount', { count: sessionCount, defaultValue: `Ты прошел {{count}} карточек` })}
            </div>
            <div className="text-[var(--text-secondary)] mb-8">
              {t('flashcards.wantContinue', 'Хочешь продолжить?')}
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button type="button" onClick={handleFinish} className="forge-btn-secondary cursor-pointer">
                {t('flashcards.finish', 'Завершить')}
              </button>
              <button type="button" onClick={handleContinue} className="forge-btn-primary cursor-pointer">
                {t('flashcards.continue', 'Продолжить')}
              </button>
            </div>
          </div>
        </div>
      </>
    )
  }

  return (
    <div className="max-w-7xl">
      {error && <div className="forge-alert forge-alert--error mb-4">{error}</div>}

      <div className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">{deckName || t('flashcards.deckName', 'Linux Основы')}</h1>
            <div className="mt-3">
              <ForgeTabs
                ariaLabel="Уровень карточек"
                value={selectedLevel}
                onChange={(level) => {
                  levelManuallySelectedRef.current = true
                  setSelectedLevel(level)
                }}
                tabs={[
                  { id: 'junior' as const, label: 'Junior' },
                  { id: 'middle' as const, label: 'Middle' },
                  { id: 'senior' as const, label: 'Senior' },
                ]}
              />
            </div>
          </div>
          <div className="text-[var(--text-secondary)] font-semibold">
            <span className="text-[var(--icon-accent)]">{currentIndex + 1}</span> / {flashcards.length}
          </div>
        </div>

        <div
          className="mt-4 h-2 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--track-bg)', border: '1px solid var(--track-border)' }}
        >
          <div className="h-full bg-gradient-to-r from-[#fafafa] to-[#a1a1aa]" style={{ width: `${progressPercent}%` }} />
        </div>
        <div className="mt-2 text-right text-[11px] text-[var(--text-secondary)]">
          {t('flashcards.remaining', 'ОСТАЛОСЬ')}: {Math.max(0, flashcards.length - (currentIndex + 1))}
        </div>
      </div>

      <div className="flex flex-col items-center">
        <div className="w-full max-w-3xl [perspective:1000px]" onClick={() => setIsFlipped((v) => !v)}>
          <div
            className={`relative w-full min-h-[340px] sm:min-h-[420px] cursor-pointer transition-transform duration-500 [transform-style:preserve-3d] ${
              isFlipped ? '[transform:rotateY(180deg)]' : ''
            }`}
          >
            <div className="absolute inset-0 rounded-3xl landing-panel p-8 sm:p-12 flex flex-col justify-center items-center [backface-visibility:hidden]">
              <div className="absolute inset-0 rounded-3xl pointer-events-none" style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.03) inset' }} />
              <div
                className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold tracking-wider mb-6"
                style={{ backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)' }}
              >
                {t('flashcards.question', 'ВОПРОС')}
              </div>
              <div className="forge-heading-md text-center leading-snug">
                {questionText}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setIsFlipped(true)
                }}
                className="mt-10 min-h-11 px-6 py-3 rounded-xl font-semibold landing-btn"
              >
                {t('flashcards.showAnswer', 'Показать ответ')}
              </button>
            </div>

            <div className="absolute inset-0 rounded-3xl landing-panel p-8 sm:p-12 flex flex-col justify-center items-center [transform:rotateY(180deg)] [backface-visibility:hidden]">
              <div className="absolute inset-0 rounded-3xl pointer-events-none" style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.03) inset' }} />
              <div
                className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold tracking-wider mb-6"
                style={{ backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)' }}
              >
                {t('flashcards.answer', 'ОТВЕТ')}
              </div>
              <div className="forge-heading-md text-center leading-snug">
                {answerText}
              </div>
              {examples.length > 0 && (
                <div className="mt-6 w-full max-w-2xl">
                  <div className="text-[11px] font-semibold tracking-[0.2em] text-[var(--text-secondary)] text-center mb-3">
                    {t('flashcards.examples', 'ПРИМЕРЫ')}
                  </div>
                  <div className="space-y-2">
                    {examples.map((ex, idx) => (
                      <div
                        key={`${card?.id || 'card'}-example-${idx}`}
                        className="w-full rounded-xl px-3 py-2 text-sm font-mono"
                        style={{ backgroundColor: 'var(--track-bg)', border: '1px solid var(--track-border)', color: 'var(--text-primary)' }}
                      >
                        {ex}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {isFlipped && (
          <div className="w-full max-w-3xl mt-10">
            <div className="text-center text-[11px] font-semibold tracking-[0.2em] text-[var(--text-secondary)] mb-4">
              {t('flashcards.difficultySm2', 'Оцените, насколько легко было вспомнить')}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => handleReview(0)}
                disabled={submitting}
                className="min-h-12 px-6 py-3 rounded-2xl font-semibold landing-btn disabled:opacity-50"
              >
                {t('flashcards.again')}
              </button>
              <button
                onClick={() => handleReview(2)}
                disabled={submitting}
                className="min-h-12 px-6 py-3 rounded-2xl font-semibold landing-btn disabled:opacity-50"
              >
                {t('flashcards.hard')}
              </button>
              <button
                onClick={() => handleReview(4)}
                disabled={submitting}
                className="min-h-12 px-6 py-3 rounded-2xl font-semibold landing-btn disabled:opacity-50"
              >
                {t('flashcards.good')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
