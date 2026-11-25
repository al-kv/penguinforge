import type React from 'react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { sandboxApi } from '../services/api'
import Spinner from './Common/Spinner'
import { IconArrowRight, IconAssistant, IconLightbulb } from './Common/ForgeIcons'

export type TutorMessage = {
  id: string
  type: 'user' | 'ai'
  text: string
}

type Props = {
  sessionId: string | null | undefined
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  /** Контекст терминала или fallback (например, текст задания квеста) */
  getLastTerminalLine: () => string
  checkPassed?: boolean
  /** Подпись режима для запроса в AI (расследование и т.п.) */
  contextLabel?: string
}

function pickText(data: unknown, keys: string[]): string {
  if (!data || typeof data !== 'object') return ''
  const record = data as Record<string, unknown>
  for (const key of keys) {
    const val = record[key]
    if (typeof val === 'string' && val.trim()) return val.trim()
  }
  if (record.data && typeof record.data === 'object') {
    return pickText(record.data, keys)
  }
  return ''
}

function tutorErrorMessage(kind: 'hint' | 'explain' | 'summary', status?: number): string {
  if (status === 400) {
    if (kind === 'explain') {
      return 'Для объяснения нужна история команд в терминале — выполните несколько команд и попробуйте снова.'
    }
    return 'Не удалось обработать запрос. Проверьте ввод и попробуйте снова.'
  }
  if (status === 404) return 'Песочница не найдена. Пересоздайте сессию.'
  if (status === 502) return 'AI‑помощник временно недоступен.'
  if (kind === 'hint') return 'Не удалось получить подсказку. Попробуйте позже.'
  return 'Не удалось получить ответ. Попробуйте позже.'
}

type TutorToggleProps = {
  isOpen: boolean
  onClick: () => void
  disabled?: boolean
  className?: string
}

export function TutorToggle({ isOpen, onClick, disabled, className = '' }: TutorToggleProps): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`tutor-toggle-btn ${isOpen ? 'tutor-toggle-btn--active' : ''} ${className}`}
      title="Ваш помощник: подсказки по ошибкам в терминале"
      aria-expanded={isOpen}
    >
      <IconLightbulb className="w-3.5 h-3.5" />
      <span>Помощник</span>
    </button>
  )
}

