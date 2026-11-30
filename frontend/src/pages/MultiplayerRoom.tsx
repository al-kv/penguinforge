import type React from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { Terminal as XTermTerminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import {
  multiplayerApi,
  sandboxApi,
  type MultiplayerRoom as Room,
  type MultiplayerChatMessage,
} from '../services/api'
import { useAuthStore } from '../store/authStore'
import Spinner from '../components/Common/Spinner'
import TaskDescription from '../components/TaskDescription'
import { toast } from '../store/toastStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import { bindSandboxTerminalInput } from '../utils/sandboxTerminalWs'
import {
  attachSandboxTerminalResize,
  fitSandboxTerminal,
  SANDBOX_XTERM_FRAME_CLASS,
  SANDBOX_XTERM_HOST_CLASS,
} from '../utils/sandboxXtermLayout'

function buildWsUrl(wsUrl: string, accessToken: string): string {
  try {
    const url = new URL(wsUrl)
    url.searchParams.set('token', accessToken)
    return url.toString()
  } catch {
    const sep = wsUrl.includes('?') ? '&' : '?'
    return `${wsUrl}${sep}token=${encodeURIComponent(accessToken)}`
  }
}

type WsStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error'

export default function MultiplayerRoom(): React.ReactElement {
  const { roomId = '' } = useParams<{ roomId: string }>()
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const userId = user?.id || ''

  const [room, setRoom] = useState<Room | null>(null)
  const [wsUrl, setWsUrl] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [wsStatus, setWsStatus] = useState<WsStatus>('idle')
  const [chat, setChat] = useState<MultiplayerChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [sending, setSending] = useState(false)
  const [transferId, setTransferId] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [participants, setParticipants] = useState<{ user_id: string; username: string; is_leader: boolean }[]>([])
  const [taskDesc, setTaskDesc] = useState('')
  const [closing, setClosing] = useState(false)

  const wsRef = useRef<WebSocket | null>(null)
  const xtermContainerRef = useRef<HTMLDivElement>(null)
  const xtermFrameRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTermTerminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const terminalBindingRef = useRef<(() => void) | null>(null)
  const decoder = useMemo(() => new TextDecoder('utf-8'), [])

  const isLeader = Boolean(room && userId && room.leader_id === userId)

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Комната {roomId.slice(0, 8)}</h1>
        <p className="app-shell-subtitle">Общий терминал · чат · передача лидерства</p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft, roomId])

  // Join + первичная загрузка комнаты
  useEffect(() => {
    if (!roomId) return
    let cancelled = false
    setLoading(true)
    multiplayerApi
      .join(roomId)
      .then((res) => {
        if (cancelled) return
        setRoom(res.room)
        setWsUrl(res.ws_url || '')
        setError('')
      })
      .catch((err) => {
        if (cancelled) return
        const msg =
          err?.response?.data?.error ||
          err?.response?.data?.message ||
          'Не удалось войти в комнату'
        setError(String(msg))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [roomId])


  // Поллинг комнаты — обновляет current_players, leader_id
  useEffect(() => {
    if (!roomId) return
    const id = window.setInterval(() => {
      multiplayerApi.listRooms().then((rows) => {
        const r = rows.find((x) => x.room_id === roomId)
        if (r) {
          setRoom((prev) => {
            // Обновляем стейт, только если данные реально изменились
            if (prev && prev.current_players === r.current_players && prev.leader_id === r.leader_id) {
              return prev
            }
            return r
          })
        } else {
          // Если комнаты нет в списке — она удалена
          setError('Комната была завершена или удалена')
        }
      }).catch(console.error)
    }, 5000)
    return () => window.clearInterval(id)
  }, [roomId]) // Убрали room из зависимостей!

  // XTerm + WebSocket
  useEffect(() => {
    if (!room || !room.sandbox_session_id || !wsUrl) return
    if (xtermRef.current) return
    if (!xtermContainerRef.current) return

    const term = new XTermTerminal({
      convertEol: false,
      cursorBlink: true,
      fontSize: 14,
      lineHeight: 1.22,
      fontFamily:
        'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
      allowTransparency: false,
    })
    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(xtermContainerRef.current)
    fitSandboxTerminal(fitAddon, term)
    term.focus()
    xtermRef.current = term
    fitAddonRef.current = fitAddon

    let cancelled = false
    ;(async () => {
      try {
        const wsToken = await sandboxApi.getWsToken(room.sandbox_session_id)
        if (cancelled) return
        setWsStatus('connecting')
        const ws = new WebSocket(buildWsUrl(wsUrl, wsToken))
        ws.binaryType = 'arraybuffer'
        wsRef.current = ws
        ws.onopen = () => {
          setWsStatus('connected')
          term.clear()
          terminalBindingRef.current = bindSandboxTerminalInput(term, ws, decoder, () => {})
        }
        ws.onclose = () => {
          setWsStatus('disconnected')
          try {
            terminalBindingRef.current?.()
          } catch {
            /* ignore */
          }
          terminalBindingRef.current = null
          wsRef.current = null
        }
        ws.onerror = () => {
          setWsStatus('error')
        }
      } catch (err) {
        console.error('[MultiplayerRoom] ws token error:', err)
        toast().error('Не удалось подключить терминал')
        setWsStatus('error')
      }
    })()

    const onResize = () => {
      try {
        fitSandboxTerminal(fitAddon, term)
      } catch {
        /* ignore */
      }
    }
    window.addEventListener('resize', onResize)
    onResize()

    return () => {
      cancelled = true
      window.removeEventListener('resize', onResize)
      try {
        terminalBindingRef.current?.()
      } catch {
        /* ignore */
      }
      terminalBindingRef.current = null
      try {
        wsRef.current?.close()
      } catch {
        /* ignore */
      }
      wsRef.current = null
      try {
        term.dispose()
      } catch {
        /* ignore */
      }
      xtermRef.current = null
      fitAddonRef.current = null
    }
  }, [room?.sandbox_session_id, wsUrl, decoder]) // <--- ИЗМЕНЕНО: только ID песочницы

  useEffect(() => {
    if (!room) return
    const frame = xtermFrameRef.current
    if (!frame) return
    const fit = () => {
      if (fitAddonRef.current) fitSandboxTerminal(fitAddonRef.current, xtermRef.current)
    }
    return attachSandboxTerminalResize(frame, fit)
  }, [room])

  // Чат: поллинг
  useEffect(() => {
    if (!roomId) return
    let cancelled = false
    const load = () => {
      multiplayerApi.getChat(roomId).then((rows) => {
        if (!cancelled) setChat(rows)
      })
    }
    load()
    const id = window.setInterval(load, 3000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [roomId])

  useEffect(() => {
    if (!roomId) return
    let cancelled = false
    const load = () => {
      multiplayerApi
        .getParticipants(roomId)
        .then((rows) => { if (!cancelled) setParticipants(rows) })
        .catch(() => {})
    }
    load()
    multiplayerApi
      .getTask(roomId)
      .then((d) => { if (!cancelled) setTaskDesc(d.description || '') })
      .catch(() => {})
    const id = window.setInterval(load, 5000)
    return () => { cancelled = true; window.clearInterval(id) }
  }, [roomId])

  const handleTransferTo = async (id: string) => {
    try {
      await multiplayerApi.transferLeader(roomId, id)
      toast().success('Лидерство передано')
    } catch (err: any) {
      toast().error(String(err?.response?.data?.error || 'Не удалось передать лидерство'))
    }
  }

  const handleCloseRoom = async () => {
    if (!window.confirm('Закрыть комнату и завершить песочницу для всех?')) return
    setClosing(true)
    try {
      await multiplayerApi.closeRoom(roomId)
      toast().success('Комната закрыта')
      navigate('/multiplayer')
    } catch (err: any) {
      toast().error(String(err?.response?.data?.error || 'Не удалось закрыть комнату'))
    } finally {
      setClosing(false)
    }
  }

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault()
    const text = chatInput.trim()
    if (!text || sending) return
    setSending(true)
    setChatInput('')
    try {
      await multiplayerApi.sendChat(roomId, text)
      const rows = await multiplayerApi.getChat(roomId)
      setChat(rows)
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Не удалось отправить'
      toast().error(String(msg))
      setChatInput(text)
    } finally {
      setSending(false)
    }
  }

  const handleTransferLeader = async () => {
    const newLeaderId = transferId.trim()
    if (!newLeaderId) {
      toast().error('Введите user_id нового лидера')
      return
    }
    setTransferring(true)
    try {
      await multiplayerApi.transferLeader(roomId, newLeaderId)
      toast().success('Лидерство передано')
      setTransferId('')
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Не удалось передать лидерство'
      toast().error(String(msg))
    } finally {
      setTransferring(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    )
  }

  if (error || !room) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="rounded-2xl landing-panel p-8 text-center">
          <h2 className="forge-heading-sm mb-2">Не удалось открыть комнату</h2>
          <p className="text-sm text-[var(--text-secondary)] mb-6">{error || 'Комната не найдена'}</p>
          <button
            type="button"
            onClick={() => navigate('/multiplayer')}
            className="forge-btn-primary cursor-pointer"
          >
            ← К списку комнат
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="forge-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/multiplayer')}
            className="forge-btn-ghost text-xs cursor-pointer"
          >
            ← Назад
          </button>
          <span className="forge-chip forge-chip--muted">
            {room.scenario_type === 'chaos'
              ? '⚡ Chaos'
              : room.scenario_type === 'lab'
                ? '🧪 Lab'
                : '🎯 Слабые места'}
          </span>
          {room.scenario_name ? (
            <span className="text-xs text-[var(--text-secondary)] forge-mono truncate">
              {room.scenario_name}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-[var(--text-secondary)]">
            Участников: {room.current_players}/{room.max_players}
          </span>
          <span
            className={`text-xs font-semibold ${isLeader ? 'text-[var(--status-ok)]' : 'text-[var(--status-warn)]'}`}
          >
            {isLeader ? '👑 Вы лидер' : '👁 Наблюдатель'}
          </span>
          {isLeader ? (
            <button
              type="button"
              onClick={handleCloseRoom}
              disabled={closing}
              className="forge-btn-secondary !text-xs cursor-pointer disabled:opacity-50"
            >
              {closing ? 'Закрываем…' : 'Закрыть комнату'}
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr,360px] gap-4">
        <div className="forge-panel p-4 flex flex-col min-h-[520px]">
          {taskDesc ? (
            <details className="mb-3 rounded-lg border p-2" style={{ borderColor: 'var(--glass-border)' }}>
              <summary className="cursor-pointer text-xs text-[var(--text-secondary)]">Задание</summary>
              <div className="mt-2 max-h-40 overflow-y-auto custom-scrollbar text-xs">
                <TaskDescription text={taskDesc} />
              </div>
            </details>
          ) : null}
          <div className="flex items-center gap-2 mb-2 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                wsStatus === 'connected'
                  ? 'bg-[var(--status-ok)]'
                  : wsStatus === 'connecting'
                    ? 'bg-[var(--status-warn)] animate-pulse'
                    : 'bg-[var(--status-error)]'
              }`}
            />
            <span className="text-[var(--text-secondary)]">
              {wsStatus === 'connected'
                ? 'Терминал подключён'
                : wsStatus === 'connecting'
                  ? 'Подключение…'
                  : 'Отключено'}
            </span>
          </div>
          <div
            ref={xtermFrameRef}
            className={`flex-1 min-h-0 ${SANDBOX_XTERM_FRAME_CLASS}`}
            style={{ backgroundColor: '#1a2429' }}
          >
            <div ref={xtermContainerRef} className={SANDBOX_XTERM_HOST_CLASS} />
          </div>
        </div>

        <div className="forge-panel p-4 flex flex-col min-h-[520px]">
          <h3 className="forge-section-heading mb-2">💬 Чат комнаты</h3>
          <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1.5 mb-3 pr-1">
            {chat.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">Пока нет сообщений</p>
            ) : (
              chat.map((m, i) => (
                <div key={`${m.user}-${i}-${m.timestamp}`} className="text-xs">
                  <span className="font-bold text-[var(--icon-accent)]">{m.user}: </span>
                  <span className="text-[var(--text-primary)]">{m.message}</span>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendChat} className="flex gap-2 mb-4">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Сообщение…"
              className="forge-input flex-1 text-xs"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={sending || !chatInput.trim()}
              className="forge-btn-primary !text-xs !py-2 !px-3 cursor-pointer disabled:opacity-50"
            >
              ➤
            </button>
          </form>

          <div className="h-px my-3 bg-[var(--glass-border)] opacity-50" />
          <h4 className="text-xs font-semibold text-[var(--text-secondary)] mb-2">Участники</h4>
          <div className="space-y-1 mb-3">
            {participants.length === 0 ? (
              <p className="text-[10px] text-[var(--text-secondary)] opacity-70">Загрузка…</p>
            ) : (
              participants.map((p) => (
                <div key={p.user_id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate">{p.username}{p.is_leader ? ' 👑' : ''}</span>
                  {isLeader && !p.is_leader ? (
                    <button
                      type="button"
                      onClick={() => handleTransferTo(p.user_id)}
                      className="forge-btn-secondary !text-[10px] !py-1 !px-2 cursor-pointer"
                    >
                      Сделать лидером
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>
          {isLeader ? (
            <>
              <div className="h-px my-3 bg-[var(--glass-border)] opacity-50" />
              <h4 className="text-xs font-semibold text-[var(--text-secondary)] mb-2">Передача лидерства</h4>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={transferId}
                  onChange={(e) => setTransferId(e.target.value)}
                  placeholder="user_id участника"
                  className="forge-input flex-1 text-xs forge-mono"
                />
                <button
                  type="button"
                  onClick={handleTransferLeader}
                  disabled={transferring || !transferId.trim()}
                  className="forge-btn-secondary !text-xs !py-2 !px-3 cursor-pointer disabled:opacity-50"
                >
                  {transferring ? '...' : '→'}
                </button>
              </div>
              <p className="text-[10px] text-[var(--text-secondary)] mt-2 opacity-70">
                Бэк не отдаёт список участников — введите user_id вручную.
              </p>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
