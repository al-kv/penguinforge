import type React from 'react'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'

import { useTranslation } from 'react-i18next'

import api, { dailyApi, pathsApi } from '../services/api'

import Spinner from '../components/Common/Spinner'
import { IconBook, IconLightbulb, IconChevronRight } from '../components/Common/ForgeIcons'

import { useAuthStore } from '../store/authStore'

import { toast } from '../store/toastStore'

import type { LayoutOutletContext } from '../components/Layout/Layout'
import { getDifficultyChip } from '../utils/forgeBadges'


type Exercise = {

  id: string

  task?: string

  title?: string

  title_ru?: string

  description?: string

  description_ru?: string

  difficulty?: 'beginner' | 'intermediate' | 'advanced' | 'easy' | 'medium' | 'hard'

  xp?: number

  estimated_time?: number

  status?: 'not_started' | 'in_progress' | 'completed'

  category?: string

  hint?: string

  progress?: number

  participants?: number

  correct_answers?: string[]

  // Поля для multiple_choice API

  type?: 'multiple_choice' | 'text'

  options?: { text: string; correct: boolean }[]

  doc_link?: string

  // Связь с командой для MAN

  command_id?: string

  // Правильный ответ для получения команды

  expected?: string

}



type RouteParams = {

  id?: string

}



type ExerciseCategoryMeta = {

  key: string

  count: number

}



// Сопоставление ключей категорий с названиями и иконками

const CATEGORY_MAP: Record<string, { label: string; icon: string }> = {

  'Compression and Archiving': { label: 'Сжатие и архивация', icon: 'archive' },

  'File Transfer and Synchronization Commands': { label: 'Передача и синхронизация', icon: 'networking' },

  'File Viewing and Editing': { label: 'Просмотр и редактирование', icon: 'text' },

  'File and Directory Commands': { label: 'Файлы и директории', icon: 'file' },

  'Networking Commands': { label: 'Сетевые команды', icon: 'networking' },

  'Package Management': { label: 'Управление пакетами', icon: 'system' },

  'Process and System Monitoring Commands': { label: 'Мониторинг процессов и системы', icon: 'process' },

  'Security Commands': { label: 'Команды безопасности', icon: 'system' },

  'Shell Utilities and Shortcuts Commands': { label: 'Утилиты оболочки и сокращения', icon: 'system' },

  'System Information and Monitoring': { label: 'Информация о системе', icon: 'system' },

  'Text Processing Commands': { label: 'Обработка текста', icon: 'text' },

  'Job Control and Scheduling': { label: 'Управление задачами и планирование', icon: 'process' },

  'User and Permission Management Commands': { label: 'Пользователи и права доступа', icon: 'system' },

}



const difficulties = [

  { key: 'beginner', label: 'Junior' },

  { key: 'intermediate', label: 'Middle' },

  { key: 'advanced', label: 'Senior' },

] as const



function defaultDifficultyFromLevel(level?: string): 'beginner' | 'intermediate' | 'advanced' {

  if (level === 'middle') return 'intermediate'

  if (level === 'senior') return 'advanced'

  return 'beginner'

}



function getCategoryBadge(category?: string) {

  const info = CATEGORY_MAP[category || '']

  if (info) return info.label.toUpperCase()

  return (category || 'СИСТЕМА').toUpperCase()

}



function manCommandFromExercise(ex: Exercise | null | undefined): string | null {

  if (!ex) return null

  

  // 1. Пробуем поле expected, если оно есть

  const expected = String(ex?.expected || '').trim()

  if (expected) {

    const cmd = expected.split(/\s+/)[0].replace(/^[^a-zA-Z0-9_-]+/, '').replace(/[^a-zA-Z0-9_\-.+]$/, '')

    if (cmd && cmd.length > 1 && /^[a-zA-Z]/.test(cmd)) return cmd

  }

  

  // 2. Пробуем массив correct_answers

  if (ex.correct_answers && ex.correct_answers.length > 0) {

    const cmd = String(ex.correct_answers[0]).trim().split(/\s+/)[0].replace(/^[^a-zA-Z0-9_-]+/, '').replace(/[^a-zA-Z0-9_\-.+]$/, '')

    if (cmd && cmd.length > 1 && /^[a-zA-Z]/.test(cmd)) return cmd

  }

  

  // 3. Для multiple choice: ищем правильный вариант

  if (ex.type === 'multiple_choice' && ex.options && ex.options.length > 0) {

    const correctOption = ex.options.find(opt => opt.correct)?.text

    if (correctOption) {

      const cmd = correctOption.trim().split(/\s+/)[0].replace(/^[^a-zA-Z0-9_-]+/, '').replace(/[^a-zA-Z0-9_\-.+]$/, '')

      if (cmd && cmd.length > 1 && /^[a-zA-Z]/.test(cmd)) return cmd

    }

    

    // Запасной вариант: пробуем все варианты, ищем похожий на команду

    for (const opt of ex.options) {

      const text = String(opt.text || '').trim()

      const first = text.split(/\s+/)[0]

      // Проверяем, похоже ли на команду (начинается с буквы, содержит допустимые символы)

      if (/^[a-zA-Z][a-zA-Z0-9_\-.]*$/.test(first) && first.length > 1) {

        return first

      }

    }

  }

  

  // 4. Пробуем поле task (для текстовых упражнений)

  const task = String(ex.task || '').trim()

  if (task) {

    const first = task.split(/\s+/)[0] || ''

    const cmd = first.replace(/^[^a-zA-Z0-9_-]+/, '').replace(/[^a-zA-Z0-9_\-.+]$/, '')

    if (cmd && cmd.length > 1 && /^[a-zA-Z]/.test(cmd)) return cmd

  }

  

  return null

}



