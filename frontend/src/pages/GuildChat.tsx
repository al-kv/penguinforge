import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { guildsApi, type GuildChatMessage } from '../services/api'
import Spinner from '../components/Common/Spinner'
import { toast } from '../store/toastStore'
import { useAuthStore } from '../store/authStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import GuildPanel, { type GuildPanelTab } from '../components/Guild/GuildPanel'

type View = 'chat' | GuildPanelTab

const VIEW_LABELS: Record<View, string> = {
  chat: 'Чат',
  members: 'Участники',
  leaderboard: 'Лидерборд',
  quests: 'Квесты',
}

export default function GuildChat(): React.ReactElement {
  const { guildId = '' } = useParams<{ guildId: string }>()
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const currentUserId = user?.id != null ? String(user.id) : undefined

  const [view, setView] = useState<View>('chat')

  const [messages, setMessages] = useState<GuildChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Гильдия {guildId.slice(0, 8)}</h1>
        <p className="app-shell-subtitle">Общий чат</p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft, guildId])

  // Чат-поллинг нужен только когда открыт таб «Чат».
  useEffect(() => {
    if (!guildId || view !== 'chat') return
    let cancelled = false
    const load = () => {
      guildsApi
        .getChat(guildId)
        .then((rows) => {
          if (!cancelled) {
            setMessages(rows)
            setError('')
          }
        })
        .catch((err) => {
          if (cancelled) return
          const msg = err?.response?.data?.error || 'Нет доступа к чату гильдии'
          setError(String(msg))
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }
    load()
    const id = window.setInterval(load, 3000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [guildId, view])

  useEffect(() => {
    if (view !== 'chat') return
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, view])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text || sending) return
    setSending(true)
    setInput('')
    try {
      await guildsApi.sendChat(guildId, text)
      const rows = await guildsApi.getChat(guildId)
      setMessages(rows)
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Не удалось отправить'
      toast().error(String(msg))
      setInput(text)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="forge-panel flex flex-col" style={{ height: 'calc(100vh - 240px)' }}>
        <div
          className="p-3 border-b flex items-center justify-between gap-3 flex-wrap"
          style={{ borderColor: 'var(--glass-border)' }}
        >
          <button type="button" onClick={() => navigate('/guilds')} className="forge-btn-ghost text-xs cursor-pointer">
            ← К гильдиям
          </button>

          <div className="flex items-center gap-1">
            {(Object.keys(VIEW_LABELS) as View[]).map((v) => {
              const active = view === v
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={
                    'px-3 py-1.5 text-xs bg-transparent border-0 cursor-pointer rounded ' +
                    (active
                      ? 'text-[var(--text-primary)] font-bold bg-[var(--glass-bg-hover,rgba(255,255,255,0.06))]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]')
                  }
                >
                  {VIEW_LABELS[v]}
                </button>
              )
            })}
          </div>

          <span className="text-xs text-[var(--text-secondary)]">
            {view === 'chat' ? `Сообщений: ${messages.length}` : ''}
          </span>
        </div>

        {view === 'chat' ? (
          loading ? (
            <div className="flex-1 flex items-center justify-center">
              <Spinner size="lg" />
            </div>
          ) : error ? (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="rounded-2xl landing-panel p-8 text-center">
                <h2 className="forge-heading-sm mb-2">Не удалось открыть гильдию</h2>
                <p className="text-sm text-[var(--text-secondary)] mb-6">{error}</p>
                <button type="button" onClick={() => navigate('/guilds')} className="forge-btn-primary cursor-pointer">
                  ← К гильдиям
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-2">
                {messages.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)] text-center py-6">
                    Пока нет сообщений. Напишите первое.
                  </p>
                ) : (
                  messages.map((m, i) => (
                    <div key={`${m.user}-${i}-${m.timestamp}`} className="text-sm">
                      <span className="font-bold text-[var(--icon-accent)]">{m.user}: </span>
                      <span className="text-[var(--text-primary)]">{m.message}</span>
                      <span className="text-[10px] text-[var(--text-secondary)] ml-2 opacity-60">
                        {new Date(m.timestamp).toLocaleTimeString('ru-RU', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ))
                )}
                <div ref={endRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="p-3 border-t flex gap-2"
                style={{ borderColor: 'var(--glass-border)' }}
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Сообщение…"
                  className="forge-input flex-1"
                  disabled={sending}
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="forge-btn-primary !py-2 !px-4 cursor-pointer disabled:opacity-50"
                >
                  ➤
                </button>
              </form>
            </>
          )
        ) : (
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
            {/* key={view} → пересоздаём панель, чтобы сработал defaultTab */}
            <GuildPanel
              key={view}
              guildId={guildId}
              currentUserId={currentUserId}
              defaultTab={view as GuildPanelTab}
              hideTabBar
              bare
            />
          </div>
        )}
      </div>
    </div>
  )
}
