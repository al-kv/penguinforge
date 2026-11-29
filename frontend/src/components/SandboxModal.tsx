import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Terminal as XTermTerminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import { useAuthStore } from '../store/authStore'
import { sandboxApi, pathsApi, type SandboxCreateResponse } from '../services/api'
import { toast } from '../store/toastStore'
import TaskDescription from './TaskDescription'
import { isMeaningfulTerminalInput, SANDBOX_CHECK_NEED_INPUT_MSG } from '../utils/sandboxTerminal'
import { bindSandboxTerminalInput } from '../utils/sandboxTerminalWs'
import {
  attachSandboxTerminalResize,
  fitSandboxTerminal,
  SANDBOX_XTERM_FRAME_CLASS,
  SANDBOX_XTERM_HOST_CLASS,
} from '../utils/sandboxXtermLayout'
import SandboxCheckResultPanel from './SandboxCheckResultPanel'
import { formatSandboxCheckFailureMessage, formatSandboxCheckSuccessMessage } from '../utils/sandboxCheck'
import TerminalThemePicker, { useAppXtermThemes } from './TerminalThemePicker'
import type { XtermThemeKey } from '../utils/xtermThemes'
import TutorPanel, { TutorToggle } from './TutorPanel'
import { getLastTerminalLine as readLastTerminalLine } from '../utils/sandboxTerminalText'

type ThemeKey = XtermThemeKey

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
type CheckResult = { success: boolean; output: string; xp_earned: number } | null


type Props = {
  type: 'lab' | 'chaos' | 'security' | 'rws'
  scenarioName: string
  scenarioTitle?: string
  scenarioDescription?: string
  pathSlug?: string
  /** Обновлять прогресс карьерного пути после check (Daily — false). */
  trackPathProgress?: boolean
  onClose: () => void
  onCheckSuccess?: (result: { success: boolean; output: string; xp_earned: number }) => void
  customData?: Record<string, unknown>
}

