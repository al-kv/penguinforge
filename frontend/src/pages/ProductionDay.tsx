import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Terminal as XTermTerminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import {
  sandboxApi,
  productionDayApi,
  type SandboxCreateResponse,
  type SandboxCheckResponse,
  type ProductionDayScenario,
  type ProductionDaySession,
  type ProductionDayResult,
} from '../services/api'
import { useAuthStore } from '../store/authStore'
import Spinner from '../components/Common/Spinner'
import { toast } from '../store/toastStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import TaskDescription from '../components/TaskDescription'
import { SANDBOX_CHECK_NEED_INPUT_MSG } from '../utils/sandboxTerminal'
import SandboxCheckResultPanel from '../components/SandboxCheckResultPanel'
import { formatSandboxCheckFailureMessage, formatSandboxCheckSuccessMessage } from '../utils/sandboxCheck'
import { bindSandboxTerminalInput } from '../utils/sandboxTerminalWs'
import {
  attachSandboxTerminalResize,
  fitSandboxTerminal,
  SANDBOX_XTERM_FRAME_CLASS,
  SANDBOX_XTERM_HOST_CLASS,
} from '../utils/sandboxXtermLayout'

const LS_KEY = 'production_day_session_v1'

type PersistedSession = ProductionDaySession & {
  started_at: number
}

