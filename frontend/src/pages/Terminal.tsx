import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Terminal as XTermTerminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import { toast } from '../store/toastStore'
import { investigationsApi, sandboxApi, type InvestigationCompleteResponse, type SandboxCreateResponse, getApiBaseUrl } from '../services/api'
import { bindSandboxTerminalInput } from '../utils/sandboxTerminalWs'
import { SANDBOX_CHECK_NEED_INPUT_MSG } from '../utils/sandboxTerminal'
import {
  attachSandboxTerminalResize,
  fitSandboxTerminal,
  SANDBOX_XTERM_FRAME_CLASS,
  SANDBOX_XTERM_HOST_CLASS,
} from '../utils/sandboxXtermLayout'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import { type XtermThemeKey } from '../utils/xtermThemes'
import TerminalThemePicker, { useAppXtermThemes } from '../components/TerminalThemePicker'
import TutorPanel, { TutorToggle } from '../components/TutorPanel'
import TaskDescription from '../components/TaskDescription'
import { getTutorHintContext } from '../utils/sandboxTerminalText'

/** Добавляет JWT в query согласно контракту бэкенда */
function buildSandboxWsUrl(wsUrl: string, accessToken: string): string {
  try {
    const url = new URL(wsUrl)
    url.searchParams.set('token', accessToken)
    return url.toString()
  } catch {
    const sep = wsUrl.includes('?') ? '&' : '?'
    return `${wsUrl}${sep}token=${encodeURIComponent(accessToken)}`
  }
}

function resolveSandboxSessionTiming(
  expiresAtRaw: string | undefined,
  clientNow = Date.now(),
): { durationMs: number; expiresAt: string } {
  const fallbackMs = 60 * 60 * 1000
  let expiresTimestamp: number
  try {
    expiresTimestamp = new Date(expiresAtRaw || new Date(clientNow + fallbackMs).toISOString()).getTime()
    if (Number.isNaN(expiresTimestamp)) throw new Error('Invalid expires_at')
  } catch {
    expiresTimestamp = clientNow + fallbackMs
  }

  let durationMs = expiresTimestamp - clientNow
  if (durationMs <= 0 || durationMs > 24 * 60 * 60 * 1000) {
    durationMs = fallbackMs
    expiresTimestamp = clientNow + fallbackMs
  }

  return { durationMs, expiresAt: new Date(expiresTimestamp).toISOString() }
}

function isTechnicalShellOutput(text: string): boolean {
  const s = text.trim().toLowerCase()
  if (!s) return true
  return (
    /^(bash|sh|zsh|\/bin\/)/.test(s) ||
    s.includes('no such file or directory') ||
    s.includes('command not found') ||
    s.includes('permission denied') ||
    /\/tmp\//.test(s) ||
    /^line \d+:/.test(s)
  )
}

function investigationPassed(result: InvestigationCompleteResponse): boolean {
  if (result.passed === true || result.success === true) return true
  if (typeof result.points === 'number' && result.points > 0) return true
  if (typeof result.score === 'number' && result.score > 0) return true
  if (typeof result.xp_earned === 'number' && result.xp_earned > 0) return true
  return false
}

function investigationResultTitle(result: InvestigationCompleteResponse): string {
  return investigationPassed(result) ? 'Расследование пройдено!' : 'Задание не выполнено'
}

function investigationResultMessage(result: InvestigationCompleteResponse): string {
  const apiMessage = result.message?.trim()
  if (apiMessage && !isTechnicalShellOutput(apiMessage)) {
    const normalized = apiMessage.toLowerCase()
    if (normalized === 'расследование завершено!' && !investigationPassed(result)) {
      return 'Попытка засчитана, но условия задания не выполнены. Разберите симптомы в терминале, нажмите «Проверить» и завершите снова.'
    }
    return apiMessage
  }
  if (investigationPassed(result)) {
    return 'Отличная работа — инцидент разобран, очки засчитаны.'
  }
  return 'Попытка засчитана, но условия задания не выполнены. Попробуйте снова: найдите причину в терминале и нажмите «Проверить» перед завершением.'
}