export default function SandboxModal({
  type,
  scenarioName,
  scenarioTitle,
  scenarioDescription,
  pathSlug,
  trackPathProgress = Boolean(pathSlug),
  onClose,
  onCheckSuccess,
  customData,
}: Props): React.ReactElement {

  const [activeSession, setActiveSession] = useState<SandboxCreateResponse | null>(null)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [destroying, setDestroying] = useState(false)
  const [checking, setChecking] = useState(false)
  const [checkResult, setCheckResult] = useState<CheckResult>(null)
  const [failedCheckAttempts, setFailedCheckAttempts] = useState(0)
  const [wsStatus, setWsStatus] = useState<WsStatus>('idle')
  const [terminalTheme, setTerminalTheme] = useState<ThemeKey>('classic')
  const terminalThemes = useAppXtermThemes()
  const [taskCollapsed, setTaskCollapsed] = useState(false)
  const [timeLeftSec, setTimeLeftSec] = useState(0)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [tutorOpen, setTutorOpen] = useState(false)
  const [terminalTouched, setTerminalTouched] = useState(false)
  const [loadingSeconds, setLoadingSeconds] = useState(0)

  const createdAtRef = useRef<number | null>(null)
  const totalDurationMsRef = useRef<number>(0)
  const wsRef = useRef<WebSocket | null>(null)
  const xtermContainerRef = useRef<HTMLDivElement>(null)
  const xtermFrameRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTermTerminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const terminalBindingRef = useRef<(() => void) | null>(null)
  const pendingWsRef = useRef<{ wsUrl: string; accessToken: string } | null>(null)
  const createKeyRef = useRef<string | null>(null)
  const customDataRef = useRef(customData)

  const decoder = useMemo(() => new TextDecoder('utf-8'), [])
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

  const xtermWriteln = useCallback((line: string) => { xtermRef.current?.writeln(line) }, [])
  const getLastTerminalLine = useCallback(() => readLastTerminalLine(xtermRef.current), [])

  
  // Таймер для текста загрузки
  useEffect(() => {
    if (!creating) {
      setLoadingSeconds(0)
      return
    }
    const interval = setInterval(() => {
      setLoadingSeconds(prev => prev + 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [creating])

  // Таймер
  useEffect(() => {
    if (!activeSession || createdAtRef.current === null || totalDurationMsRef.current <= 0) return
    const tick = () => {
      const now = Date.now()
      const elapsed = now - (createdAtRef.current ?? now)
      const remainingMs = Math.max(0, totalDurationMsRef.current - elapsed)
      setTimeLeftSec(Math.floor(remainingMs / 1000))
      if (remainingMs <= 0 && !sessionExpired) {
        setSessionExpired(true)
        try { terminalBindingRef.current?.() } catch { }
        terminalBindingRef.current = null
        xtermWriteln('\r\n[Сессия истекла. Закройте и откройте заново.]')
      }
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [activeSession, sessionExpired, xtermWriteln])

  // WebSocket
  const connectWs = useCallback((wsUrl: string, accessToken: string) => {
    terminalBindingRef.current?.()
    terminalBindingRef.current = null
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    setWsStatus('connecting')
    xtermWriteln('⏳ Подключение терминала...')
    try {
      const ws = new WebSocket(buildWsUrl(wsUrl, accessToken))
      ws.binaryType = 'arraybuffer'
      wsRef.current = ws
      ws.onopen = () => {
        setWsStatus('connected')
        xtermRef.current?.clear()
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
        setWsStatus('disconnected')
        terminalBindingRef.current?.()
        terminalBindingRef.current = null
        xtermWriteln(ev.wasClean ? '[Connection closed]' : `[Connection closed unexpectedly. Code: ${ev.code}]`)
        wsRef.current = null
      }
      ws.onerror = () => { setWsStatus('error'); xtermWriteln('[Connection error]') }
    } catch { setWsStatus('error'); xtermWriteln('[Failed to create WebSocket connection]') }
  }, [decoder, xtermWriteln])

  // XTerm инициализация
  useEffect(() => {
    if (!activeSession || creating || !xtermContainerRef.current || xtermRef.current) return
    const theme = terminalThemes[terminalTheme]?.theme || terminalThemes.classic.theme
    const term = new XTermTerminal({
      convertEol: false, cursorBlink: true, fontSize: 14, lineHeight: 1.22, letterSpacing: 0.2,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
      allowTransparency: false, theme,
    })
    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(xtermContainerRef.current)
    fitSandboxTerminal(fitAddon, term)
    term.focus()
    xtermRef.current = term
    fitAddonRef.current = fitAddon
    if (pendingWsRef.current) {
      const { wsUrl, accessToken } = pendingWsRef.current
      pendingWsRef.current = null
      connectWs(wsUrl, accessToken)
    }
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
      window.removeEventListener('resize', onResize)
      try { terminalBindingRef.current?.() } catch { }
      terminalBindingRef.current = null
      try { term.dispose() } catch { }
      xtermRef.current = null
      fitAddonRef.current = null
    }
  }, [activeSession, creating, connectWs])

  useEffect(() => {
    if (!activeSession || creating) return
    const frame = xtermFrameRef.current
    if (!frame) return
    const fit = () => {
      if (fitAddonRef.current) fitSandboxTerminal(fitAddonRef.current, xtermRef.current)
    }
    return attachSandboxTerminalResize(frame, fit)
  }, [activeSession, creating, checkResult, taskCollapsed, isFullscreen])

  useEffect(() => {
    if (!xtermRef.current) return
    xtermRef.current.options.theme = terminalThemes[terminalTheme]?.theme || terminalThemes.classic.theme
    try { const rows = xtermRef.current.rows; if (rows > 0) xtermRef.current.refresh(0, rows - 1) } catch { }
  }, [terminalTheme, terminalThemes])

  // Авто-создание при монтировании (один раз на type+scenario)
  useEffect(() => {
    const createKey = `${type}:${scenarioName}`
    if (createKeyRef.current === createKey) return
    createKeyRef.current = createKey

    let cancelled = false
    setFailedCheckAttempts(0)
    setCheckResult(null)
    const create = async () => {
      setCreating(true)
      setTerminalTouched(false)
      try {
        let data: SandboxCreateResponse | null = null
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            if (attempt > 1) { await sleep(2000 * attempt) }
            data = await sandboxApi.create(type, scenarioName, { customData: customDataRef.current })
            break
          } catch (err: any) {
            const msg = err?.response?.data?.error || err?.response?.data?.message || ''
            if (!(typeof msg === 'string' && msg.toLowerCase().includes('pod did not become ready')) || attempt === 3) throw err
          }
        }
        if (!data || cancelled) return
        const clientNow = Date.now()
        let durationMs: number
        try {
          const exp = new Date(data.expires_at).getTime()
          durationMs = isNaN(exp) ? 60 * 60 * 1000 : exp - clientNow
          if (durationMs <= 0 || durationMs > 24 * 60 * 60 * 1000) durationMs = 60 * 60 * 1000
        } catch {
          durationMs = 60 * 60 * 1000
        }
        createdAtRef.current = clientNow
        totalDurationMsRef.current = durationMs
        if (data.ws_url) {
          try {
            const wsToken = await sandboxApi.getWsToken(data.session_id)
            pendingWsRef.current = { wsUrl: data.ws_url, accessToken: wsToken }
          } catch (err) {
            console.error('[SandboxModal] Failed to get ws token:', err)
            toast().error('Не удалось получить токен для терминала. Войдите заново.')
            setCreateError('Не удалось подключить терминал: WS-токен недоступен')
            return
          }
        }
        setActiveSession(data)
        setSessionExpired(false)
        setTimeLeftSec(Math.floor(durationMs / 1000))
      } catch (err: any) {
        if (cancelled) return
        const status: number | undefined = err?.response?.status
        const rawMsg: string = err?.response?.data?.error || err?.response?.data?.message || ''
        const lower = rawMsg.toLowerCase()

        let msg = 'Не удалось создать песочницу. Попробуйте ещё раз через минуту.'

        if (status === 401) {
          msg = 'Сессия истекла. Войдите заново.'
        } else if (status === 403) {
          msg = 'Доступ к песочнице запрещён. Проверьте авторизацию.'
        } else if (status === 404) {
          msg = 'Этот сценарий не найден на сервере.'
        } else if (status === 429) {
          msg = 'У вас уже 3 активные песочницы. Нажмите «Завершить» в открытом терминале или подождите до 60 минут.'
        } else if (status === 503) {
          msg = 'Сервер перегружен, все места заняты. Попробуйте через 2–3 минуты.'
        } else if (status === 500) {
          if (lower.includes('exceeded quota') || lower.includes('quota')) {
            msg = 'Все места на сервере заняты. Попробуйте через 2–3 минуты.'
          } else if (lower.includes('did not become ready')) {
            msg = 'Песочница не успела запуститься. Попробуйте ещё раз через минуту.'
          } else {
            msg = 'Временная ошибка сервера. Попробуйте ещё раз через минуту.'
          }
        }
        toast().error(msg)
        setCreateError(msg)
      } finally {
        if (!cancelled) setCreating(false)
      }
    }
    create()
    return () => { cancelled = true }
  }, [type, scenarioName])

  // Очистка при закрытии
  useEffect(() => {
    return () => {
      if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
      if (activeSession?.session_id) sandboxApi.destroy(activeSession.session_id).catch(() => {})
    }
  }, [activeSession])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isFullscreen])

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (fitAddonRef.current) fitSandboxTerminal(fitAddonRef.current, xtermRef.current)
      } catch {
        /* ignore */
      }
    }, 80)
    return () => clearTimeout(t)
  }, [isFullscreen, checkResult, taskCollapsed])

  const handleDestroy = async () => {
    if (!activeSession) return
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    setWsStatus('disconnected')
    setDestroying(true)
    try { await sandboxApi.destroy(activeSession.session_id); toast().success('Сессия завершена') }
    catch { toast().error('Не удалось завершить сессию') }
    finally {
      setActiveSession(null); setTutorOpen(false); setCheckResult(null); setFailedCheckAttempts(0); setSessionExpired(false); setTimeLeftSec(0)
      setDestroying(false); createdAtRef.current = null; totalDurationMsRef.current = 0
      onClose()
    }
  }

  const handleCheck = async () => {
    if (!activeSession) return
    if (!terminalTouched) {
      toast().error(SANDBOX_CHECK_NEED_INPUT_MSG)
      return
    }
    setChecking(true); setCheckResult(null)
    try {
      const result = await sandboxApi.check(activeSession.session_id)
      setCheckResult(result)
      if (result.success) {
        setFailedCheckAttempts(0)
        toast().success(formatSandboxCheckSuccessMessage(result))
        if (trackPathProgress && pathSlug && type !== 'security' && type !== 'rws') {
          try {
            await pathsApi.updateProgress(type, scenarioName, pathSlug)
          } catch (err) {
            console.warn(`[SandboxModal] Failed to update progress for ${type}:`, err)
            toast().error('Задание выполнено, но прогресс пути не обновился. Обновите страницу.')
          }
        }
        // Обновляем профиль пользователя (XP в шапке)
        useAuthStore.getState().refreshMe?.().catch(() => {})
        if (onCheckSuccess) {
          await onCheckSuccess(result)
        }
      } else {
        setFailedCheckAttempts((n) => {
          const next = n + 1
          toast().error(formatSandboxCheckFailureMessage(result, next))
          return next
        })
      }
    } catch { toast().error('Ошибка при проверке') }
    finally { setChecking(false) }
  }

  const termBg = (terminalThemes[terminalTheme]?.theme || terminalThemes.classic.theme).background as string
  const wsColor = wsStatus === 'connected' ? 'bg-[var(--status-ok)]' : wsStatus === 'connecting' ? 'bg-[var(--status-warn)] animate-pulse' : wsStatus === 'error' ? 'bg-[var(--status-error)]' : 'bg-[#71717a]'
  const accentColor = type === 'chaos' ? 'text-[var(--accent-orange)]' : type === 'security' ? 'text-[var(--status-ok)]' : 'text-[var(--icon-accent)]'
  const accentBg = type === 'chaos' ? 'bg-[var(--accent-orange-soft)]' : type === 'security' ? 'bg-[var(--accent-green-soft)]' : 'bg-[var(--icon-accent-soft)]'

  const btnCheckClass = 'inline-flex items-center justify-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.06] font-semibold text-[var(--text-primary)] transition-all duration-200 hover:border-white/22 hover:bg-white/[0.11] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45'

  const markup = (
    <div className={isFullscreen ? 'fixed inset-0 z-50 flex flex-col bg-[var(--page-bg)]' : 'w-full max-w-6xl mx-auto h-[calc(100vh-320px)] min-h-[450px] rounded-2xl overflow-hidden landing-panel flex flex-col'}>
      {/* Шапка */}
      <div className="sandbox-terminal-toolbar shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${accentBg} shrink-0`}>
            {type === 'chaos' ? (
              <svg className={`h-4 w-4 ${accentColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
              </svg>
            ) : type === 'security' ? (
              <svg className={`h-4 w-4 ${accentColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
              </svg>
            ) : (
              <svg className={`h-4 w-4 ${accentColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5M14.25 3.104c.251.023.501.05.75.082" />
              </svg>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[var(--text-primary)] truncate">{scenarioTitle || scenarioName}</div>
            <div className={`text-[10px] font-semibold uppercase tracking-wider ${accentColor} opacity-70`}>{type === 'chaos' ? 'CHAOS' : type === 'security' ? 'SECURITY' : 'LAB'}</div>
          </div>
          {activeSession && (
            <div className="flex items-center gap-2 ml-2">
              <span className={`w-2 h-2 rounded-full ${wsColor}`} />
              {!sessionExpired && timeLeftSec > 0 && (
                <span className={`forge-timer ${timeLeftSec <= 300 ? 'text-[var(--status-error)]' : timeLeftSec <= 900 ? 'text-[var(--status-warn)]' : 'text-[var(--status-ok)]'}`}>
                  {Math.floor(timeLeftSec / 60).toString().padStart(2, '0')}:{(timeLeftSec % 60).toString().padStart(2, '0')}
                </span>
              )}
              {sessionExpired && <span className="text-xs font-bold text-[var(--status-error)]">Истекло</span>}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeSession && (
            <>
              <TutorToggle
                isOpen={tutorOpen}
                onClick={() => setTutorOpen((v) => !v)}
                disabled={wsStatus !== 'connected'}
              />
              <button
                type="button"
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="h-8 w-8 rounded-lg hover:bg-white/[0.06] transition-colors flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] mr-1"
                title={isFullscreen ? 'Свернуть (Esc)' : 'На весь экран'}
              >
                {isFullscreen ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3 3M15 9V4.5M15 9h4.5M15 9l6-6M9 15v4.5M9 15H4.5M9 15l-6 6M15 15v4.5M15 15h4.5M15 15l6 6" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                onClick={handleCheck}
                disabled={checking || wsStatus !== 'connected' || !terminalTouched}
                title={!terminalTouched ? SANDBOX_CHECK_NEED_INPUT_MSG : undefined}
                className={`${btnCheckClass} px-3.5 py-1.5 text-xs`}
              >
                {checking ? (
                  <svg className="h-3 w-3 animate-spin mr-1" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={4} /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                ) : (
                  <svg className="h-3.5 w-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
                )}
                <span>Проверить</span>
              </button>
              <button
                type="button"
                onClick={handleDestroy}
                disabled={destroying}
                className="forge-btn-secondary !text-xs !py-1.5 !px-3.5 !text-[var(--status-error)] !border-[var(--status-error)]/40"
              >
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 to-white/5 opacity-0 transition-opacity group-hover:opacity-100" />
                {destroying ? (
                  <svg className="h-3 w-3 animate-spin mr-1" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={4} /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                ) : (
                  <svg className="h-3.5 w-3.5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                )}
                <span>Завершить</span>
              </button>
            </>
          )}
          {!activeSession && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[var(--text-secondary)] transition-all hover:bg-white/[0.08] hover:text-[var(--text-primary)]"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Загрузка */}
      {creating && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <svg className="h-8 w-8 animate-spin text-[var(--icon-accent)]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="text-sm text-[var(--text-secondary)]">
            Создаём песочницу для <span className="font-semibold text-[var(--text-primary)]">{scenarioTitle || scenarioName}</span>...
          </p>
                  <p className="text-xs text-[var(--text-secondary)] opacity-50">
                    {loadingSeconds < 10
                      ? 'Выделяем ресурсы на сервере...'
                      : loadingSeconds < 30
                        ? 'Готовим контейнер (обычно 10–30 секунд)...'
                        : 'Это занимает чуть больше времени, чем обычно. Пожалуйста, не закрывайте страницу.'}
                  </p>
                </div>
              )}

      {/* Ошибка создания */}
      {!creating && !activeSession && createError && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6">
          <div className="w-12 h-12 rounded-full bg-[#a1a1aa]/15 flex items-center justify-center">
            <svg className="w-6 h-6 text-[#a1a1aa]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">Не удалось создать песочницу</p>
            <p className="text-xs text-[var(--text-secondary)] opacity-70 max-w-sm">{createError}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold border border-white/10 text-[var(--text-secondary)] hover:bg-white/[0.06] transition-all"
          >
            Закрыть
          </button>
        </div>
      )}

      {/* Терминал */}
      {activeSession && !creating && (
        <div className="relative flex flex-1 flex-col min-h-0 overflow-hidden">
          <div className="flex flex-1 min-h-0 min-w-0">
            <div className="flex flex-col flex-1 min-w-0 min-h-0">
          {/* Описание сценария */}
          <div className="border-b shrink-0" style={{ borderColor: 'var(--glass-border)' }}>
            <button
              type="button"
              onClick={() => setTaskCollapsed((v) => !v)}
              className="w-full flex items-center justify-between gap-3 px-4 py-2 hover:bg-white/[0.02] transition-colors text-left"
              style={{ backgroundColor: 'var(--glass-bg)' }}
            >
              <span className="text-xs text-[var(--text-secondary)]">Задание</span>
              <svg className={`w-3.5 h-3.5 text-[var(--text-secondary)] transition-transform ${taskCollapsed ? '' : 'rotate-180'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {!taskCollapsed && (
              <div className="px-4 pb-3 text-sm text-[var(--text-secondary)] max-h-[180px] overflow-y-auto custom-scrollbar" style={{ backgroundColor: 'var(--glass-bg)' }}>
                <TaskDescription
                  text={scenarioDescription || ''}
                  fallbackTitle={scenarioTitle || scenarioName}
                />
              </div>
            )}
          </div>

          {/* XTerm */}
          <div className="relative flex flex-1 min-h-0 cursor-text flex-col" onClick={() => xtermRef.current?.focus()}>
            <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/30 to-transparent" aria-hidden />
            <div className="relative z-10 flex h-full min-h-0 flex-1 flex-col p-2 sm:p-3">
              <div
                ref={xtermFrameRef}
                className={`${SANDBOX_XTERM_FRAME_CLASS}`}
                style={{ backgroundColor: termBg }}
              >
                <div ref={xtermContainerRef} className={SANDBOX_XTERM_HOST_CLASS} />
              </div>
            </div>
          </div>

          {/* Нижняя панель */}
          <div className="sandbox-terminal-footer text-xs shrink-0">
            <span className={`flex items-center gap-1.5 ${wsStatus === 'connected' ? 'text-[var(--status-ok)]' : 'text-[var(--text-secondary)]'}`}>
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" /></svg>
              {wsStatus === 'connected' ? 'WS: CONNECTED' : wsStatus === 'connecting' ? 'WS: CONNECTING...' : 'WS: DISCONNECTED'}
            </span>
            <TerminalThemePicker value={terminalTheme} onChange={setTerminalTheme} label="Тема:" />
          </div>
            </div>

            <TutorPanel
              sessionId={activeSession.session_id}
              isOpen={tutorOpen}
              onOpenChange={setTutorOpen}
              getLastTerminalLine={getLastTerminalLine}
              checkPassed={checkResult?.success === true}
            />
          </div>
        </div>
      )}

      {/* Результат проверки */}
      {checkResult && (
        <SandboxCheckResultPanel result={checkResult} failedAttempts={failedCheckAttempts} variant="bar" />
      )}
    </div>
  )

  return markup
}