export default function Exercises(): React.ReactElement {

  const { t, i18n } = useTranslation()

  const params = useParams<RouteParams>()

  const navigate = useNavigate()

  const [searchParams, setSearchParams] = useSearchParams()

  const [dailyChallengeId, setDailyChallengeId] = useState<string | null>(() => searchParams.get('daily'))
  const pathSlugParam = searchParams.get('path')?.trim() || undefined

  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()

  const refreshMe = useAuthStore((s) => s.refreshMe)

  const currentLevel = useAuthStore((s) => s.user?.current_level)


  const backendSupportsExercisesPaginationRef = useRef<boolean | null>(null)


  const defaultDifficulty = useMemo(() => defaultDifficultyFromLevel(currentLevel), [currentLevel])



  const [exercises, setExercises] = useState<Exercise[]>([])

  const [allExercises, setAllExercises] = useState<Exercise[]>([])

  const [categoriesMeta, setCategoriesMeta] = useState<ExerciseCategoryMeta[]>([])

  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null)

  const [solution, setSolution] = useState('')

  const [selectedOption, setSelectedOption] = useState<string>('')

  const [loading, setLoading] = useState(true)

  const [submitting, setSubmitting] = useState(false)

  const [error, setError] = useState('')

  const [success, setSuccess] = useState('')

  const [submitStatus, setSubmitStatus] = useState<'idle' | 'correct' | 'wrong'>('idle')

  const [lastExplanation, setLastExplanation] = useState<string>('')

  const [wrongAttempts, setWrongAttempts] = useState<Record<string, number>>({})

  const [showHint, setShowHint] = useState<Record<string, boolean>>({})

  const [hintLevels, setHintLevels] = useState<Record<string, number>>({})

  const [fetchedHints, setFetchedHints] = useState<Record<string, string>>({})



  // Фильтры

  const [selectedCategory, setSelectedCategory] = useState('all')

  const [selectedDifficulty, setSelectedDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>(() =>

    defaultDifficultyFromLevel(currentLevel)

  )

  const [page, setPage] = useState(1)

  const pageSize = 9

  const serverPageSize = 20



  const normalizeExercises = useCallback(

    (items: any[], fallbackDifficulty: Exercise['difficulty']): Exercise[] => {

      return (Array.isArray(items) ? items : []).map((x) => ({

        id: String(x?.id ?? ''),

        command_id: x?.command_id != null ? String(x.command_id) : undefined,

        task: x?.task != null ? String(x.task) : undefined,

        title: x?.title != null ? String(x.title) : undefined,

        title_ru: x?.title_ru != null ? String(x.title_ru) : undefined,

        description: x?.description != null ? String(x.description) : undefined,

        description_ru: x?.description_ru != null ? String(x.description_ru) : undefined,

        hint: x?.hint != null ? String(x.hint) : undefined,

        category: x?.category != null ? String(x.category) : undefined,

        difficulty: (x?.difficulty as Exercise['difficulty']) || fallbackDifficulty,

        xp: x?.xp != null ? Number(x.xp) : undefined,

        type: x?.type as Exercise['type'],

        options: x?.options,

        doc_link: x?.doc_link != null ? String(x.doc_link) : undefined,

        expected: x?.expected != null ? String(x.expected) : undefined,

        correct_answers: Array.isArray(x?.correct_answers) ? x.correct_answers : undefined,

      }))

    },

    []

  )



  useEffect(() => {

    setSelectedDifficulty(defaultDifficulty)

  }, [defaultDifficulty])



  const fetchCategoriesMeta = useCallback(async () => {

    try {

      const res = (await api.get('/exercises/categories', {

        params: {

          difficulty: selectedDifficulty,

        },

      })) as any

      const raw = Array.isArray(res?.data) ? (res.data as any[]) : []

      const normalized = raw

        .map((x) => ({

          key: String(x?.key || '').trim(),

          count: Number(x?.count ?? 0),

        }))

        .filter((x) => x.key)

      setCategoriesMeta(normalized)

    } catch {

      setCategoriesMeta([])

    }

  }, [selectedDifficulty])



  useEffect(() => {

    const isDetail = Boolean(params.id)

    setHeaderLeft(

      <div>

        <div className="flex items-center gap-2 mb-1">

          {isDetail && <></>}

        </div>

        <h1 className="page-title">

          {isDetail ? selectedExercise?.title_ru || selectedExercise?.title || 'Упражнение' : t('exercises.title')}

        </h1>

        {!isDetail && (

          <p className="app-shell-subtitle max-w-2xl">

            Интерактивная среда обучения Linux. Оттачивайте навыки на реальных сценариях в защищенном терминале.

          </p>

        )}

      </div>

    )



    return () => {

      setHeaderLeft(null)

    }

  }, [setHeaderLeft, t, params.id, selectedExercise])



  const fetchExercisesAllPages = useCallback(

    async ({ difficulty, category }: { difficulty: string; category?: string }) => {

      const acc: Exercise[] = []

      const seenIds = new Set<string>()

      let currentPage = 1

      const maxPages = 200



      let totalFromBackend: number | null = null

      let limitFromBackend: number | null = null



      let triedLegacyNoPagination = false


      if (backendSupportsExercisesPaginationRef.current === false) {
        triedLegacyNoPagination = true
      }


      // Загружаем страницы последовательно, пока бэкенд не вернёт < limit

      // (или пока он не начнёт поддерживать total).

      for (;;) {

        if (currentPage > maxPages) {

          break

        }



        const paramsQuery = {

          difficulty,

          page: currentPage,

          limit: serverPageSize,

          ...(category ? { category } : {}),

        }



        let response: any

        try {

          response = (await api.get('/exercises', { params: paramsQuery })) as any

        } catch (err: any) {

          const status = err?.response?.status

          if (!triedLegacyNoPagination && currentPage === 1 && status >= 500) {

            triedLegacyNoPagination = true

            backendSupportsExercisesPaginationRef.current = false
            const legacyParams = {

              difficulty,

              ...(category ? { category } : {}),

            }

            response = (await api.get('/exercises', { params: legacyParams })) as any

          } else {

            throw err

          }

        }



        const data = response?.data

        const totalCandidate = data?.total

        const limitCandidate = data?.limit

        if (typeof totalCandidate === 'number' && Number.isFinite(totalCandidate)) totalFromBackend = totalCandidate

        if (typeof limitCandidate === 'number' && Number.isFinite(limitCandidate)) limitFromBackend = limitCandidate



        const items = Array.isArray(data)

          ? data

          : Array.isArray(data?.items)

            ? data.items

            : Array.isArray(data?.exercises)

              ? data.exercises

              : []



        const normalized = normalizeExercises(items, difficulty as any)

        let added = 0

        for (const ex of normalized) {

          if (!ex?.id) continue

          if (seenIds.has(ex.id)) continue

          seenIds.add(ex.id)

          acc.push(ex)

          added += 1

        }



        if (items.length === 0) {

          break

        }



        if (triedLegacyNoPagination) {

          break

        }



        // Если бэкенд игнорирует page/offset и возвращает тот же срез,

        // остановимся, когда новые уникальные id перестанут добавляться.

        if (added === 0) {

          break

        }



        const effectiveLimit = limitFromBackend ?? serverPageSize

        if (typeof totalFromBackend === 'number' && Number.isFinite(totalFromBackend)) {

          if (currentPage * effectiveLimit >= totalFromBackend) {

            break

          }

        }



        if (items.length < effectiveLimit) {

          break

        }

        currentPage += 1

      }



      return acc

    },

    [normalizeExercises]

  )



  const fetchExercises = useCallback(async () => {

    setLoading(true)

    setError('')

    setSuccess('')

    try {

      const difficulty = selectedDifficulty

      const items = await fetchExercisesAllPages({ difficulty })

      setAllExercises(items)

      setExercises(items)



      if (items.length && params.id) {

        const fromRoute = items.find((x) => x.id === params.id)

        if (fromRoute) setSelectedExercise(fromRoute)

      }

    } catch (err: any) {

      const msg = err?.response?.data?.error || t('exercises.fetchFailed')

      setError(msg)

      toast().error(msg)

    } finally {

      setLoading(false)

    }

  }, [fetchExercisesAllPages, params.id, selectedDifficulty, t])



  useEffect(() => {

    fetchExercises()

  }, [fetchExercises])



  useEffect(() => {

    fetchCategoriesMeta()

  }, [fetchCategoriesMeta])



  useEffect(() => {

    if (selectedCategory === 'all') {

      setExercises(allExercises)

      return

    }



    const items = allExercises.filter((x) => x.category === selectedCategory && x.difficulty === selectedDifficulty)

    setExercises(items)

  }, [allExercises, selectedCategory, selectedDifficulty])



  useEffect(() => {

    if (!exercises.length || !params.id) return

    const found = exercises.find((x) => x.id === params.id) || null

    if (found && found.id !== selectedExercise?.id) {

      setSelectedExercise(found)

      setSuccess('')

      setError('')

      setSolution('')

      setSubmitStatus('idle')

      setLastExplanation('')

    }

  }, [exercises, params.id, selectedExercise?.id])



  // Мета-категории с бэкенда могут быть не синхронизированы с тем, что реально загружено/отфильтровано на клиенте.

  // Чтобы избежать путаницы "count > displayed", предпочитаем количества из загруженных упражнений, если доступны.

  const categories = useMemo(() => {

    const exercisesForDifficulty = allExercises.filter((x) => x.difficulty === selectedDifficulty)

    const countsFromLoaded = exercisesForDifficulty.reduce<Record<string, number>>((acc, ex) => {

      const key = String(ex.category || '').trim()

      if (!key) return acc

      acc[key] = (acc[key] || 0) + 1

      return acc

    }, {})



    const hasLoadedCounts = exercisesForDifficulty.length > 0

    const allCount = hasLoadedCounts

      ? exercisesForDifficulty.length

      : categoriesMeta.reduce((acc, x) => acc + (Number.isFinite(x.count) ? x.count : 0), 0)



    return [

      { key: 'all', label: 'Все задания', icon: 'all', count: allCount },

      ...categoriesMeta.map((cat) => {

        const info = CATEGORY_MAP[cat.key]

        const countFromMeta = Number.isFinite(cat.count) ? cat.count : 0

        const count = hasLoadedCounts ? (countsFromLoaded[cat.key] ?? 0) : countFromMeta

        return {

          key: cat.key,

          label: info?.label || cat.key,

          icon: info?.icon || 'all',

          count,

        }

      }),

    ].filter((x) => x.key === 'all' || (typeof x.count === 'number' && x.count > 0))

  }, [allExercises, categoriesMeta, selectedDifficulty])



  useEffect(() => {

    if (selectedCategory === 'all') return

    const exists = categories.some((c) => c.key === selectedCategory)

    if (!exists) setSelectedCategory('all')

  }, [categories, selectedCategory])



  const filteredExercises = useMemo(() => {

    return exercises.filter((ex) => {

      const catMatch = selectedCategory === 'all' || ex.category === selectedCategory

      const diffMatch = ex.difficulty === selectedDifficulty

      return catMatch && diffMatch

    })

  }, [exercises, selectedCategory, selectedDifficulty])



  useEffect(() => {

    setPage(1)

  }, [selectedCategory, selectedDifficulty])



  const totalPages = Math.max(1, Math.ceil(filteredExercises.length / pageSize))

  const safePage = Math.min(page, totalPages)

  const pageItems = useMemo(() => {

    const start = (safePage - 1) * pageSize

    return filteredExercises.slice(start, start + pageSize)

  }, [filteredExercises, safePage])



  const clearFilters = () => {

    setSelectedCategory('all')

    setSelectedDifficulty(defaultDifficulty)

  }



  const handleSubmit = async () => {

    if (!selectedExercise || submitting) return

    

    // Определяем ответ в зависимости от типа упражнения

    const isMultipleChoice = selectedExercise.type === 'multiple_choice' && selectedExercise.options && selectedExercise.options.length > 0

    const answerToSubmit = isMultipleChoice ? selectedOption : solution.trim()

    

    // Проверяем, что ответ не пустой

    if (!answerToSubmit) {

      toast().error(isMultipleChoice ? 'Выберите вариант ответа' : 'Введите команду перед проверкой')

      return

    }



    setSubmitting(true)

    setError('')

    setSuccess('')



    try {

      const res = (await api.post(`/exercises/${selectedExercise.id}/submit`, {

        selected: answerToSubmit,

      })) as any

      const payload = (res?.data || {}) as any

      const msg = String(payload?.message || '')

      const isCorrect = payload?.is_correct === true



      const prevLevel = currentLevel

      const nextUser = await refreshMe()

      const nextLevel = nextUser?.current_level

      if (prevLevel && nextLevel && prevLevel !== nextLevel) {

        toast().success(t('profile.levelUp', `Поздравляем! Вы достигли уровня ${nextLevel}!`))

      }



      if (isCorrect) {

        setSuccess(msg || t('exercises.solutionSubmitted'))

        toast().success(msg || t('exercises.solutionSubmittedToast'))

        try {
          await pathsApi.updateProgress('exercise', selectedExercise.id, pathSlugParam)
        } catch (err) {
          console.warn('[Exercises] Failed to update path progress:', err)
        }

        if (pathSlugParam) {
          toast().success('Упражнение выполнено! Переход к следующему заданию пути…')
          navigate(`/paths/${encodeURIComponent(pathSlugParam)}?continue=1`)
        }

        if (dailyChallengeId) {

          try {

            const daily = await dailyApi.complete(dailyChallengeId)

            toast().success(`${daily.message} · Стрик: ${daily.current_streak}`)

            // Повторно обновляем, чтобы учесть XP за сам дейлик
            await refreshMe()

          } catch { /* бэк уже мог обновить сам */ }

          setDailyChallengeId(null)

          const next = new URLSearchParams(searchParams)

          next.delete('daily')

          setSearchParams(next, { replace: true })

        }

        setSubmitStatus('correct')

        setLastExplanation(String(payload?.explanation || ''))

        setExercises((prev) =>

          prev.map((ex) => (ex.id === selectedExercise.id ? { ...ex, status: 'completed' as const } : ex))

        )

      } else {

        // Обработка неправильного ответа с обратной связью от API

        const newCount = (wrongAttempts[selectedExercise.id] || 0) + 1

        setWrongAttempts((prev) => ({ ...prev, [selectedExercise.id]: newCount }))

        

        // Проверяем, предоставил ли бэкенд обратную связь

        const feedbackMsg = (payload?.feedback as any)?.message

        const correctAnswer = (payload?.feedback as any)?.correct

        

        let errorMsg = msg || 'Неправильный ответ. Попробуйте ещё раз!'

        if (feedbackMsg && correctAnswer) {

          errorMsg = `${feedbackMsg} Правильный ответ: ${correctAnswer}`

        }

        

        setError(errorMsg)

        toast().error(errorMsg)

        setSubmitStatus('wrong')

        setLastExplanation('')

      }

    } catch (err: any) {

      const errMsg = err?.response?.data?.error || t('exercises.submitFailed')

      setError(errMsg)

      toast().error(errMsg)

      setLastExplanation('')

    } finally {

      setSubmitting(false)

    }

  }



  const fetchHint = useCallback(async (exerciseId: string, level: number) => {

    try {

      const res = (await api.get(`/exercises/${exerciseId}/hint`, {

        params: { level }

      })) as any

      const hintText = res?.data?.hint || 'Подсказка недоступна'

      setFetchedHints((prev) => ({ ...prev, [exerciseId]: hintText }))

      setShowHint((prev) => ({ ...prev, [exerciseId]: true }))

    } catch {

      toast().error('Не удалось загрузить подсказку')

    }

  }, [])



  const handleNextExercise = () => {
    if (pathSlugParam) {
      navigate(`/paths/${encodeURIComponent(pathSlugParam)}?continue=1`)
      return
    }

    const currentIndex = filteredExercises.findIndex((ex) => ex.id === selectedExercise?.id)

    const next = filteredExercises[currentIndex + 1] || filteredExercises[0]

    if (next && next.id !== selectedExercise?.id) {

      navigate(`/exercises/${next.id}`)

    } else {

      navigate('/exercises')

    }

  }



  if (loading && exercises.length === 0) {

    return (

      <div className="max-w-7xl flex items-center justify-center min-h-[60vh]">

        <Spinner />

      </div>

    )

  }



  // Детальный просмотр

  if (params.id && selectedExercise) {

    const difficultyBadge = getDifficultyChip(selectedExercise.difficulty)

    const isCompleted = selectedExercise.status === 'completed' || success

    const manCmd = selectedExercise.type === 'multiple_choice' && !isCompleted ? null : manCommandFromExercise(selectedExercise)

    const goBack = () => {

      if (typeof window !== 'undefined' && window.history.length > 1) {

        navigate(-1)

      } else {

        navigate('/exercises')

      }

    }



    return (

      <div className="max-w-4xl mx-auto">

        {error && (

          <div className="rounded-2xl p-4 mb-4 border border-[#27272a] bg-[#a1a1aa]/10 text-[#d4d4d8]">{error}</div>

        )}



        <div className="forge-panel p-4 sm:p-5">

          <button type="button" onClick={goBack} className="inline-flex items-center gap-2 text-sm landing-btn-ghost mb-3">

            <span aria-hidden>‹</span>

            Назад к упражнениям

          </button>

          {/* Header */}

          <div className="flex items-start justify-between gap-4 mb-3">

            <div className="flex items-center gap-2">

              <span className={`forge-chip ${difficultyBadge.chip}`}>

                {difficultyBadge.text}

              </span>

              <span

                className="px-2.5 py-0.5 rounded-full text-xs font-semibold border"

                style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: 'var(--text-secondary)', borderColor: 'var(--glass-border)' }}

              >

                {getCategoryBadge(selectedExercise.category)}

              </span>

            </div>

            <div className="flex items-center gap-1.5 text-[#d4d4d8]">

              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">

                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />

              </svg>

              <span className="text-xs font-bold">{selectedExercise.xp || 150} XP</span>

            </div>

          </div>



          {/* Title */}

          <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] mb-3">

            {selectedExercise.title_ru || selectedExercise.title || selectedExercise.task}

          </h2>



          {/* Description — только если отличается от title */}

          {(() => {

            const title = selectedExercise.title_ru || selectedExercise.title || selectedExercise.task

            const desc = selectedExercise.description_ru || selectedExercise.description

            if (desc && desc !== title) {

              return (

                <p className="text-sm text-[var(--text-secondary)] mb-3 leading-relaxed">

                  {desc}

                </p>

              )

            }

            return null

          })()}



          {/* Terminal / Multiple Choice */}

          {selectedExercise.type === 'multiple_choice' && selectedExercise.options && selectedExercise.options.length > 0 ? (

            <div className="rounded-2xl border bg-black/40 p-3 mb-3" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'rgba(0,0,0,0.40)' }}>

              <div className="text-xs text-[var(--text-secondary)] font-mono mb-2">ВЫБЕРИТЕ ВАРИАНТ:</div>

              <div className="space-y-1.5">

                {selectedExercise.options.map((option, idx) => (

                  <label

                    key={idx}

                    className={`flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-colors ${

                      selectedOption === option.text ? 'bg-white/10' : 'hover:bg-white/5'

                    }`}

                  >

                    <input

                      type="radio"

                      name="exercise-option"

                      value={option.text}

                      checked={selectedOption === option.text}

                      onChange={() => {

                        setSelectedOption(option.text)

                        if (submitStatus !== 'idle') setSubmitStatus('idle')

                      }}

                      disabled={Boolean(submitting || isCompleted)}

                      className="w-4 h-4"

                      style={{ accentColor: 'var(--icon-accent)' }}

                    />

                    <span className="text-sm text-[var(--text-primary)] font-mono">{option.text}</span>

                  </label>

                ))}

              </div>

              {submitStatus === 'correct' && (

                <div className="mt-2 text-xs font-semibold text-[#d4d4d8]">Верно</div>

              )}

              {submitStatus === 'wrong' && (

                <div className="mt-2 text-xs font-semibold text-[#d4d4d8]">Неверно</div>

              )}

            </div>

          ) : (

            <div

              className="rounded-2xl border bg-black/40 p-3 mb-3"

              style={{

                borderColor:

                  submitStatus === 'correct'

                    ? 'rgba(212, 212, 216, 0.35)'

                    : submitStatus === 'wrong'

                      ? 'rgba(113, 113, 122, 0.35)'

                      : 'var(--glass-border)',

                backgroundColor:

                  submitStatus === 'correct'

                    ? 'rgba(212, 212, 216, 0.08)'

                    : submitStatus === 'wrong'

                      ? 'rgba(113, 113, 122, 0.08)'

                      : 'rgba(0,0,0,0.40)',

              }}

            >

              <div className="flex items-center gap-2 mb-3 px-2">

                <div className="w-3 h-3 rounded-full bg-[#a1a1aa]/80" />

                <div className="w-3 h-3 rounded-full bg-[#a1a1aa]/80" />

                <div className="w-3 h-3 rounded-full bg-[#a1a1aa]/80" />

                <div className="ml-auto text-xs text-[var(--text-secondary)] font-mono">TERMINAL.SH</div>

              </div>

              <div className="flex items-center gap-3">

                <span className="font-mono" style={{ color: 'var(--icon-accent)' }}>

                  ➜

                </span>

                <input

                  type="text"

                  value={solution}

                  onChange={(e) => {

                    setSolution(e.target.value)

                    if (submitStatus !== 'idle') setSubmitStatus('idle')

                  }}

                  onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}

                  placeholder="Введите команду ..."

                  className="flex-1 bg-transparent text-[var(--text-primary)] font-mono text-base focus:outline-none placeholder:text-[var(--text-secondary)]"

                  disabled={Boolean(submitting || isCompleted)}

                />

              </div>

              {submitStatus === 'correct' && (

                <div className="mt-2 text-xs font-semibold text-[#d4d4d8]">Верно</div>

              )}

              {submitStatus === 'wrong' && (

                <div className="mt-2 text-xs font-semibold text-[#d4d4d8]">Неверно</div>

              )}

            </div>

          )}



          {/* Buttons */}

          <div className="flex flex-col sm:flex-row gap-2">

            <button

              onClick={handleSubmit}

              disabled={Boolean(

                submitting || 

                (selectedExercise.type === 'multiple_choice' && selectedExercise.options ? !selectedOption : !solution.trim()) || 

                isCompleted

              )}

              title={

                selectedExercise.type === 'multiple_choice' && selectedExercise.options

                  ? !selectedOption ? 'Выберите вариант' : undefined

                  : !solution.trim() ? 'Введите команду в терминал' : undefined

              }

              className="flex-1 min-h-10 px-5 py-2 rounded-xl font-semibold landing-btn disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"

            >

              {submitting ? t('exercises.submitting') : 'ПРОВЕРИТЬ'}

              <span>↵</span>

            </button>

            <button

              type="button"

              onClick={() => {

                if (!selectedExercise) return

                const currentLevel = hintLevels[selectedExercise.id] || 0

                if (currentLevel >= 3) {

                  toast().info('Все подсказки уже показаны')

                  return

                }

                fetchHint(selectedExercise.id, currentLevel)

                setHintLevels((prev) => ({ ...prev, [selectedExercise.id]: currentLevel + 1 }))

              }}

              className="min-h-10 px-5 py-2 rounded-xl font-semibold landing-btn flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition-transform"

            >

              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">

                <path d="M12 2a7 7 0 00-7 7c0 2.38 1.19 4.47 3 5.74V17a1 1 0 001 1h6a1 1 0 001-1v-2.26c1.81-1.27 3-3.36 3-5.74a7 7 0 00-7-7zM9 21a1 1 0 001 1h4a1 1 0 001-1v-1H9v1z" />

              </svg>

              Подсказка {(hintLevels[selectedExercise.id] || 0) > 0 ? `(${hintLevels[selectedExercise.id] || 0}/3)` : ''}

            </button>

          </div>



          {manCmd && (

            <div className="mt-3 flex items-center gap-2 text-sm">

              <Link

                to={`/man/${encodeURIComponent(manCmd)}`}

                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-semibold"

                style={{ backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)' }}

                title={`Открыть MAN для ${manCmd}`}

              >

                <IconBook className="w-3.5 h-3.5" />
                Полный MAN

              </Link>

            </div>

          )}



          {/* Hint - show fetched hint from API */}

          {showHint[selectedExercise.id] && (

            <div
              className="mt-3 p-3 rounded-xl text-sm flex items-start gap-2 border"
              style={{
                backgroundColor: 'var(--icon-accent-soft)',
                borderColor: 'color-mix(in srgb, var(--icon-accent) 30%, transparent)',
                color: 'var(--text-primary)',
              }}
            >
              <IconLightbulb className="w-4 h-4 shrink-0 mt-0.5 text-[var(--icon-accent)]" />
              <span>{fetchedHints[selectedExercise.id] || 'Загрузка подсказки...'}</span>

            </div>

          )}

          {/* Auto-show hint after 2 wrong attempts */}

          {!showHint[selectedExercise.id] && (wrongAttempts[selectedExercise.id] || 0) >= 2 && selectedExercise.hint && (

            <div
              className="mt-3 p-3 rounded-xl text-sm flex items-start gap-2 border"
              style={{
                backgroundColor: 'var(--icon-accent-soft)',
                borderColor: 'color-mix(in srgb, var(--icon-accent) 30%, transparent)',
                color: 'var(--text-primary)',
              }}
            >
              <IconLightbulb className="w-4 h-4 shrink-0 mt-0.5 text-[var(--icon-accent)]" />
              <span>{selectedExercise.hint}</span>

            </div>

          )}

        </div>



        {/* Success block */}

        {isCompleted && (

          <div className="mt-4 rounded-3xl border border-[#27272a] bg-[#18181b] p-4">

            <div className="flex items-center gap-3 mb-3">

              <div className="h-10 w-10 rounded-xl bg-[#27272a] flex items-center justify-center text-[#a1a1aa]">

                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">

                  <path d="M5 13l4 4L19 7" />

                </svg>

              </div>

              <div>

                <div className="text-lg font-bold text-[#d4d4d8]">Задание выполнено!</div>

                <div className="text-sm text-[var(--text-secondary)]">

                  Вы получили{' '}

                  <span className="text-[var(--text-primary)] font-semibold">{selectedExercise.xp || 150} XP</span>.

                </div>

              </div>

            </div>



            {Boolean(lastExplanation.trim()) && (

              <div className="mb-3 p-3 rounded-xl bg-[#27272a] border border-[#27272a] text-[#d4d4d8] text-sm">

                {lastExplanation}

              </div>

            )}



            <div className="flex flex-col sm:flex-row gap-2">

              <button

                onClick={handleNextExercise}

                className="w-full min-h-10 px-5 py-2 rounded-xl font-semibold landing-btn"

              >

                СЛЕДУЮЩЕЕ ЗАДАНИЕ

              </button>

            </div>

          </div>

        )}

      </div>

    )

  }



  // Список

  return (

    <div className="max-w-7xl">
      {error && <div className="rounded-2xl p-4 mb-4 border border-[#27272a] bg-[#a1a1aa]/10 text-[#d4d4d8]">{error}</div>}



      <div className="grid grid-cols-1 lg:grid-cols-[280px,1fr] gap-6">

        {/* Filters sidebar */}

        <aside className="space-y-6">

          {/* Categories */}

          <div className="forge-panel p-5">
            <div className="forge-filter-label mb-4">Категории</div>

            <div className="space-y-2">

              {categories.map((cat) => (

                <button

                  key={cat.key}

                  onClick={() => setSelectedCategory(cat.key)}

                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors hover:bg-white/[0.05]"

                  style={

                    selectedCategory === cat.key

                      ? { backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)' }

                      : { color: 'var(--text-secondary)' }

                  }

                >

                  <span className="w-5 h-5 flex items-center justify-center">

                    {(cat.key === 'all' || cat.icon === 'all') && (

                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

                        <rect x="3" y="3" width="7" height="7" />

                        <rect x="14" y="3" width="7" height="7" />

                        <rect x="14" y="14" width="7" height="7" />

                        <rect x="3" y="14" width="7" height="7" />

                      </svg>

                    )}

                    {cat.icon === 'file' && (

                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

                        <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />

                      </svg>

                    )}

                    {cat.icon === 'networking' && (

                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

                        <circle cx="12" cy="12" r="3" />

                        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />

                      </svg>

                    )}

                    {cat.icon === 'process' && (

                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

                        <path d="M4 4v16" />

                        <path d="M20 4v16" />

                        <path d="M8 12h8" />

                        <path d="M8 8h6" />

                        <path d="M8 16h4" />

                      </svg>

                    )}

                    {cat.icon === 'system' && (

                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

                        <path d="M12 2a10 10 0 100 20 10 10 0 000-20z" />

                        <path d="M12 6v6l4 2" />

                      </svg>

                    )}

                    {cat.icon === 'text' && (

                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

                        <path d="M4 6h16" />

                        <path d="M4 12h10" />

                        <path d="M4 18h16" />

                      </svg>

                    )}

                    {cat.icon === 'archive' && (

                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

                        <path d="M21 8v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8" />

                        <path d="M1 3h22v5H1z" />

                        <path d="M10 12h4" />

                      </svg>

                    )}

                    {cat.icon === 'search' && (

                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

                        <path

                          strokeLinecap="round"

                          strokeLinejoin="round"

                          strokeWidth={2}

                          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"

                        />

                      </svg>

                    )}

                    {cat.key !== 'all' &&

                      cat.icon !== 'file' &&

                      cat.icon !== 'networking' &&

                      cat.icon !== 'process' &&

                      cat.icon !== 'system' &&

                      cat.icon !== 'text' &&

                      cat.icon !== 'archive' &&

                      cat.icon !== 'search' && (

                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

                          <path d="M4 7h16" />

                          <path d="M4 12h16" />

                          <path d="M4 17h16" />

                        </svg>

                      )}

                  </span>

                  <span

                    className="font-medium flex-1 min-w-0 text-left leading-snug whitespace-normal break-words line-clamp-2"

                    title={cat.label}

                  >

                    {cat.label}

                  </span>

                  {typeof cat.count === 'number' && (

                    <span

                      className="text-[11px] px-2 py-0.5 rounded-full border"

                      style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-secondary)' }}

                    >

                      {cat.count}

                    </span>

                  )}

                </button>

              ))}

            </div>

          </div>



          {/* Difficulty */}

          <div className="forge-panel p-5">

            <div className="forge-filter-label mb-4">Сложность</div>

            <div className="space-y-2">

              {difficulties.map((diff) => (

                <label key={diff.key} className="flex items-center gap-3 text-sm text-[var(--text-secondary)] cursor-pointer">

                  <input

                    type="radio"

                    name="difficulty"

                    checked={selectedDifficulty === diff.key}

                    onChange={() => setSelectedDifficulty(diff.key)}

                    className="w-4 h-4 rounded border-white/20 bg-white/10"

                    style={{ accentColor: 'var(--icon-accent)' }}

                  />

                  <span>{diff.label}</span>

                </label>

              ))}

            </div>

          </div>



          {/* Reset */}

          <button

            onClick={clearFilters}

            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm landing-btn"

          >

            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">

              <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 12" />

            </svg>

            СБРОСИТЬ ФИЛЬТРЫ

          </button>

        </aside>



        {/* Grid */}

        <section>

          <div className="flex items-center justify-between mb-6">

            <div className="text-sm text-[var(--text-secondary)]">Показано {pageItems.length} из {filteredExercises.length}</div>

          </div>



          {/* Cards grid */}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">

            {pageItems.map((ex) => {

              const diffBadge = getDifficultyChip(ex.difficulty)

              const isCompleted = ex.status === 'completed'

              const isInProgress = ex.status === 'in_progress'

              const manCmd = ex.type === 'multiple_choice' && !isCompleted ? null : manCommandFromExercise(ex)

              const titleText = String(ex.title_ru || ex.title || ex.task || '').trim()

              const descText = String(ex.description_ru || ex.description || ex.task || '').trim()

              const showDesc = Boolean(descText) && descText !== titleText



              return (

                <Link

                  key={ex.id}

                  to={`/exercises/${ex.id}`}

                  className="group forge-glass-card forge-glass-card--interactive block"

                >

                  {/* Image area */}

                  <div className="forge-glass-card__head relative min-h-[9rem]">

                    <div className="flex flex-wrap items-start gap-2">

                      <span className={`forge-chip ${diffBadge.chip}`}>

                        {diffBadge.text}

                      </span>

                      <span className="forge-chip forge-chip--muted leading-tight">

                        {getCategoryBadge(ex.category)}

                      </span>

                    </div>

                    {/* Progress indicator */}

                    {isInProgress && (

                      <div className="absolute inset-x-4 bottom-4">

                        <div className="h-1 rounded-full bg-white/10">

                          <div

                            className="h-full rounded-full"

                            style={{

                              width: `${ex.progress || 45}%`,

                              backgroundImage: 'linear-gradient(90deg, var(--chart-accent-1), var(--chart-accent-2))',

                            }}

                          />

                        </div>

                        <div className="mt-1 text-[10px] text-center" style={{ color: 'var(--icon-accent)' }}>

                          ПРОДОЛЖИТЬ ({ex.progress || 45}%)

                        </div>

                      </div>

                    )}

                    {/* Completed check */}

                    {isCompleted && (

                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">

                        <div
                          className="w-16 h-16 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: 'color-mix(in srgb, var(--status-ok) 14%, transparent)' }}
                        >
                          <svg className="w-8 h-8 text-[var(--status-ok)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">

                            <path d="M5 13l4 4L19 7" />

                          </svg>

                        </div>

                      </div>

                    )}

                  </div>



                  {/* Content */}

                  <div className="forge-glass-card__body">

                    <div className="flex items-start justify-between gap-2 mb-2">

                      <h3 className="font-bold text-[var(--text-primary)] break-words min-w-0">

                        {titleText}

                      </h3>

                      <div className="flex items-center gap-1 shrink-0" style={{ color: 'var(--icon-accent)' }}>

                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">

                          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />

                        </svg>

                        <span className="text-sm font-bold">{ex.xp || 50} XP</span>

                      </div>

                    </div>



                    {showDesc && (

                      <p className="text-sm text-[var(--text-secondary)] line-clamp-2 mb-4">{descText}</p>

                    )}



                    {manCmd && (

                      <div className="mb-4">

                        <button

                          type="button"

                          onClick={(e) => {

                            e.preventDefault()

                            e.stopPropagation()

                            navigate(`/man/${encodeURIComponent(manCmd)}`)

                          }}

                          className="inline-flex items-center gap-2 text-sm font-semibold"

                          style={{ color: 'var(--icon-accent)' }}

                          title="Открыть MAN"

                        >

                          <IconBook className="w-3.5 h-3.5" />
                          MAN для <span className="font-mono">{manCmd}</span>

                        </button>

                      </div>

                    )}



                    <div className="flex items-center justify-between">

                      <span
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                          isCompleted ? '' : 'opacity-0 group-hover:opacity-100'
                        }`}
                        style={
                          isCompleted
                            ? { backgroundColor: 'rgba(255,255,255,0.06)', color: 'var(--text-secondary)' }
                            : { backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)' }
                        }
                      >
                        {isCompleted ? 'ПОВТОРИТЬ' : isInProgress ? 'ПЕРЕЙТИ' : 'НАЧАТЬ'}
                        <IconChevronRight className="w-4 h-4 forge-glass-card__arrow" />
                      </span>

                    </div>

                  </div>

                </Link>

              )

            })}

          </div>



          {totalPages > 1 && (

            <div className="mt-8 flex items-center justify-center gap-2">

              <button

                onClick={() => setPage((p) => Math.max(1, p - 1))}

                disabled={safePage <= 1}

                className="h-10 w-10 rounded-xl flex items-center justify-center disabled:opacity-30 transition-colors landing-btn"

              >

                ‹

              </button>



              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {

                const pageNum = i + 1

                const isActive = pageNum === safePage

                return (

                  <button

                    key={pageNum}

                    onClick={() => setPage(pageNum)}

                    className={`h-10 min-w-10 px-3 rounded-xl text-sm font-semibold transition-colors ${isActive ? 'border' : 'landing-btn'}`}

                    style={

                      isActive

                        ? { backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)', borderColor: 'var(--glass-border)' }

                        : undefined

                    }

                  >

                    {pageNum}

                  </button>

                )

              })}



              {totalPages > 5 && (

                <>

                  <span style={{ color: 'var(--text-secondary)' }}>...</span>

                  <button

                    onClick={() => setPage(totalPages)}

                    className="h-10 min-w-10 px-3 rounded-xl text-sm font-semibold transition-colors landing-btn"

                  >

                    {totalPages}

                  </button>

                </>

              )}



              <button

                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}

                disabled={safePage >= totalPages}

                className="h-10 w-10 rounded-xl flex items-center justify-center disabled:opacity-30 transition-colors landing-btn"

              >

                ›

              </button>

            </div>

          )}



          {filteredExercises.length === 0 && (

            <div className="text-center py-12 text-[var(--text-secondary)]">

              {t('exercises.noneAvailable')}

            </div>

          )}

        </section>

      </div>

    </div>

  )

}