type TerminalThemeKey = XtermThemeKey

type WsStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error'

export default function Terminal(): React.ReactElement {
  const { t } = useTranslation()
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const terminalThemes = useAppXtermThemes()

  // ── Состояния ──
  const [activeSession, setActiveSession] = useState<SandboxCreateResponse | null>(null)
  const [creating, setCreating] = useState(false)
  const [destroying, setDestroying] = useState(false)
  const [wsStatus, setWsStatus] = useState<WsStatus>('idle')
  const [terminalTheme, setTerminalTheme] = useState<TerminalThemeKey>('classic')
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null)
  const [timeLeftSec, setTimeLeftSec] = useState(0)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [tutorOpen, setTutorOpen] = useState(false)
  const [investigationResult, setInvestigationResult] = useState<InvestigationCompleteResponse | null>(null)
  const [investigationTask, setInvestigationTask] = useState<string>('')
  const [investigationTaskCollapsed, setInvestigationTaskCollapsed] = useState(false)
  const [investigationChecking, setInvestigationChecking] = useState(false)
  const [investigationCheckPassed, setInvestigationCheckPassed] = useState(false)
  const [terminalTouched, setTerminalTouched] = useState(false)

  const wsRef = useRef<WebSocket | null>(null)
  const xtermContainerRef = useRef<HTMLDivElement>(null)
  const xtermFrameRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTermTerminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const terminalBindingRef = useRef<(() => void) | null>(null)

  // Для корректного таймера (не зависит от системного времени клиента)
  const createdAtRef = useRef<number | null>(null)       // момент создания сессии (клиентское время)
  const totalDurationMsRef = useRef<number>(0)           // общая длительность сессии в мс

  const decoder = useMemo(() => new TextDecoder('utf-8'), [])

  const xtermWriteln = useCallback((line: string) => { xtermRef.current?.writeln(line) }, [])

  const mode = String(searchParams.get('mode') || '').trim().toLowerCase()
  const questId = String(searchParams.get('quest_id') || '').trim()
  const questTitle = String(searchParams.get('quest_title') || '').trim()
  const externalWsUrl = String(searchParams.get('ws_url') || '').trim()
  const externalSessionId = String(searchParams.get('session_id') || '').trim()
  const externalExpiresAt = String(searchParams.get('expires_at') || '').trim()
  const weakMode = searchParams.get('weak') === '1'
  const rwsMode = searchParams.get('rws') === '1'
  const rwsScenario = String(searchParams.get('rws_scenario') || '').trim()
  const isInvestigation = mode === 'investigation' && Boolean(externalWsUrl) && Boolean(externalSessionId) && Boolean(questId)

  const getTutorContext = useCallback(() => {
    const fallback = isInvestigation
      ? [questTitle, investigationTask.trim()].filter(Boolean).join('\n')
      : ''
    const context = getTutorHintContext(xtermRef.current, fallback)
    if (!isInvestigation || !context || context !== fallback) return context
    return `Задание расследования:\n${context}`
  }, [isInvestigation, questTitle, investigationTask])

  // ── WebSocket ──
  const connectWs = useCallback((wsUrl: string, accessToken: string) => {
    terminalBindingRef.current?.()
    terminalBindingRef.current = null
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    const fullUrl = buildSandboxWsUrl(wsUrl, accessToken)
    setWsStatus('connecting')
    xtermWriteln('⏳ Подключение терминала...')
    try {
      const ws = new WebSocket(fullUrl)
      ws.binaryType = 'arraybuffer'
      wsRef.current = ws
      ws.onopen = () => {
        setWsStatus('connected')
        if (xtermRef.current) {
          ws.send(JSON.stringify({ type: "resize", cols: xtermRef.current.cols, rows: xtermRef.current.rows }));
        }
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
      ws.onclose = (event) => {
        setWsStatus('disconnected')
        try { terminalBindingRef.current?.() } catch { /* игнорируем */ }
        terminalBindingRef.current = null
        xtermWriteln(event.wasClean ? '[Connection closed]' : `[Connection closed unexpectedly. Code: ${event.code}]`)
        wsRef.current = null
      }
      ws.onerror = () => { setWsStatus('error'); xtermWriteln('[Connection error]') }
    } catch { setWsStatus('error'); xtermWriteln('[Failed to create WebSocket connection]') }
  }, [decoder, xtermWriteln])

  // ── Подключение к сессии квеста (investigations/start) ──
  useEffect(() => {
    if (!isInvestigation) return
    if (activeSession) return

    let cancelled = false

    ;(async () => {
      let wsToken: string
      try {
        wsToken = await sandboxApi.getWsToken(externalSessionId)
      } catch (err) {
        if (cancelled) return
        console.error('[Terminal] Failed to get ws token for investigation:', err)
        toast().error('Нужна авторизация. Войдите в аккаунт и попробуйте снова.')
        return
      }
      if (cancelled) return

      const expiresAtRaw = externalExpiresAt || new Date(Date.now() + 60 * 60 * 1000).toISOString()
      const clientNow = Date.now()
      const { durationMs, expiresAt } = resolveSandboxSessionTiming(expiresAtRaw, clientNow)

      createdAtRef.current = clientNow
      totalDurationMsRef.current = durationMs
      setTimeLeftSec(Math.floor(durationMs / 1000))
      setSessionExpired(false)
      setTerminalTouched(false)
      setInvestigationCheckPassed(false)
      setSessionExpiresAt(expiresAt)
      setActiveSession({
        session_id: externalSessionId,
        ws_url: externalWsUrl,
        status: 'success',
        message: 'Investigation session',
        expires_at: expiresAt,
      })

      connectWs(externalWsUrl, wsToken)
    })()

    return () => { cancelled = true }
  }, [isInvestigation, activeSession, externalSessionId, externalWsUrl, externalExpiresAt, connectWs])

  useEffect(() => {
    if (!isInvestigation || !questId) {
      setInvestigationTask('')
      return
    }
    let cancelled = false
    investigationsApi
      .get(questId)
      .then((quest) => {
        if (cancelled) return
        const text = String(quest?.description || quest?.story || '').trim()
        setInvestigationTask(text)
      })
      .catch(() => {
        if (!cancelled) setInvestigationTask('')
      })
    return () => {
      cancelled = true
    }
  }, [isInvestigation, questId])

  // ── Таймер сессии (исправленный, без зависимости от абсолютного времени) ──
  useEffect(() => {
    if (!activeSession || createdAtRef.current === null || totalDurationMsRef.current <= 0) return

    const tick = () => {
      const now = Date.now()
      const elapsed = now - (createdAtRef.current ?? now)
      const remainingMs = Math.max(0, totalDurationMsRef.current - elapsed)
      const left = Math.floor(remainingMs / 1000)
      setTimeLeftSec(left)

      if (remainingMs <= 0 && !sessionExpired) {
        setSessionExpired(true)
        try { terminalBindingRef.current?.() } catch { /* игнорируем */ }
        terminalBindingRef.current = null
        xtermWriteln('\r\n[Сессия истекла. Создайте новую песочницу.]')
      }
    }

    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [activeSession, sessionExpired, xtermWriteln])

  // ── Заголовок страницы ──
  useEffect(() => {
    if (isInvestigation) {
      setHeaderLeft(
        <div>
          <h1 className="page-title">Расследование</h1>
          <p className="app-shell-subtitle">{questTitle || questId}</p>
        </div>,
      )
      return () => setHeaderLeft(null)
    }
    setHeaderLeft(
      <div>
        <h1 className="page-title">{t('sandbox.title')}</h1>
        <p className="app-shell-subtitle max-w-2xl">{t('sandbox.subtitle')}</p>
      </div>
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft, t, isInvestigation, questTitle, questId])

  // ── Инициализация XTerm ──
  useEffect(() => {
    if (!xtermContainerRef.current || xtermRef.current) return
    const selectedTheme = terminalThemes[terminalTheme]?.theme || terminalThemes.classic.theme
        const term = new XTermTerminal({
      scrollback: 10000,
      cursorBlink: true,
      fontSize: 14,
      lineHeight: 1.4,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
      allowTransparency: false,
      smoothScrollDuration: 0,
      theme: selectedTheme,
    })
    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(xtermContainerRef.current)

    // Кастомный колесный хендлер удален, так как xterm.js теперь обрабатывает мышь нативно через onBinary.


    

    
    fitSandboxTerminal(fitAddon, term)
    term.focus()
    xtermRef.current = term
    fitAddonRef.current = fitAddon

    const handleResize = () => {
      try {
        fitSandboxTerminal(fitAddon, term)
      } catch {
        /* игнорируем */
      }
    }
    window.addEventListener('resize', handleResize)
    handleResize()
    return () => {
      window.removeEventListener('resize', handleResize)
      try { terminalBindingRef.current?.() } catch { /* игнорируем */ }
      terminalBindingRef.current = null
      
      

      try { term.dispose() } catch { /* игнорируем */ }
      xtermRef.current = null
      fitAddonRef.current = null
    }
  }, [])

  useEffect(() => {
    const frame = xtermFrameRef.current
    if (!frame) return
    const fit = () => {
      if (fitAddonRef.current) fitSandboxTerminal(fitAddonRef.current, xtermRef.current);
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && xtermRef.current) {
        ws.send(JSON.stringify({ type: "resize", cols: xtermRef.current.cols, rows: xtermRef.current.rows }));
      }
    }
    return attachSandboxTerminalResize(frame, fit)
  }, [isFullscreen, activeSession])

  // ── Применение темы ──
  useEffect(() => {
    if (!xtermRef.current) return
    xtermRef.current.options.theme = terminalThemes[terminalTheme]?.theme || terminalThemes.classic.theme
    try { const rows = xtermRef.current.rows; if (rows > 0) xtermRef.current.refresh(0, rows - 1) } catch { /* игнорируем */ }
  }, [terminalTheme, terminalThemes])

  // ── Создание песочницы (исправленное) ──
  const handleCreate = async () => {
    if (isInvestigation) return
    setCreating(true)
    try { xtermRef.current?.clear() } catch { /* игнорируем */ }
    setWsStatus('idle')
    xtermWriteln('🚀 Запуск интерактивной песочницы Linux...')
    xtermWriteln('Подготовка ресурсов сервера и запуск контейнера (обычно занимает 10-30 секунд)...')
    try {
      const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
      let data: SandboxCreateResponse | null = null; let lastErr: any = null
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          if (attempt > 1) { xtermWriteln(`[Retry ${attempt}/3] waiting ${attempt * 2}s...`); await sleep(2000 * attempt) }
          const ct: 'free' | 'rws' = rwsMode ? 'rws' : 'free'
          const sc = rwsMode ? (rwsScenario || undefined) : undefined
          data = await sandboxApi.create(ct, sc, { weakThemes: !rwsMode && weakMode }); lastErr = null; break
        } catch (err: any) {
          lastErr = err
          const apiMsg = err?.response?.data?.error || err?.response?.data?.message || ''
          const isPodNotReady = typeof apiMsg === 'string' && apiMsg.toLowerCase().includes('pod did not become ready')
          if (!isPodNotReady || attempt === 3) throw err
          toast().info(`Sandbox не готов (pod not ready). Повтор: ${attempt + 1}/3`)
          xtermWriteln(`[Sandbox not ready] ${apiMsg}`)
        }
      }
      if (!data) throw lastErr || new Error('Sandbox create failed')

      // --- Исправление таймера: вычисляем реальную длительность сессии, игнорируя сдвиг времени ---
      const clientNow = Date.now()
      const { durationMs, expiresAt } = resolveSandboxSessionTiming(data.expires_at, clientNow)

      createdAtRef.current = clientNow
      totalDurationMsRef.current = durationMs

      setActiveSession(data)
      setSessionExpiresAt(expiresAt)
      setSessionExpired(false)
      setTimeLeftSec(Math.floor(durationMs / 1000))

      if (data.ws_url) {
        try {
          const wsToken = await sandboxApi.getWsToken(data.session_id)
          connectWs(data.ws_url, wsToken)
        } catch (err) {
          console.error('[Terminal] Failed to get ws token:', err)
          xtermWriteln('[Failed to get WS token — sign in again]')
        }
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || t('sandbox.createFailed')
      toast().error(msg); xtermWriteln(`[Error: ${msg}]`)
    } finally { setCreating(false) }
  }

  // ── Уничтожение ──
  const handleDestroy = async () => {
    if (!activeSession) return
    if (isInvestigation) return
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    setWsStatus('disconnected'); setDestroying(true)
    try { await sandboxApi.destroy(activeSession.session_id); toast().success(t('sandbox.wsClosed')) }
    catch { toast().error(t('sandbox.destroyFailed')) }
    finally {
      setActiveSession(null)
      setTutorOpen(false)
      setIsFullscreen(false)
      setSessionExpiresAt(null)
      setSessionExpired(false)
      setTimeLeftSec(0)
      createdAtRef.current = null
      totalDurationMsRef.current = 0
      xtermWriteln('[Session ended]')
      setDestroying(false)
    }
  }

  // ── Auto-start: ?weak=1 (слабые места) или ?rws=1 (RWS) — создаём песочницу автоматически ──
  const autoWeakStartedRef = useRef(false)
  useEffect(() => {
    if (!weakMode && !rwsMode) return
    if (isInvestigation) return
    if (activeSession) return
    if (creating) return
    if (autoWeakStartedRef.current) return
    autoWeakStartedRef.current = true
    void handleCreate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weakMode, rwsMode, activeSession, creating, isInvestigation])

  // ── Очистка при размонтировании ──
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (activeSession?.session_id) {
        if (isInvestigation) return
        navigator.sendBeacon(`${getApiBaseUrl()}/sandbox/destroy/${activeSession.session_id}`)
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      if (activeSession?.session_id && wsRef.current) {
        wsRef.current.close()
        if (!isInvestigation) sandboxApi.destroy(activeSession.session_id).catch(() => {})
      }
    }
  }, [activeSession, isInvestigation])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isFullscreen])

  const completeInvestigation = async () => {
    if (!isInvestigation || !activeSession) return
    const now = Date.now()
    const started = createdAtRef.current ?? now
    const seconds = Math.max(0, Math.floor((now - started) / 1000))
    setDestroying(true)
    try {
      const r = await investigationsApi.complete(questId, { time_spent_seconds: seconds })
      if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
      setWsStatus('disconnected')
      setActiveSession(null)
      setTutorOpen(false)
      setInvestigationResult(r)
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || 'Не удалось завершить расследование'
      toast().error(String(msg))
    } finally {
      setDestroying(false)
    }
  }

  const closeInvestigationResult = () => {
    setInvestigationResult(null)
    setIsFullscreen(false)
    setSessionExpiresAt(null)
    setSessionExpired(false)
    setTimeLeftSec(0)
    createdAtRef.current = null
    totalDurationMsRef.current = 0
    navigate('/incidents', { state: { refresh: true } })
  }

  const checkInvestigation = async () => {
    if (!isInvestigation || !activeSession) return
    setInvestigationChecking(true)
    try {
      const r = await sandboxApi.check(activeSession.session_id)
      const ok = Boolean(r?.success)
      if (ok) {
        setInvestigationCheckPassed(true)
        toast().success('Проверка пройдена! Можно завершить расследование.')
      } else {
        setInvestigationCheckPassed(false)
        toast().error('Проверка не пройдена — попробуйте ещё раз.')
      }
      if (r?.output) xtermWriteln(`\r\n[CHECK]\r\n${String(r.output)}`)
      if (typeof r?.xp_earned === 'number' && r.xp_earned > 0) {
        toast().info(`XP: ${r.xp_earned}`)
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || 'Не удалось выполнить проверку'
      toast().error(String(msg))
    } finally {
      setInvestigationChecking(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (fitAddonRef.current) fitSandboxTerminal(fitAddonRef.current, xtermRef.current);
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN && xtermRef.current) {
        ws.send(JSON.stringify({ type: "resize", cols: xtermRef.current.cols, rows: xtermRef.current.rows }));
      }
      } catch {
        /* игнорируем */
      }
    }, 80)
    return () => clearTimeout(t)
  }, [isFullscreen])

  // ── UI-хелперы ──
  const wsStatusColor = () => {
    switch (wsStatus) {
      case 'connected': return 'bg-[var(--status-ok)]'
      case 'connecting': return 'bg-[var(--status-warn)] animate-pulse'
      case 'error': return 'bg-[var(--status-error)]'
      default: return 'bg-[#71717a]'
    }
  }
  const wsStatusLabel = () => { switch (wsStatus) { case 'connected': return t('sandbox.wsConnected'); case 'connecting': return t('sandbox.wsConnecting'); case 'disconnected': return t('sandbox.wsDisconnected'); case 'error': return t('sandbox.wsError'); default: return t('sandbox.noActiveSession') } }
  const termBg = (terminalThemes[terminalTheme]?.theme || terminalThemes.classic.theme).background as string
  const btnCheckClass =
    'inline-flex items-center justify-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.06] font-semibold text-[var(--text-primary)] transition-all duration-200 hover:border-white/22 hover:bg-white/[0.11] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45'

  const investigationTaskText = investigationTask.trim()
  const terminalMarkup = (
    <div className={isFullscreen ? 'fixed inset-0 z-[99999] bg-[var(--page-bg)] flex flex-col' : 'w-full max-w-full mx-auto h-[calc(100vh-200px)] min-h-[500px] overflow-hidden'}>
      <div className="flex flex-col h-full overflow-hidden">
        <div className="flex flex-col flex-1 rounded-2xl landing-panel overflow-hidden min-h-0">
          {/* Верхняя панель */}
          <div className="sandbox-terminal-toolbar">
            <div className="flex items-center gap-4">
              {/* macOS Window Controls */}
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#ff5f56]" />
                <span className="w-3 h-3 rounded-full bg-[#ffbd2e]" />
                <span className="w-3 h-3 rounded-full bg-[#27c93f]" />
              </div>
              <div className="w-px h-4 bg-white/10 mx-1" />
              
              <span className={`w-2.5 h-2.5 rounded-full ${wsStatusColor()}`} />
              <span className="text-xs text-[var(--text-secondary)]">{wsStatusLabel()}</span>
              {sessionExpiresAt && !sessionExpired && (
                <span className={`forge-timer ${timeLeftSec <= 300 ? 'text-[var(--status-error)]' : timeLeftSec <= 900 ? 'text-[var(--status-warn)]' : 'text-[var(--status-ok)]'}`}>
                  {Math.floor(timeLeftSec / 60).toString().padStart(2, '0')}:{(timeLeftSec % 60).toString().padStart(2, '0')}
                </span>
              )}
              {sessionExpired && (
                <span className="text-xs font-bold text-[var(--status-error)]">Сессия истекла</span>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {activeSession && (
                <TutorToggle
                  isOpen={tutorOpen}
                  onClick={() => setTutorOpen((v) => !v)}
                  disabled={wsStatus !== 'connected'}
                />
              )}
              {activeSession && (
                <button
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className={`${btnCheckClass} px-2 py-2 text-xs`}
                  type="button"
                  title={isFullscreen ? t('sandbox.exitFullscreen') : t('sandbox.enterFullscreen')}
                >
                  {isFullscreen ? (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 15v4.5M9 15H4.5M15 9h4.5M15 9V4.5M15 15h4.5M15 15v4.5" /></svg>
                  ) : (
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" /></svg>
                  )}
                </button>
              )}
              {!activeSession ? (
                <>
                  <button
                    onClick={() => {
                      const p = new URLSearchParams(searchParams)
                      p.set('rws', '1')
                      navigate({ search: `?${p.toString()}` }, { replace: true })
                    }}
                    disabled={creating}
                    className={`forge-btn-secondary !text-xs !py-2 !px-3 ${creating ? 'cursor-not-allowed' : ''}`}
                    type="button"
                    title="Случайная Real-World Simulation: Jira + GitLab + Slack моки"
                  >
                    <span className="relative">🎲 RWS</span>
                  </button>
                <button onClick={handleCreate} disabled={creating} className={`forge-btn-primary !text-xs !py-2 !px-4 ${creating ? 'cursor-not-allowed' : ''}`} type="button">
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/10 to-white/10 opacity-0 transition-opacity group-hover:opacity-100" />
                  {creating ? (
                    <svg className="relative h-3.5 w-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={4} /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                  ) : (
                    <svg className="relative h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /></svg>
                  )}
                  <span className="relative">{creating ? t('sandbox.creating') : t('sandbox.createSandbox')}</span>
                </button>
                </>
              ) : isInvestigation ? (
                <>
                  <button
                    type="button"
                    onClick={() => void checkInvestigation()}
                    disabled={investigationChecking || destroying || wsStatus !== 'connected' || !terminalTouched}
                    title={!terminalTouched ? SANDBOX_CHECK_NEED_INPUT_MSG : 'Проверить решение'}
                    className={`${btnCheckClass} px-3.5 py-2 text-xs cursor-pointer`}
                  >
                    {investigationChecking ? (
                      <svg className="h-3 w-3 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={4} /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                    ) : (
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
                    )}
                    <span>{t('sandbox.checkSolution')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void completeInvestigation()}
                    disabled={destroying}
                    className={`forge-btn-secondary !text-xs !py-2 !px-3.5 !text-[var(--status-error)] !border-[var(--status-error)]/40 cursor-pointer disabled:opacity-60`}
                    title="Завершить расследование"
                  >
                    <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 to-white/5 opacity-0 transition-opacity group-hover:opacity-100" />
                    {destroying ? (
                      <svg className="relative h-3.5 w-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={4} /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                    ) : (
                      <svg className="relative h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                    )}
                    <span className="relative">{destroying ? 'Завершение…' : 'Завершить'}</span>
                  </button>
                </>
              ) : (
                <button onClick={handleDestroy} disabled={destroying} className={`forge-btn-secondary !text-xs !py-2 !px-3.5 !text-[var(--status-error)] !border-[var(--status-error)]/40 ${destroying ? 'cursor-not-allowed' : ''}`} type="button">
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 to-white/5 opacity-0 transition-opacity group-hover:opacity-100" />
                  {destroying ? (
                    <svg className="relative h-3.5 w-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={4} /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                  ) : (
                    <svg className="relative h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                  )}
                  <span className="relative">Завершить</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-1 min-h-0 min-w-0">
            <div className="flex flex-col flex-1 min-w-0 min-h-0">
          {isInvestigation ? (
            <div className="border-b shrink-0" style={{ borderColor: 'var(--glass-border)' }}>
              <button
                type="button"
                onClick={() => setInvestigationTaskCollapsed((v) => !v)}
                className="w-full flex items-center justify-between gap-3 px-4 py-2 hover:bg-white/[0.02] transition-colors text-left"
                style={{ backgroundColor: 'var(--glass-bg)' }}
              >
                <div className="min-w-0">
                  <span className="text-xs text-[var(--text-secondary)]">Задание</span>
                  <p className="text-[11px] text-[var(--text-secondary)]/80 mt-0.5 truncate">
                    {investigationTaskText || 'Откройте помощника справа или начните диагностику сервера в терминале.'}
                  </p>
                </div>
                <svg
                  className={`w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)] transition-transform ${investigationTaskCollapsed ? '' : 'rotate-180'}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {!investigationTaskCollapsed ? (
                <div className="px-4 pb-3 text-sm text-[var(--text-secondary)] max-h-[180px] overflow-y-auto custom-scrollbar" style={{ backgroundColor: 'var(--glass-bg)' }}>
                  <TaskDescription
                    text={investigationTaskText}
                    fallbackTitle={questTitle || questId}
                  />
                </div>
              ) : null}
            </div>
          ) : null}
          {/* Терминал */}
          <div className="relative flex min-h-0 flex-1 min-w-0 w-full cursor-text flex-col" onClick={() => xtermRef.current?.focus()}>
            <div className="relative z-10 flex h-full min-h-0 flex-1 min-w-0 w-full flex-col p-2 sm:p-3">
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
          <div className="sandbox-terminal-footer text-xs">
            <span className={`flex items-center gap-1.5 ${wsStatus === 'connected' ? 'text-[var(--status-ok)]' : 'text-[var(--text-secondary)]'}`}>
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" /></svg>
              {wsStatus === 'connected' ? 'WS: CONNECTED' : wsStatus === 'connecting' ? 'WS: CONNECTING...' : 'WS: DISCONNECTED'}
            </span>
            <span className="text-[10px] text-[var(--text-secondary)] opacity-60 hidden sm:inline">
              {isInvestigation
                ? 'Подсказки и объяснение — в панели помощника справа.'
                : 'Временная сессия (60 мин). Если не успеете — создайте новую, прогресс не потеряется.'}
            </span>
            <TerminalThemePicker
              value={terminalTheme}
              onChange={setTerminalTheme}
              label={t('sandbox.terminalThemesLabel')}
              groupAriaLabel={t('sandbox.terminalThemesLabel')}
            />
          </div>
            </div>

            {activeSession ? (
              <TutorPanel
                sessionId={activeSession.session_id}
                isOpen={tutorOpen}
                onOpenChange={setTutorOpen}
                getLastTerminalLine={getTutorContext}
                contextLabel={isInvestigation ? `Расследование: ${questTitle || questId}` : undefined}
                checkPassed={isInvestigation ? investigationCheckPassed : false}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {terminalMarkup}

      {investigationResult ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button type="button" onClick={closeInvestigationResult} className="absolute inset-0 bg-black/70 cursor-pointer" aria-label="Закрыть" />
          <div className="relative w-full max-w-lg rounded-3xl landing-panel p-6 sm:p-8">
            <p className="forge-eyebrow">Результат</p>
            <h2 className="forge-heading-md mt-2">
              {investigationResultTitle(investigationResult)}
            </h2>
            <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
              {investigationResultMessage(investigationResult)}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {typeof investigationResult.points === 'number' ? (
                <div className="forge-panel forge-panel--calm p-4">
                  <p className="text-xs text-[var(--text-secondary)]">Очки</p>
                  <p className="text-xl font-bold text-[var(--text-primary)] mt-1">{investigationResult.points}</p>
                </div>
              ) : null}
              {typeof investigationResult.total_xp === 'number' ? (
                <div className="forge-panel forge-panel--calm p-4">
                  <p className="text-xs text-[var(--text-secondary)]">Всего XP</p>
                  <p className="text-xl font-bold text-[var(--text-primary)] mt-1">{investigationResult.total_xp}</p>
                </div>
              ) : null}
            </div>
            <button type="button" onClick={closeInvestigationResult} className="forge-btn-primary w-full justify-center mt-6 cursor-pointer">
              К списку квестов
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}
