import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOutletContext } from 'react-router-dom'
import { toast } from '../store/toastStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'

type Review = {
  id: number
  name: string
  role: string
  avatar: string
  rating: number
  text: string
  date: string
  verified: boolean
}

const mockReviews: Review[] = [
  {
    id: 1,
    name: 'Иван Петров',
    role: 'SENIOR DEVOPS',
    avatar: 'https://i.pravatar.cc/150?u=1',
    rating: 5,
    text: 'PenguinForge помог мне освоить Linux с нуля. Отличная платформа с практическим уклоном! Геймификация действительно помогает не бросить обучение на полпути.',
    date: '2 дня назад',
    verified: true
  },
  {
    id: 2,
    name: 'Елена Смирнова',
    role: 'LINUX ADMINISTRATOR',
    avatar: 'https://i.pravatar.cc/150?u=2',
    rating: 5,
    text: 'Геймификация делает процесс обучения нескучным. Рекомендую всем, кто хочет стать админом. Практические задания на виртуальных машинах — это просто топ.',
    date: 'Неделю назад',
    verified: true
  },
  {
    id: 3,
    name: 'Алексей Иванов',
    role: 'BACKEND DEVELOPER',
    avatar: 'https://i.pravatar.cc/150?u=3',
    rating: 5,
    text: 'Благодаря PenguinForge я быстро разобрался в тонкостях настройки серверов. Спасибо создателям! Немного не хватило продвинутых тем по Docker, но база отличная.',
    date: '2 недели назад',
    verified: true
  },
  {
    id: 4,
    name: 'Мария Кузнецова',
    role: 'SECURITY ENGINEER',
    avatar: 'https://i.pravatar.cc/150?u=4',
    rating: 5,
    text: 'Отличные курсы по безопасности в Linux. Много полезной информации и практических задач. Уровень сложности нарастает очень плавно.',
    date: 'Месяц назад',
    verified: true
  },
  {
    id: 5,
    name: 'Дмитрий Соколов',
    role: 'SYSTEM ADMINISTRATOR',
    avatar: 'https://i.pravatar.cc/150?u=5',
    rating: 4,
    text: 'Хорошая платформа для изучения Linux. Терминал работает стабильно, задания интересные. Хотелось бы больше материала по автоматизации.',
    date: '3 дня назад',
    verified: true
  },
  {
    id: 6,
    name: 'Анна Волкова',
    role: 'DEVOPS ENGINEER',
    avatar: 'https://i.pravatar.cc/150?u=6',
    rating: 5,
    text: 'Идеально для подготовки к сертификации Linux+. Много практики, отличная теория. Уже рекомендовала коллегам!',
    date: '5 дней назад',
    verified: true
  },
  {
    id: 7,
    name: 'Сергей Новиков',
    role: 'JUNIOR DEVELOPER',
    avatar: 'https://i.pravatar.cc/150?u=7',
    rating: 4,
    text: 'Начал с нуля, сейчас уверенно чувствую себя в терминале. Интерфейс интуитивный, а геймификация мотивирует.',
    date: '2 недели назад',
    verified: true
  },
  {
    id: 8,
    name: 'Ольга Попова',
    role: 'TECHNICAL WRITER',
    avatar: 'https://i.pravatar.cc/150?u=8',
    rating: 5,
    text: 'Отличная платформа! Документация к заданиям очень качественная. Теперь могу писать технические тексты о Linux без проблем.',
    date: '3 недели назад',
    verified: true
  }
]

const ratingDistribution = [
  { stars: 5, percent: 80, count: 1003 },
  { stars: 4, percent: 16, count: 201 },
  { stars: 3, percent: 2, count: 25 },
  { stars: 2, percent: 1, count: 12 },
  { stars: 1, percent: 1, count: 13 }
]