export default function TutorPanel({
  sessionId,
  isOpen,
  onOpenChange,
  getLastTerminalLine,
  checkPassed = false,
  contextLabel,
}: Props): React.ReactElement | null {
  const formId = useId()
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [input, setInput] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const lastAutoHintRef = useRef('')

  useEffect(() => {
    setMessages([])
    setInput('')
    lastAutoHintRef.current = ''
  }, [sessionId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const pushAi = useCallback((text: string) => {
    setMessages((prev) => [...prev, { id: `${Date.now()}-ai`, type: 'ai', text }])
  }, [])

  const pushUser = useCallback((text: string) => {
    setMessages((prev) => [...prev, { id: `${Date.now()}-user`, type: 'user', text }])
  }, [])

  const buildRequestContext = useCallback(
    (raw?: string) => {
      const text = raw?.trim() ?? ''
      if (!text) return getLastTerminalLine().trim()
      if (contextLabel) return `${contextLabel}\n${text}`
      return text
    },
    [contextLabel, getLastTerminalLine],
  )

  const runRequest = useCallback(
    async (
      kind: 'hint' | 'explain' | 'summary',
      errorOutput?: string,
      opts?: { showUserBubble?: boolean },
    ) => {
      if (!sessionId) {
        pushAi('Сначала создайте песочницу — помощник работает только в активной сессии.')
        return
      }

      const text = buildRequestContext(errorOutput)
      if (kind === 'hint' && !text) {
        pushAi('В терминале пока нет текста для анализа. Введите команду или опишите проблему ниже.')
        return
      }

      if (opts?.showUserBubble && errorOutput?.trim()) pushUser(errorOutput.trim())

      setLoading(true)
      try {
        let responseText = ''
        if (kind === 'hint') {
          const data = await sandboxApi.tutorHint(sessionId, text)
          responseText = pickText(data, ['hint', 'explanation', 'message', 'answer', 'content', 'text']) || tutorErrorMessage('hint')
        } else if (kind === 'explain') {
          const data = await sandboxApi.tutorExplain(sessionId, text || undefined)
          responseText = pickText(data, ['explanation', 'explain', 'hint', 'message', 'answer', 'content', 'text']) || tutorErrorMessage('explain')
        } else {
          const data = await sandboxApi.tutorSummary(sessionId)
          responseText = pickText(data, ['summary', 'feedback', 'hint', 'message', 'explanation', 'text']) || tutorErrorMessage('summary')
        }
        pushAi(responseText)
      } catch (err: unknown) {
        const res = (err as { response?: { status?: number } })?.response
        if (!res) {
          pushAi('Ошибка сети. Проверьте подключение.')
        } else {
          pushAi(tutorErrorMessage(kind, res.status))
        }
      } finally {
        setLoading(false)
      }
    },
    [sessionId, buildRequestContext, pushAi, pushUser],
  )

  // ТЗ §2: при открытии — hint с последней строкой терминала
  useEffect(() => {
    if (!isOpen) {
      lastAutoHintRef.current = ''
      return
    }
    if (!sessionId) return
    const lastLine = getLastTerminalLine()
    if (!lastLine || lastLine === lastAutoHintRef.current) return
    lastAutoHintRef.current = lastLine
    void runRequest('hint', lastLine)
  }, [isOpen, sessionId, getLastTerminalLine, runRequest])

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text || loading) return
    setInput('')
    void runRequest('hint', text, { showUserBubble: true })
  }

  if (!isOpen) return null

  return (
    <aside className="tutor-panel" aria-label="Ваш помощник">
      <div className="tutor-panel__head">
        <div>
          <p className="tutor-panel__title forge-display">Ваш помощник</p>
          <p className="tutor-panel__sub">Подсказки по ошибкам и вопросам</p>
        </div>
        <button type="button" className="tutor-panel__close" onClick={() => onOpenChange(false)} aria-label="Закрыть">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="tutor-panel__actions">
        <button
          type="button"
          className="tutor-panel__action"
          disabled={loading || !sessionId}
          onClick={() => void runRequest('explain', getLastTerminalLine() || undefined)}
        >
          Объясни
        </button>
        <button
          type="button"
          className="tutor-panel__action"
          disabled={loading || !sessionId || !checkPassed}
          title={checkPassed ? 'Итоговый отзыв после успешной проверки' : 'Доступно после успешного check-task'}
          onClick={() => void runRequest('summary')}
        >
          Итоговый отзыв
        </button>
      </div>

      <div className="tutor-panel__messages custom-scrollbar">
        {messages.length === 0 && !loading ? (
          <p className="tutor-panel__empty">Откройте помощника — он разберёт последнюю строку в терминале или ответит на ваш вопрос.</p>
        ) : null}
        {messages.map((msg) => (
          <div key={msg.id} className={`tutor-message tutor-message--${msg.type}`}>
            {msg.type === 'ai' ? (
              <span className="tutor-message__icon" aria-hidden>
                <IconAssistant className="w-4 h-4" />
              </span>
            ) : null}
            <div className="tutor-bubble">{msg.text}</div>
          </div>
        ))}
        {loading ? (
          <div className="tutor-loading">
            <Spinner size="sm" />
            <span>Думаю…</span>
          </div>
        ) : null}
        <div ref={messagesEndRef} />
      </div>

      <form className="tutor-input-form" onSubmit={handleSend}>
        <input
          id={formId}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Опишите проблему…"
          disabled={loading || !sessionId}
          className="forge-input tutor-input-form__field"
          autoComplete="off"
        />
        <button type="submit" disabled={loading || !input.trim() || !sessionId} className="tutor-input-form__send" aria-label="Отправить">
          <IconArrowRight className="w-4 h-4" />
        </button>
      </form>
    </aside>
  )
}