function loadPersisted(): PersistedSession | null {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PersistedSession
    if (!parsed?.session_id || !parsed?.started_at) return null
    const limitMin = parsed.time_limit_minutes ?? 60
    const elapsedMs = Date.now() - parsed.started_at
    if (elapsedMs > limitMin * 60 * 1000) {
      localStorage.removeItem(LS_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function savePersisted(s: PersistedSession) {
  localStorage.setItem(LS_KEY, JSON.stringify(s))
}

function clearPersisted() {
  localStorage.removeItem(LS_KEY)
}

function formatTime(secLeft: number): string {
  const s = Math.max(0, Math.floor(secLeft))
  const mm = Math.floor(s / 60)
    .toString()
    .padStart(2, '0')
  const ss = (s % 60).toString().padStart(2, '0')
  return `${mm}:${ss}`
}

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

function ratingBadge(rating?: string): { bg: string; text: string; border: string } {
  switch ((rating || '').toLowerCase()) {
    case 'senior':
      return { bg: 'bg-[#27272a]', text: 'text-[#d4d4d8]', border: 'border-[#27272a]' }
    case 'middle':
      return { bg: 'bg-[#27272a]', text: 'text-[#d4d4d8]', border: 'border-[#27272a]' }
    case 'junior':
      return { bg: 'bg-[#27272a]', text: 'text-[#d4d4d8]', border: 'border-[#27272a]' }
    default:
      return { bg: 'bg-white/[0.06]', text: 'text-[var(--text-secondary)]', border: 'border-white/10' }
  }
}

export default function ProductionDay(): React.ReactElement {
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()

  const [session, setSession] = useState<PersistedSession | null>(() => loadPersisted())
  const [starting, setStarting] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [result, setResult] = useState<ProductionDayResult | null>(null)
  const [now, setNow] = useState<number>(() => Date.now())
  const tickRef = useRef<number | null>(null)

  // ── Встроенный терминал (sandbox) ──
  const [openScenario, setOpenScenario] = useState<ProductionDayScenario | null>(null)
  const [sbSession, setSbSession] = useState<SandboxCreateResponse | null>(null)
  const [sbCreating, setSbCreating] = useState(false)
  const [sbChecking, setSbChecking] = useState(false)
  const [sbCheckResult, setSbCheckResult] = useState<SandboxCheckResponse | null>(null)
  const [sbFailedCheckAttempts, setSbFailedCheckAttempts] = useState(0)
  const [sbWsStatus, setSbWsStatus] = useState<'idle' | 'connecting' | 'connected' | 'disconnected' | 'error'>('idle')
  const [taskCollapsed, setTaskCollapsed] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [terminalTouched, setTerminalTouched] = useState(false)
  const decoder = useMemo(() => new TextDecoder('utf-8'), [])

  const xtermContainerRef = useRef<HTMLDivElement | null>(null)
  const xtermFrameRef = useRef<HTMLDivElement | null>(null)
  const xtermRef = useRef<XTermTerminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const terminalBindingRef = useRef<(() => void) | null>(null)
  const pendingSbWsRef = useRef<{ wsUrl: string; accessToken: string } | null>(null)

  const xtermWriteln = useCallback((line: string) => { xtermRef.current?.writeln(line) }, [])

  // Заголовок страницы
  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Симуляция рабочего дня</h1>
        <p className="app-shell-subtitle max-w-2xl">
          Постарайтесь уложиться в 60 минут — как настоящий инцидент на работе.
          Время не жёсткое, главное — решить все проблемы.
        </p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  // Тикалка таймера
  useEffect(() => {
    if (!session || result) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    tickRef.current = id
    return () => {
      if (tickRef.current != null) window.clearInterval(tickRef.current)
      tickRef.current = null
    }
  }, [session, result])

  const timeLeftSec = useMemo(() => {
    if (!session) return 0
    const limitMs = (session.time_limit_minutes || 60) * 60 * 1000
    const elapsed = now - session.started_at
    return Math.max(0, Math.floor((limitMs - elapsed) / 1000))
  }, [session, now])

  const handleStart = useCallback(async () => {
    if (starting) return
    setStarting(true)
    try {
      const data = await productionDayApi.start()
      const persisted: PersistedSession = { ...data, started_at: Date.now() }
      savePersisted(persisted)
      setSession(persisted)
      setResult(null)
      toast().success(data.message || 'Рабочий день начался')
    } catch (err: any) {
      console.error('Ошибка при старте Production Day:', err)
      const msg = err?.response?.data?.message || err?.response?.data?.error || ''
      
      if (err?.response?.status === 400) {
        toast().error('Симуляция рабочего дня недоступна на этом сервере. Попробуйте использовать mock режим.')
      } else if (err?.response?.status === 404) {
        toast().error('Функция симуляции рабочего дня не найдена на сервере.')
      } else if (msg) {
        toast().error(msg)
      } else {
        toast().error('Не удалось начать рабочий день')
      }
    } finally {
      setStarting(false)
    }
  }, [starting])

  const handleComplete = useCallback(async () => {
    if (!session || completing) return
    setCompleting(true)
    try {
      const r = await productionDayApi.complete(session.session_id)
      setResult(r)
      clearPersisted()
      toast().success(r.message || 'Рабочий день завершён!')
      // Обновляем профиль пользователя (XP в шапке)
      useAuthStore.getState().refreshMe?.().catch(() => {})
    } catch {
      toast().error('Не удалось завершить день')
    } finally {
      setCompleting(false)
    }
  }, [session, completing])

  // Прогресс сценария обновляется только после успешной проверки в терминале.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isFullscreen])

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        if (fitAddonRef.current) fitSandboxTerminal(fitAddonRef.current, xtermRef.current)
      } catch {
        /* ignore */
      }
    }, 80)
    return () => clearTimeout(id)
  }, [isFullscreen])

  // ── WebSocket ──
  const connectSbWs = useCallback((wsUrl: string, accessToken: string) => {
    terminalBindingRef.current?.()
    terminalBindingRef.current = null
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    setSbWsStatus('connecting')
    try {
      const ws = new WebSocket(buildWsUrl(wsUrl, accessToken))
      ws.binaryType = 'arraybuffer'
      wsRef.current = ws
      ws.onopen = () => {
        setSbWsStatus('connected')
        // Задание отображается в отдельной панели сверху, не дублируем в терминал
        if (openScenario) {
          xtermWriteln('\r\n\x1b[90mНажмите Enter для начала...\x1b[0m\r\n')
        } else {
          xtermWriteln('[Connected]')
        }
        if (xtermRef.current) {
          terminalBindingRef.current = bindSandboxTerminalInput(
            xtermRef.current,
            ws,
            decoder,
            () => setTerminalTouched(true),
          )
        }
      }
      ws.onclose = (ev) => {
        setSbWsStatus('disconnected')
        try { terminalBindingRef.current?.() } catch {}
        terminalBindingRef.current = null
        xtermWriteln(ev.wasClean ? '[Disconnected]' : `[Disconnected. Code: ${ev.code}]`)
        wsRef.current = null
      }
      ws.onerror = () => { setSbWsStatus('error'); xtermWriteln('[Connection error]') }
    } catch { setSbWsStatus('error') }
  }, [decoder, openScenario, xtermWriteln])

  // ── XTerm init (когда sbSession появился) ──
  useEffect(() => {
    if (!sbSession) return
    if (!xtermContainerRef.current) return
    if (xtermRef.current) return
    const term = new XTermTerminal({
      convertEol: false, cursorBlink: true, fontSize: 14, lineHeight: 1.22, letterSpacing: 0.2,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
      allowTransparency: false,
      theme: {
        background: '#0d0d14', foreground: '#c0c8d8', cursor: '#5fd7ff', cursorAccent: '#0d0d14',
        selectionBackground: '#3b4261', selectionInactiveBackground: '#2a2f42',
        black: '#15161e', red: '#f7768e', green: '#9ece6a', yellow: '#e0af68',
        blue: '#7aa2f7', magenta: '#bb9af7', cyan: '#7dcfff', white: '#a9b1d6',
        brightBlack: '#414868', brightRed: '#f7768e', brightGreen: '#9ece6a',
        brightYellow: '#e0af68', brightBlue: '#7aa2f7', brightMagenta: '#bb9af7',
        brightCyan: '#7dcfff', brightWhite: '#c0c8d6',
      },
    })
    const fit = new FitAddon()
    term.loadAddon(fit)
    term.open(xtermContainerRef.current)
    fitSandboxTerminal(fit, term)
    term.focus()
    xtermRef.current = term
    fitAddonRef.current = fit
    if (pendingSbWsRef.current) {
      const { wsUrl, accessToken } = pendingSbWsRef.current
      pendingSbWsRef.current = null
      connectSbWs(wsUrl, accessToken)
    }
  }, [sbSession, connectSbWs])

  useEffect(() => {
    if (!sbSession) return
    const frame = xtermFrameRef.current
    if (!frame) return
    const resize = () => {
      if (fitAddonRef.current) fitSandboxTerminal(fitAddonRef.current, xtermRef.current)
    }
    return attachSandboxTerminalResize(frame, resize)
  }, [sbSession, sbCheckResult, taskCollapsed, isFullscreen])

  // ── Создать sandbox для выбранного сценария ──
  const waitSandboxReady = useCallback(async (sessionId: string) => {
    const first = await sandboxApi.ready(sessionId)
    if (first) return
    const deadline = Date.now() + 3 * 60 * 1000
    let fails = first === null ? 1 : 0
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 2000))
      const ok = await sandboxApi.ready(sessionId)
      if (ok) return
      if (ok === null && ++fails >= 3) return
      if (ok !== null) fails = 0
    }
  }, [])

  const handleSbCreate = useCallback(async (scenarioId: string) => {
    setSbCreating(true)
    setSbCheckResult(null)
    setSbFailedCheckAttempts(0)
    setSbWsStatus('idle')
    setTerminalTouched(false)
    try { xtermRef.current?.clear() } catch {}
    try {
      const data = await sandboxApi.create('chaos', scenarioId)
      if (data.ws_url) {
        await waitSandboxReady(data.session_id)
        try {
          const wsToken = await sandboxApi.getWsToken(data.session_id)
          pendingSbWsRef.current = { wsUrl: data.ws_url, accessToken: wsToken }
        } catch (err) {
          console.error('[ProductionDay] Failed to get ws token:', err)
          toast().error('Не удалось получить токен для терминала. Войдите заново.')
          setOpenScenario(null)
          return
        }
      }
      setSbSession(data)
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || 'Не удалось создать sandbox'
      toast().error(msg)
      setOpenScenario(null)
    } finally {
      setSbCreating(false)
    }
  }, [])

  // ── Закрыть терминал (вернуться к списку) ──
  const handleSbClose = useCallback(async () => {
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    if (sbSession) sandboxApi.destroy(sbSession.session_id).catch(() => {})
    try { terminalBindingRef.current?.() } catch {}
    terminalBindingRef.current = null
    xtermRef.current?.dispose()
    xtermRef.current = null
    fitAddonRef.current = null
    setSbSession(null)
    setSbCheckResult(null)
    setSbFailedCheckAttempts(0)
    setSbWsStatus('idle')
    setIsFullscreen(false)
    setOpenScenario(null)
  }, [sbSession])

  // ── Проверить выполнение ──
  const handleSbCheck = useCallback(async () => {
    if (!sbSession) return
    if (!terminalTouched) {
      toast().error(SANDBOX_CHECK_NEED_INPUT_MSG)
      return
    }
    setSbChecking(true)
    setSbCheckResult(null)
    try {
      const result = await sandboxApi.check(sbSession.session_id)
      setSbCheckResult(result)
      if (result.success) {
        setSbFailedCheckAttempts(0)
        toast().success(formatSandboxCheckSuccessMessage(result))
        // Обновляем профиль пользователя (XP в шапке)
        useAuthStore.getState().refreshMe?.().catch(() => {})
        if (openScenario && session) {
          const updated: PersistedSession = {
            ...session,
            scenarios: session.scenarios.map((s) =>
              s.id === openScenario.id ? { ...s, completed: true } : s
            ),
          }
          savePersisted(updated)
          setSession(updated)
        }
        setTimeout(() => {
          if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
          if (sbSession) sandboxApi.destroy(sbSession.session_id).catch(() => {})
          try { terminalBindingRef.current?.() } catch {}
          terminalBindingRef.current = null
          xtermRef.current?.dispose()
          xtermRef.current = null
          fitAddonRef.current = null
          setSbSession(null)
          setSbCheckResult(null)
          setSbWsStatus('idle')
          setOpenScenario(null)
        }, 2000)
      } else {
        setSbFailedCheckAttempts((n) => {
          const next = n + 1
          toast().error(formatSandboxCheckFailureMessage(result, next))
          return next
        })
      }
    } catch {
      toast().error('Ошибка при проверке')
    } finally {
      setSbChecking(false)
    }
  }, [sbSession, openScenario, session, terminalTouched])

  // ── Открыть сценарий в встроенном терминале ──
  const handleOpenScenario = useCallback(async (sc: ProductionDayScenario) => {
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    if (sbSession) sandboxApi.destroy(sbSession.session_id).catch(() => {})
    try { terminalBindingRef.current?.() } catch {}
    terminalBindingRef.current = null
    xtermRef.current?.dispose()
    xtermRef.current = null
    fitAddonRef.current = null
    setSbSession(null)
    setSbCheckResult(null)
    setSbFailedCheckAttempts(0)
    setSbWsStatus('idle')
    setIsFullscreen(false)
    setOpenScenario(sc)
    await handleSbCreate(sc.id)
  }, [sbSession, handleSbCreate])

  const totalCount = session?.scenarios.length || 0
  const doneCount = (session?.scenarios || []).filter((s) => s.completed).length
  const isOutOfTime = session != null && !result && timeLeftSec <= 0

  // ─── Render: результат ───
  if (result) {
    const badge = ratingBadge(result.rating)
    return (
      <div className="max-w-3xl mx-auto">
        <div className="rounded-2xl landing-panel p-8 text-center">
          <div
            className="mx-auto h-16 w-16 rounded-full flex items-center justify-center mb-4 text-3xl"
            style={{ backgroundColor: 'var(--icon-accent-soft)', color: 'var(--icon-accent)' }}
          >
            🏁
          </div>
          <h2 className="card-title text-2xl mb-2">{result.message}</h2>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl landing-panel p-4">
              <div className="text-2xl font-bold text-[var(--text-primary)]">{result.score}%</div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">Счёт</div>
            </div>
            <div className="rounded-xl landing-panel p-4">
              <div className="text-2xl font-bold text-[#a1a1aa]">+{result.xp_earned}</div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">XP</div>
            </div>
            <div className="rounded-xl landing-panel p-4">
              <div className="text-2xl font-bold text-[var(--text-primary)]">
                {result.time_spent_minutes}м
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">Время</div>
            </div>
            <div className="rounded-xl landing-panel p-4">
              <div
                className={`inline-flex items-center justify-center px-3 py-1 rounded-lg text-sm font-bold uppercase tracking-wider border ${badge.bg} ${badge.text} ${badge.border}`}
              >
                {result.rating}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">Рейтинг</div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/learning" className="landing-btn rounded-xl px-5 py-2.5 text-sm font-semibold">
              ← На главную
            </Link>
            <button
              type="button"
              onClick={() => {
                setResult(null)
              }}
              className="landing-btn rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              Начать ещё один день
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ─── Render: нет активной сессии ───
  if (!session) {
    return (
      <div className="max-w-5xl mx-auto">
        {/* Hero-объявление */}
        <div className="relative overflow-hidden rounded-3xl landing-panel p-8 sm:p-12 mb-6">
          {/* Декоративное свечение */}
          <div className="pointer-events-none absolute -top-32 -right-32 h-80 w-80 rounded-full opacity-[0.12] blur-3xl bg-[#a1a1aa]" />
          <div className="pointer-events-none absolute -bottom-32 -left-24 h-72 w-72 rounded-full opacity-[0.08] blur-3xl bg-[#a1a1aa]" />

          <div className="relative">
            {/* Бейдж сверху */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border bg-[#27272a] border-[#27272a] text-[#d4d4d8] mb-6">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#a1a1aa] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#a1a1aa]" />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.15em]">LIVE INCIDENT MODE</span>
            </div>

            {/* Заголовок-афиша */}
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-[1.05] tracking-tight mb-4">
              <span className="text-[var(--text-primary)]">Готов к </span>
              <span className="bg-gradient-to-r from-[#fafafa] via-[#d4d4d8] to-[#a1a1aa] bg-clip-text text-transparent">
                боевому дежурству
              </span>
              <span className="text-[var(--text-primary)]">?</span>
            </h2>

            <p className="text-lg sm:text-xl text-[var(--text-secondary)] max-w-2xl leading-relaxed mb-8">
              Симуляция настоящего рабочего дня DevOps-инженера. Восстанови максимум сервисов до того,
              как закончится время — и получи рейтинг от Junior до Senior.
            </p>

            {/* Чипы характеристик */}
            <div className="grid grid-cols-3 gap-3 mb-8 max-w-2xl">
              <div className="rounded-2xl border p-4 text-center" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}>
                <div className="forge-num forge-num--lg text-[#a1a1aa] leading-none mb-1">8</div>
                <div className="forge-filter-label">инцидентов</div>
              </div>
              <div className="rounded-2xl border p-4 text-center" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}>
                <div className="forge-num forge-num--lg text-[#a1a1aa] leading-none mb-1">60</div>
                <div className="forge-filter-label">минут</div>
              </div>
              <div className="rounded-2xl border p-4 text-center" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}>
                <div className="text-3xl sm:text-4xl font-black bg-gradient-to-br from-[#fafafa] to-[#a1a1aa] bg-clip-text text-transparent leading-none mb-1">+XP</div>
                <div className="forge-filter-label">за инцидент</div>
              </div>
            </div>

            {/* CTA */}
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleStart}
                disabled={starting}
                className="group relative inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full px-8 py-4 text-base font-bold text-white shadow-[0_10px_36px_-8px_rgba(0,0,0,0.5)] ring-1 ring-white/15 transition-all duration-300 hover:shadow-[0_14px_44px_-6px_rgba(0,0,0,0.65)] hover:ring-white/30 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
                style={{ background: 'var(--btn-gradient)' }}
              >
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/15 to-white/15 opacity-0 transition-opacity group-hover:opacity-100" />
                {starting ? (
                  <svg className="relative h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                ) : (
                  <span className="relative text-xl">🚨</span>
                )}
                <span className="relative">{starting ? 'Запуск...' : 'Начать рабочий день'}</span>
              </button>
              <Link to="/learning" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                Не сейчас
              </Link>
            </div>
          </div>
        </div>

        {/* Правила */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl landing-panel p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#27272a] text-[#a1a1aa] mb-3">
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.59 14.37a6 6 0 01-5.84 7.38v-4.8m5.84-2.58a14.98 14.98 0 006.16-12.12A14.98 14.98 0 009.631 8.41m5.96 5.96a14.926 14.926 0 01-5.841 2.58m-.119-8.54a6 6 0 00-7.381 5.84h4.8m2.581-5.84a14.927 14.927 0 00-2.58 5.84m2.699 2.7c-.103.021-.207.041-.311.06a15.09 15.09 0 01-2.448-2.448 14.9 14.9 0 01.06-.312m-2.24 2.39a4.493 4.493 0 00-1.757 4.306 4.493 4.493 0 004.306-1.758M16.5 9a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" />
              </svg>
            </div>
            <h3 className="font-bold text-[var(--text-primary)] mb-1 text-sm">Открой инцидент</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Каждая поломка открывается в Chaos-песочнице с уже выбранным сценарием.
            </p>
          </div>
          <div className="rounded-2xl landing-panel p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#27272a] text-[#a1a1aa] mb-3">
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="font-bold text-[var(--text-primary)] mb-1 text-sm">Почини и проверь</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Прошёл check.sh — инцидент закроется автоматически и пойдёт в зачёт.
            </p>
          </div>
          <div className="rounded-2xl landing-panel p-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#27272a] text-[#a1a1aa] mb-3">
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
              </svg>
            </div>
            <h3 className="font-bold text-[var(--text-primary)] mb-1 text-sm">Получи рейтинг</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Junior / Middle / Senior по итогам. Чем больше сценариев — тем выше ранг.
            </p>
          </div>
        </div>
      </div>
    )
  }

  // ─── Render: активная сессия ───
  const timerLow = timeLeftSec <= 300 // <= 5 минут
  const timerWarn = timeLeftSec <= 900 && timeLeftSec > 300 // 5-15 минут
  const timerColor = timerLow ? 'text-[#a1a1aa]' : timerWarn ? 'text-[#a1a1aa]' : 'text-[var(--text-primary)]'
  const totalSec = (session.time_limit_minutes || 60) * 60
  const usedPct = Math.min(100, Math.max(0, ((totalSec - timeLeftSec) / totalSec) * 100))

  // ─── Render: встроенный терминал (тот же UI что в Chaos/Lab) ───
  if (openScenario) {
    const termBg = '#0d0d14'
    const wsColorClass = sbWsStatus === 'connected' ? 'bg-[#a1a1aa]' : sbWsStatus === 'connecting' ? 'bg-[#a1a1aa] animate-pulse' : sbWsStatus === 'error' ? 'bg-[#a1a1aa]' : 'bg-[#71717a]'
    const wsLabelText = sbWsStatus === 'connected' ? 'Подключено' : sbWsStatus === 'connecting' ? 'Подключение...' : sbWsStatus === 'disconnected' ? 'Отключено' : sbWsStatus === 'error' ? 'Ошибка подключения' : 'Нет активной сессии'
    const btnCheckCls = 'inline-flex items-center justify-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.06] font-semibold text-[var(--text-primary)] transition-all duration-200 hover:border-white/22 hover:bg-white/[0.11] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45'
    const btnCloseCls = 'group relative inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-full border border-[#27272a] bg-[#a1a1aa]/10 font-semibold text-[#a1a1aa] transition-all duration-200 hover:border-[#27272a] hover:bg-[#a1a1aa]/15 active:scale-[0.98]'
    return (
      <div className={isFullscreen ? 'fixed inset-0 z-[9999] bg-[#0d0d14] flex flex-col' : 'w-full max-w-full mx-auto h-[calc(100vh-200px)] min-h-[500px] overflow-hidden'}>
        <div className="flex flex-col gap-3 h-full overflow-hidden">
          <div className="flex flex-col flex-1 rounded-2xl landing-panel overflow-hidden">
            {/* Top bar */}
            <div className="flex items-center justify-between gap-3 px-4 py-2 border-b" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg-strong)' }}>
              <div className="flex items-center gap-3">
                <span className={`w-2.5 h-2.5 rounded-full ${wsColorClass}`} />
                <span className="text-xs text-[var(--text-secondary)]">{wsLabelText}</span>
                <span className={`forge-timer ${timerColor}`}>
                  {formatTime(timeLeftSec)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setIsFullscreen(v => !v)} className={`${btnCheckCls} px-2 py-2`} title={isFullscreen ? 'Свернуть (Esc)' : 'На весь экран'}>
                  {isFullscreen
                    ? <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 15v4.5M9 15H4.5M15 9h4.5M15 9V4.5M15 15h4.5M15 15v4.5" /></svg>
                    : <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" /></svg>
                  }
                </button>
                <button type="button" onClick={handleSbCheck} disabled={sbChecking || !sbSession || sbWsStatus !== 'connected' || !terminalTouched} title={!terminalTouched ? SANDBOX_CHECK_NEED_INPUT_MSG : undefined} className={`${btnCheckCls} px-3.5 py-2 text-xs`}>
                  {sbChecking ? 'Проверка...' : 'Проверить решение'}
                </button>
                <button type="button" onClick={handleSbClose} className={`${btnCloseCls} px-3.5 py-2 text-xs`}>
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 to-white/5 opacity-0 transition-opacity group-hover:opacity-100" />
                  <svg className="relative h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                  <span className="relative">Завершить</span>
                </button>
              </div>
            </div>

            {/* Сворачиваемое описание сценария */}
            <div className="border-b" style={{ borderColor: 'var(--glass-border)' }}>
              <button type="button" onClick={() => setTaskCollapsed((v) => !v)} className="w-full flex items-center justify-between gap-3 px-5 py-3 hover:bg-white/[0.03] transition-colors" style={{ backgroundColor: 'var(--glass-bg)' }}>
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#27272a]">
                    <svg className="h-3.5 w-3.5 text-[#a1a1aa]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                    </svg>
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{openScenario.title}</h3>
                </div>
                <svg className={`w-4 h-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${taskCollapsed ? '' : 'rotate-180'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {!taskCollapsed && openScenario.description && (
                <div className="px-5 pb-4" style={{ backgroundColor: 'var(--glass-bg)' }}>
                  <div className="rounded-xl border p-4 max-h-[180px] overflow-y-auto custom-scrollbar" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'rgba(0,0,0,0.15)' }}>
                    <div className="flex items-start gap-3">
                      <svg className="w-4 h-4 mt-0.5 shrink-0 text-[#a1a1aa] opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                      </svg>
                      <TaskDescription
                        text={openScenario.description || ''}
                        fallbackTitle={openScenario.title}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Терминал */}
            {sbCreating ? (
              <div className="flex-1 flex items-center justify-center gap-3">
                <Spinner size="sm" />
                <span className="text-sm text-[var(--text-secondary)]">Запуск sandbox...</span>
              </div>
            ) : (
              <div className="relative flex min-h-0 flex-1 cursor-text flex-col" onClick={() => xtermRef.current?.focus()}>
                <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/30 to-transparent" aria-hidden />
                <div className="relative z-10 flex h-full min-h-0 flex-1 flex-col p-2 sm:p-3">
                  <div
                    ref={xtermFrameRef}
                    className={`${SANDBOX_XTERM_FRAME_CLASS} rounded-xl border border-white/[0.09] shadow-[0_20px_56px_-14px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.05)] ring-1 ring-black/50`}
                    style={{ backgroundColor: termBg }}
                  >
                    <div ref={xtermContainerRef} className={SANDBOX_XTERM_HOST_CLASS} />
                  </div>
                </div>
              </div>
            )}

            {/* Bottom bar */}
            <div className="flex items-center justify-between px-4 py-2.5 border-t text-xs" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg-strong)' }}>
              <span className={`flex items-center gap-1.5 ${sbWsStatus === 'connected' ? 'text-[#a1a1aa]' : 'text-[var(--text-secondary)]'}`}>
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" /></svg>
                {sbWsStatus === 'connected' ? 'WS: CONNECTED' : sbWsStatus === 'connecting' ? 'WS: CONNECTING...' : 'WS: DISCONNECTED'}
              </span>
              <span className="text-[10px] text-[var(--text-secondary)] opacity-60 hidden sm:inline">
                Production Day · {doneCount}/{totalCount} инцидентов решено
              </span>
            </div>
          </div>

          {/* Результат проверки */}
          {sbCheckResult && (
            <SandboxCheckResultPanel
              result={sbCheckResult}
              failedAttempts={sbFailedCheckAttempts}
              variant="card"
              successLabel={`Инцидент решён! +${sbCheckResult.xp_earned} XP · Возвращаемся к списку...`}
              failedLabel="Проверка не прошла"
            />
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* Мягкое предупреждение — время вышло */}
      {isOutOfTime && (
        <div className="rounded-xl border border-[#27272a] bg-[#27272a] p-3 mb-4 flex items-center gap-3 text-[#d4d4d8]">
          <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <span className="text-sm font-medium">Рекомендованное время вышло, но вы можете продолжать. Главное — решить все проблемы.</span>
        </div>
      )}

      {/* Таймер + статистика */}
      <div className="rounded-2xl landing-panel p-5 mb-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="bg-[#27272a] text-[#a1a1aa] h-12 w-12 rounded-xl flex items-center justify-center shrink-0">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <div className="forge-filter-label mb-0.5">
                {isOutOfTime ? 'Прошло времени' : 'Осталось времени'}
              </div>
              <div className={`forge-num forge-num--xl ${timerColor}`}>
                {formatTime(timeLeftSec)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="forge-filter-label">Прогресс</div>
              <div className="text-2xl font-bold text-[var(--text-primary)]">
                {doneCount} <span className="text-base text-[var(--text-secondary)] font-normal">/ {totalCount}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleComplete}
              disabled={completing}
              className="landing-btn rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              {completing ? 'Завершение...' : 'Завершить день'}
            </button>
          </div>
        </div>

        {/* Полоска времени */}
        <div
          className="mt-4 h-2 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--track-bg)', border: '1px solid var(--track-border)' }}
        >
          <div
            className={`h-full transition-all duration-1000 ${
              timerLow ? 'bg-[#a1a1aa]' : timerWarn ? 'bg-[#a1a1aa]' : ''
            }`}
            style={
              timerLow || timerWarn
                ? { width: `${usedPct}%` }
                : { width: `${usedPct}%`, backgroundImage: 'linear-gradient(90deg, var(--chart-accent-1), var(--chart-accent-2))' }
            }
          />
        </div>
      </div>

      {/* Список инцидентов */}
      <h2 className="forge-section-heading mb-3">Инциденты</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {session.scenarios.map((sc: ProductionDayScenario, idx: number) => (
          <div
            key={sc.id}
            className={`rounded-2xl landing-panel p-4 transition-all ${
              sc.completed ? 'opacity-70' : ''
            }`}
          >
            <div className="flex items-start gap-3 mb-3">
              <div
                title={sc.completed ? 'Инцидент решён' : 'Решите в терминале и нажмите «Проверить»'}
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                  sc.completed
                    ? 'bg-[#27272a] border-[#3f3f46] text-[#d4d4d8]'
                    : 'border-white/15 text-transparent'
                }`}
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                    #{idx + 1}
                  </span>
                  {sc.completed && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#27272a] text-[#a1a1aa] border border-[#27272a]">
                      Готово
                    </span>
                  )}
                </div>
                <h3 className={`text-sm font-semibold leading-snug ${sc.completed ? 'line-through text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'}`}>
                  {sc.title}
                </h3>
                <div className="text-[11px] text-[var(--text-secondary)] opacity-70 mt-1 font-mono">
                  {sc.id}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleOpenScenario(sc)}
              className="block w-full text-center landing-btn rounded-lg px-3 py-2 text-xs font-semibold"
            >
              {sc.completed ? '✓ Решён · Открыть снова' : 'Открыть задание →'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