function StarRating({ rating }: { rating: number }): React.ReactElement {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, idx) => (
        <svg
          key={idx}
          className={`w-4 h-4 ${idx < rating ? 'text-[var(--icon-accent)]' : 'text-[var(--text-secondary)]'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  )
}

export default function Reviews(): React.ReactElement {
  const { t } = useTranslation()
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const [currentPage, setCurrentPage] = useState(1)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewRole, setReviewRole] = useState('')
  const [reviewText, setReviewText] = useState('')
  const [reviewError, setReviewError] = useState('')
  const reviewRef = useRef<HTMLDivElement>(null)
  const reviewsPerPage = 4
  const totalReviews = 1254
  const averageRating = 4.9

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Отзывы пользователей</h1>
        <p className="app-shell-subtitle">
          Мнение комьюнити о том, как PenguinForge меняет путь изучения Linux.
        </p>
      </div>
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  useEffect(() => {
    if (!reviewOpen) return
    const onPointerDown = (e: PointerEvent) => {
      const el = reviewRef.current
      if (!el) return
      if (e.target instanceof Node && el.contains(e.target)) return
      setReviewOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setReviewOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [reviewOpen])

  const submitReview = () => {
    const txt = reviewText.trim()
    if (reviewRating < 1 || reviewRating > 5) {
      setReviewError('Поставьте оценку от 1 до 5')
      return
    }
    if (txt.length < 10) {
      setReviewError('Отзыв слишком короткий')
      return
    }
    toast().success('Отзыв отправлен (заглушка)')
    setReviewOpen(false)
    setReviewRole('')
    setReviewText('')
    setReviewRating(5)
    setReviewError('')
  }

  const totalPages = Math.ceil(mockReviews.length / reviewsPerPage)
  const startIndex = (currentPage - 1) * reviewsPerPage
  const visibleReviews = mockReviews.slice(startIndex, startIndex + reviewsPerPage)

  return (
    <div className="max-w-5xl mx-auto">
      {/* Add Review Button */}
      <div className="flex justify-end mb-6">
        <button
          type="button"
          onClick={() => {
            setReviewOpen(true)
            setReviewError('')
          }}
          className="group relative overflow-hidden flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-bold text-white ring-1 ring-white/15 transition-all active:scale-[0.98]"
          style={{ background: 'var(--btn-gradient)' }}
        >
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 to-white/10 opacity-0 transition-opacity group-hover:opacity-100" />
          <svg className="w-4 h-4 relative" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          <span className="relative">Оставить отзыв</span>
        </button>
      </div>

      {reviewOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70" />
          <div ref={reviewRef} className="relative w-full max-w-xl rounded-3xl landing-panel overflow-hidden">
            <div className="p-8">
              <div className="text-center">
                <h3 className="forge-section-heading">Поделитесь своим опытом</h3>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">Ваш отзыв помогает сообществу PenguinForge становиться лучше.</p>
              </div>

              {reviewError && (
                <div className="mt-6 rounded-2xl border border-[#27272a] bg-[#a1a1aa]/10 px-4 py-3 text-sm text-[#d4d4d8]">
                  {reviewError}
                </div>
              )}

              <div className="mt-8 space-y-6">
                <div>
                  <div className="forge-filter-label mb-3">Оценка</div>
                  <div className="rounded-2xl landing-panel px-4 py-4 flex items-center justify-center gap-2">
                    {Array.from({ length: 5 }).map((_, idx) => {
                      const value = idx + 1
                      const active = value <= reviewRating
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => {
                            setReviewRating(value)
                            if (reviewError) setReviewError('')
                          }}
                          className="transition-colors"
                          style={{ color: active ? 'var(--icon-accent)' : 'var(--text-secondary)' }}
                          aria-label={`Оценка ${value}`}
                        >
                          <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <div className="forge-filter-label mb-3">Профессия (необязательно)</div>
                  <div className="relative">
                    <select
                      value={reviewRole}
                      onChange={(e) => {
                        setReviewRole(e.target.value)
                        if (reviewError) setReviewError('')
                      }}
                      className="w-full appearance-none px-4 py-4 text-[var(--text-primary)] landing-input"
                    >
                      <option value="" className="bg-[#0f1419]">Выберите роль</option>
                      <option value="JUNIOR DEVELOPER" className="bg-[#0f1419]">Junior Developer</option>
                      <option value="BACKEND DEVELOPER" className="bg-[#0f1419]">Backend Developer</option>
                      <option value="DEVOPS" className="bg-[#0f1419]">DevOps</option>
                      <option value="SECURITY" className="bg-[#0f1419]">Security Engineer</option>
                      <option value="LINUX ADMIN" className="bg-[#0f1419]">Linux Administrator</option>
                    </select>
                    <svg className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--text-secondary)] pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>

                <div>
                  <div className="forge-filter-label mb-3">Ваш отзыв</div>
                  <textarea
                    value={reviewText}
                    onChange={(e) => {
                      setReviewText(e.target.value)
                      if (reviewError) setReviewError('')
                    }}
                    className="w-full min-h-36 px-4 py-4 text-[var(--text-primary)] resize-none landing-input"
                    placeholder="Что вам понравилось? Что можно улучшить?"
                  />
                </div>

                <button
                  type="button"
                  onClick={submitReview}
                  className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-2xl font-semibold landing-btn"
                >
                  Отправить отзыв
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setReviewOpen(false)
                      setReviewError('')
                    }}
                    className="text-sm font-semibold landing-btn-ghost"
                  >
                    Отмена
                  </button>
                </div>

                <div className="flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 2a10 10 0 100 20 10 10 0 000-20z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6l4 2" />
                  </svg>
                  <p>Ваш отзыв будет публичным и привязан к вашему профилю PenguinForge.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rating Summary */}
      <div className="rounded-2xl landing-panel p-6 mb-8 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 opacity-70" style={{ background: 'var(--btn-gradient)' }} />
        <div className="grid grid-cols-1 md:grid-cols-[200px,1fr] gap-8 items-center">
          {/* Left - Overall Rating */}
          <div className="text-center md:text-left">
            <div className="flex items-baseline justify-center md:justify-start gap-1">
              <span className="forge-num forge-num--xl text-[var(--text-primary)]">{averageRating}</span>
              <span className="text-xl text-[var(--text-secondary)]">/ 5</span>
            </div>
            <div className="flex items-center justify-center md:justify-start gap-1 mt-2">
              {Array.from({ length: 5 }).map((_, idx) => (
                <svg
                  key={idx}
                  className="w-5 h-5"
                  style={{ color: 'var(--icon-accent)' }}
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              ))}
            </div>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">{totalReviews.toLocaleString()} отзывов</p>
          </div>

          {/* Right - Distribution Bars */}
          <div className="space-y-2">
            {ratingDistribution.map((item) => (
              <div key={item.stars} className="flex items-center gap-3">
                <span className="text-sm text-[var(--text-secondary)] w-4">{item.stars}</span>
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--track-bg)' }}>
                  <div 
                    className="h-full rounded-full"
                    style={{ width: `${item.percent}%`, backgroundImage: 'linear-gradient(90deg, var(--chart-accent-1), var(--chart-accent-2))' }}
                  />
                </div>
                <span className="text-sm text-[var(--text-secondary)] w-10 text-right">{item.percent}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reviews Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {visibleReviews.map((review) => (
          <div 
            key={review.id}
            className="rounded-2xl landing-panel p-5 hover:ring-1 hover:ring-white/10 transition-all"
          >
            <div className="flex items-start gap-4 mb-4">
              <img 
                src={review.avatar} 
                alt={review.name}
                className="w-12 h-12 rounded-xl object-cover"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-[var(--text-primary)] truncate">{review.name}</h3>
                    <p className="text-xs font-medium" style={{ color: 'var(--icon-accent)' }}>{review.role}</p>
                  </div>
                  <StarRating rating={review.rating} />
                </div>
              </div>
            </div>
            
            <p className="text-[var(--text-secondary)] text-sm leading-relaxed mb-4">
              {review.text}
            </p>
            
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-[#a1a1aa]" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Проверенный отзыв
              </span>
              <span>{review.date}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="h-10 w-10 rounded-xl flex items-center justify-center disabled:opacity-30 transition-colors landing-btn"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          {Array.from({ length: Math.min(4, totalPages) }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              onClick={() => setCurrentPage(page)}
              className={`h-10 min-w-10 px-3 rounded-xl text-sm font-semibold transition-colors ${
                currentPage === page
                  ? 'landing-btn'
                  : 'landing-btn'
              }`}
            >
              {page}
            </button>
          ))}

          {totalPages > 4 && (
            <>
              <span className="text-[var(--text-secondary)]">...</span>
              <button
                onClick={() => setCurrentPage(totalPages)}
                className="h-10 min-w-10 px-3 rounded-xl text-sm font-semibold transition-colors landing-btn"
              >
                {totalPages}
              </button>
            </>
          )}

          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="h-10 w-10 rounded-xl flex items-center justify-center disabled:opacity-30 transition-colors landing-btn"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      )}
    </div>
  )
}
