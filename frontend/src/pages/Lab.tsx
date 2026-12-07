import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Terminal as XTermTerminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import { toast } from '../store/toastStore'
import { useAuthStore } from '../store/authStore'
import { sandboxApi, dailyApi, pathsApi, getApiBaseUrl, type SandboxScenario, type SandboxCreateResponse } from '../services/api'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import ScenarioGrid from '../components/ScenarioGrid'
import TaskDescription from '../components/TaskDescription'
import { isMeaningfulTerminalInput, SANDBOX_CHECK_NEED_INPUT_MSG } from '../utils/sandboxTerminal'
import SandboxCheckResultPanel from '../components/SandboxCheckResultPanel'
import { IconBolt } from '../components/Common/ForgeIcons'
import { formatSandboxCheckFailureMessage, formatSandboxCheckSuccessMessage } from '../utils/sandboxCheck'
import { bindSandboxTerminalInput } from '../utils/sandboxTerminalWs'
import {
  attachSandboxTerminalResize,
  fitSandboxTerminal,
  SANDBOX_XTERM_FRAME_CLASS,
  SANDBOX_XTERM_HOST_CLASS,
} from '../utils/sandboxXtermLayout'
import TerminalThemePicker, { useAppXtermThemes } from '../components/TerminalThemePicker'
import type { XtermThemeKey } from '../utils/xtermThemes'
import TutorPanel, { TutorToggle } from '../components/TutorPanel'
import { getLastTerminalLine as readLastTerminalLine } from '../utils/sandboxTerminalText'

// ── Утилита: добавляет JWT в query WebSocket URL ──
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

type ThemeKey = XtermThemeKey

type WsStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error'
type CheckResult = { success: boolean; output: string; xp_earned: number } | null

export default function Lab(): React.ReactElement {
  const { t } = useTranslation()
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const token = useAuthStore((s) => s.token)
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialScenarioParam = searchParams.get('scenario')
  const pathSlugParam = searchParams.get('path')?.trim() || undefined
  const initialDailyId = searchParams.get('daily')
  const [dailyChallengeId, setDailyChallengeId] = useState<string | null>(initialDailyId)

  // ── Состояния ──
  const [scenarios, setScenarios] = useState<SandboxScenario[]>([])
  const [selectedScenario, setSelectedScenario] = useState<string | null>(null)
  const [loadingScenarios, setLoadingScenarios] = useState(false)
  const [activeSession, setActiveSession] = useState<SandboxCreateResponse | null>(null)
  const [creating, setCreating] = useState(false)
  const [createElapsedSec, setCreateElapsedSec] = useState(0)
  const [createError, setCreateError] = useState(false)
  const [destroying, setDestroying] = useState(false)
  const [destroySec, setDestroySec] = useState(0)

  useEffect(() => {
    if (!destroying) { setDestroySec(0); return }
    const __t = setInterval(() => setDestroySec((v) => v + 1), 1000)
    return () => clearInterval(__t)
  }, [destroying])
  const [checking, setChecking] = useState(false)
  const [checkResult, setCheckResult] = useState<CheckResult>(null)
  const [failedCheckAttempts, setFailedCheckAttempts] = useState(0)
  const [wsStatus, setWsStatus] = useState<WsStatus>('idle')
  const [terminalTheme, setTerminalTheme] = useState<ThemeKey>('classic')
  const terminalThemes = useAppXtermThemes()
  const [taskCollapsed, setTaskCollapsed] = useState(false)
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null)
  const [timeLeftSec, setTimeLeftSec] = useState(0)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [tutorOpen, setTutorOpen] = useState(false)
  const [terminalTouched, setTerminalTouched] = useState(false)
  const [warmup, setWarmup] = useState(false)

  // ── Рефы для корректного таймера (без зависимости от абсолютного времени клиента) ──
  const createdAtRef = useRef<number | null>(null)       // момент создания сессии (клиентское время)
  const totalDurationMsRef = useRef<number>(0)           // общая длительность сессии в мс

  // ── Рефы для WebSocket и терминала ──
  const wsRef = useRef<WebSocket | null>(null)
  const xtermContainerRef = useRef<HTMLDivElement>(null)
  const xtermFrameRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTermTerminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const terminalBindingRef = useRef<(() => void) | null>(null)
  const pendingWsRef = useRef<{ wsUrl: string; accessToken: string } | null>(null)
  const autoStartedRef = useRef(false)

  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
  const decoder = useMemo(() => new TextDecoder('utf-8'), [])

  const xtermWriteln = useCallback((line: string) => { xtermRef.current?.writeln(line) }, [])

  // ── Ожидание готовности тяжёлой среды (k3s/docker) ──
  const waitSandboxReady = useCallback(async (sessionId: string) => {
    const base = getApiBaseUrl().replace(/\/+$/, '')
    const check = async (): Promise<boolean | null> => {
      try {
        const r = await fetch(`${base}/sandbox/ready/${sessionId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        if (!r.ok) return null
        const j = (await r.json()) as { ready?: boolean }
        return !!j.ready
      } catch {
        return null
      }
    }

    let ready = await check()
    if (ready) return

    setWarmup(true)
    try {
    let fails = ready === null ? 1 : 0
    const deadline = Date.now() + 3 * 60 * 1000
    let ticks = 0
    while (Date.now() < deadline) {
      ticks += 1
      xtermWriteln(`⏳ Готовим среду… ${ticks * 2} сек`)
      await sleep(2000)
      ready = await check()
      if (ready) { xtermWriteln('✅ Среда готова'); return }
      if (ready === null && ++fails >= 3) {
        xtermWriteln('⚠️ Не удалось узнать статус — открываю терминал')
        return
      }
      if (ready !== null) fails = 0
    }
    xtermWriteln('⚠️ Среда готовится долго — открываю терминал как есть')
    } finally {
      setWarmup(false)
    }
  }, [token, xtermWriteln])
  const getLastTerminalLine = useCallback(() => readLastTerminalLine(xtermRef.current), [])

  // ── Таймер сессии (исправленный, не зависит от системного времени) ──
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

  // ── Заголовок ──
  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">{t('sandbox.modeLab')}</h1>
        <p className="app-shell-subtitle">{t('sandbox.modeLabDesc')}</p>
      </div>
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft, t])

  // ── WebSocket (без изменений) ──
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
        try { terminalBindingRef.current?.() } catch { /* игнорируем */ }
        terminalBindingRef.current = null
        xtermWriteln(ev.wasClean ? '[Connection closed]' : `[Connection closed unexpectedly. Code: ${ev.code}]`)
        wsRef.current = null
      }
      ws.onerror = () => { setWsStatus('error'); xtermWriteln('[Connection error]') }
    } catch { setWsStatus('error'); xtermWriteln('[Failed to create WebSocket connection]') }
  }, [decoder, xtermWriteln])

  // ── Инициализация XTerm + отложенное подключение WS ──
  useEffect(() => {
    if (!activeSession) return
    if (!xtermContainerRef.current) return
    if (xtermRef.current) return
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
        /* игнорируем */
      }
    }
    window.addEventListener('resize', onResize)
    onResize()
    return () => {
      window.removeEventListener('resize', onResize)
      try { terminalBindingRef.current?.() } catch { /* игнорируем */ }
      terminalBindingRef.current = null
      try { term.dispose() } catch { /* игнорируем */ }
      xtermRef.current = null
      fitAddonRef.current = null
    }
  }, [activeSession, connectWs])

  useEffect(() => {
    if (!activeSession) return
    const frame = xtermFrameRef.current
    if (!frame) return
    const fit = () => {
      if (fitAddonRef.current) fitSandboxTerminal(fitAddonRef.current, xtermRef.current)
    }
    return attachSandboxTerminalResize(frame, fit)
  }, [activeSession, checkResult, taskCollapsed, isFullscreen])

  // ── Применение темы ──
  useEffect(() => {
    if (!xtermRef.current) return
    xtermRef.current.options.theme = terminalThemes[terminalTheme]?.theme || terminalThemes.classic.theme
    try { const rows = xtermRef.current.rows; if (rows > 0) xtermRef.current.refresh(0, rows - 1) } catch { /* игнорируем */ }
  }, [terminalTheme, terminalThemes])

  // ── Загрузка сценариев ──
  const loadScenarios = useCallback(async (level?: string) => {
    setLoadingScenarios(true)
    if (!level) setSelectedScenario(null)
    try {
      const data = await sandboxApi.getLabs(level)
      setScenarios(data)
      console.log('[Lab] Loaded scenarios:', data.map(s => ({ id: s.id, name: s.name, title: s.title })))
      console.log('[Lab] Initial scenario param from URL:', initialScenarioParam)
      if (!level && initialScenarioParam) {
        console.log('[Lab] Searching for scenario with param:', initialScenarioParam)
        const match = data.find((s) => s.id === initialScenarioParam) || data.find((s) => s.name === initialScenarioParam)
        console.log('[Lab] Found match:', match)
        if (match) {
          console.log('[Lab] Setting selectedScenario to:', match.id)
          setSelectedScenario(match.id)
        } else {
          console.warn('[Lab] No scenario found for param:', initialScenarioParam)
          toast().error('Сценарий не найден или был удален. Попросите лидера обновить квест.')
          const newParams = new URLSearchParams(window.location.search)
          newParams.delete('scenario')
          setSearchParams(newParams)
        }
      }
    } catch (err) {
      console.error('[Lab] Failed to load scenarios:', err)
      toast().error(t('sandbox.scenariosFailed'))
    }
    finally { setLoadingScenarios(false) }
  }, [t, initialScenarioParam])

  useEffect(() => {
    loadScenarios()
  }, [loadScenarios])

  // Авто-запуск: если сценарий пришёл из URL (от Production Day / Daily Challenge) — сразу стартуем
  useEffect(() => {
    if (!initialScenarioParam) return
    if (!selectedScenario) return
    if (activeSession) return
    if (autoStartedRef.current) return
    autoStartedRef.current = true
    handleCreate()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedScenario])

  // ── Таймер "сколько уже создаётся песочница" ──
  useEffect(() => {
    if (!creating) { setCreateElapsedSec(0); return }
    const start = Date.now()
    setCreateElapsedSec(0)
    const id = window.setInterval(() => {
      setCreateElapsedSec(Math.floor((Date.now() - start) / 1000))
    }, 500)
    return () => window.clearInterval(id)
  }, [creating])

  const selectedObj = scenarios.find((s) => s.id === selectedScenario)

  // ── Создание песочницы (исправленное) ──
  const handleCreate = async () => {
    if (!selectedScenario) { 
      console.log('[Lab] No scenario selected!')
      toast().info(t('sandbox.selectScenario')); return 
    }
    console.log('[Lab] Creating sandbox with scenario:', selectedScenario)
    console.log('[Lab] Selected scenario object:', selectedObj)
    console.log('[Lab] Available scenarios:', scenarios.map(s => ({ id: s.id, name: s.name, title: s.title })))
    setCreating(true); setCreateError(false); setCheckResult(null); setFailedCheckAttempts(0); setTerminalTouched(false)
    try { xtermRef.current?.clear() } catch { /* игнорируем */ }
    setWsStatus('idle')
    xtermWriteln('🚀 Запуск сценария...')
    xtermWriteln('Подготовка ресурсов сервера и запуск контейнера (обычно занимает 10-30 секунд)...')
    try {
      let data: SandboxCreateResponse | null = null; let lastErr: any = null
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          if (attempt > 1) { xtermWriteln(`[Retry ${attempt}/3] waiting ${attempt * 2}s...`); await sleep(2000 * attempt) }
          const scenarioId = selectedObj?.id
          if (!scenarioId) throw new Error('No scenario selected')
          console.log(`[Lab] Attempt ${attempt}: sandboxApi.create('lab', '${scenarioId}')`)
          data = await sandboxApi.create('lab', scenarioId); lastErr = null; break
        } catch (err: any) {
          lastErr = err
          const msg = err?.response?.data?.error || err?.response?.data?.message || ''
          if (!(typeof msg === 'string' && msg.toLowerCase().includes('pod did not become ready')) || attempt === 3) throw err
          toast().info(`Sandbox не готов. Повтор: ${attempt + 1}/3`)
        }
      }
      if (!data) throw lastErr || new Error('Sandbox create failed')

      // --- Исправление таймера: вычисляем реальную длительность сессии, игнорируя сдвиг времени ---
      const clientNow = Date.now()
      let expiresTimestamp: number
      try {
        expiresTimestamp = new Date(data.expires_at).getTime()
        if (isNaN(expiresTimestamp)) throw new Error('Invalid expires_at')
      } catch (e) {
        expiresTimestamp = clientNow + 60 * 60 * 1000
      }

      let durationMs = expiresTimestamp - clientNow
      // Если длительность отрицательная или нереально большая (> 24ч) — используем fallback 60 минут
      if (durationMs <= 0 || durationMs > 24 * 60 * 60 * 1000) {
        durationMs = 60 * 60 * 1000
      }

      createdAtRef.current = clientNow
      totalDurationMsRef.current = durationMs

      if (data.ws_url) {
        await waitSandboxReady(data.session_id)
        try {
          const wsToken = await sandboxApi.getWsToken(data.session_id)
          pendingWsRef.current = { wsUrl: data.ws_url, accessToken: wsToken }
        } catch (err) {
          console.error('[Lab] Failed to get ws token:', err)
          toast().error('Не удалось получить токен для терминала. Войдите заново.')
          throw err
        }
      }
      setActiveSession(data)
      setIsFullscreen(false)
      setSessionExpiresAt(data.expires_at)
      setSessionExpired(false)
      setTimeLeftSec(Math.floor(durationMs / 1000))
    } catch (err: any) {
      setCreateError(true)
      const msg = err?.response?.data?.error || err?.response?.data?.message || t('sandbox.createFailed')
      toast().error(msg); xtermWriteln(`[Error: ${msg}]`)
    } finally { setCreating(false) }
  }

  // ── Уничтожение (исправленное) ──
  const handleDestroy = async () => {
    if (!activeSession) return
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
    setWsStatus('disconnected'); setDestroying(true)
    try { await sandboxApi.destroy(activeSession.session_id); toast().success(t('sandbox.wsClosed')) }
    catch { toast().error(t('sandbox.destroyFailed')) }
    finally {
      setActiveSession(null); setIsFullscreen(false); setTutorOpen(false); setCheckResult(null); setFailedCheckAttempts(0); setSessionExpiresAt(null); setSessionExpired(false); setTimeLeftSec(0); xtermWriteln('[Session ended]'); setDestroying(false)
      createdAtRef.current = null
      totalDurationMsRef.current = 0
    }
  }

  // ── Проверка ──
  const handleCheck = async () => {
    if (!activeSession) return
    if (!terminalTouched) {
      toast().error(SANDBOX_CHECK_NEED_INPUT_MSG)
      return
    }
    setChecking(true); setCheckResult(null)
    try {
      const result = await sandboxApi.check(activeSession.session_id); setCheckResult(result)
      if (result.success) {
        setFailedCheckAttempts(0)
        toast().success(formatSandboxCheckSuccessMessage(result))
        // Обновляем прогресс в карьерных путях
        if (selectedScenario && pathSlugParam) {
          try {
            await pathsApi.updateProgress('lab', selectedScenario, pathSlugParam)
          } catch (err) {
            console.warn('[Lab] Failed to update progress:', err)
          }
        }
        useAuthStore.getState().refreshMe?.().catch(() => {})
        if (dailyChallengeId) {
          try {
            const daily = await dailyApi.complete(dailyChallengeId)
            toast().success(`${daily.message} · Стрик: ${daily.current_streak}`)
          } catch { /* бэк уже мог обновить сам — игнорируем */ }
          setDailyChallengeId(null)
          const next = new URLSearchParams(searchParams)
          next.delete('daily')
          setSearchParams(next, { replace: true })
        }
      } else {
        setFailedCheckAttempts((n) => {
          const next = n + 1
          toast().error(formatSandboxCheckFailureMessage(result, next))
          return next
        })
      }
    } catch { toast().error(t('sandbox.checkFailError')) }
    finally { setChecking(false) }
  }

  // ── Очистка при размонтировании ──
  useEffect(() => {
    const beforeUnload = () => {
      if (activeSession?.session_id) {
        navigator.sendBeacon(`${getApiBaseUrl()}/sandbox/destroy/${activeSession.session_id}`)
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      if (activeSession?.session_id && wsRef.current) { wsRef.current.close(); sandboxApi.destroy(activeSession.session_id).catch(() => {}) }
    }
  }, [activeSession])

  // ── UI-хелперы ──
  const wsColor = () => {
    switch (wsStatus) {
      case 'connected': return 'bg-[var(--status-ok)]'
      case 'connecting': return 'bg-[var(--status-warn)] animate-pulse'
      case 'error': return 'bg-[var(--status-error)]'
      default: return 'bg-[#71717a]'
    }
  }
  const wsLabel = () => { switch (wsStatus) { case 'connected': return t('sandbox.wsConnected'); case 'connecting': return t('sandbox.wsConnecting'); case 'disconnected': return t('sandbox.wsDisconnected'); case 'error': return t('sandbox.wsError'); default: return t('sandbox.noActiveSession') } }
  const termBg = (terminalThemes[terminalTheme]?.theme || terminalThemes.classic.theme).background as string

  const btnCheckClass = 'inline-flex items-center justify-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.06] font-semibold text-[var(--text-primary)] transition-all duration-200 hover:border-white/22 hover:bg-white/[0.11] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45'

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
        /* игнорируем */
      }
    }, 80)
    return () => clearTimeout(id)
  }, [isFullscreen, checkResult, taskCollapsed])

  const markup = (
    <div className={isFullscreen ? 'fixed inset-0 z-[99999] bg-[var(--page-bg)] flex flex-col' : `w-full max-w-full mx-auto ${activeSession ? 'h-[calc(100vh-200px)] min-h-[500px] overflow-hidden' : ''}`}>
      <div className={`flex flex-col gap-4 ${activeSession ? 'h-full overflow-hidden' : ''}`}>
        {/* Баннер ежедневного вызова */}
        {initialDailyId && (
          <div
            className="flex items-center gap-3 rounded-xl px-4 py-3 border"
            style={{
              borderColor: 'color-mix(in srgb, var(--icon-accent) 35%, transparent)',
              backgroundColor: 'var(--icon-accent-soft)',
            }}
          >
            <IconBolt className="w-5 h-5 shrink-0 text-[var(--icon-accent)]" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-[var(--icon-accent)]">Ежедневный вызов</span>
              <p className="text-[11px] text-[#a1a1aa] mt-0.5">Доступен до конца суток. На выполнение — стандартный час в терминале.</p>
            </div>
          </div>
        )}
        {/* Выбор сценария */}
        {!activeSession && (
          <div className="rounded-2xl landing-panel p-5 border" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="forge-section-heading">
                {t('sandbox.scenarioPickerTitle')}
              </h2>
              <button
                onClick={handleCreate}
                disabled={creating || !selectedScenario}
                className={`forge-btn-primary !text-xs !py-2 !px-5 ${creating || !selectedScenario ? 'cursor-not-allowed opacity-40' : ''}`}
                type="button"
              >
                {creating ? (
                  <svg className="relative h-3.5 w-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                ) : (
                  <svg className="relative h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  </svg>
                )}
                <span className="relative">{creating ? t('sandbox.creating') : t('sandbox.createSandbox')}</span>
              </button>
            </div>
            <ScenarioGrid
              scenarios={scenarios}
              selectedScenario={selectedScenario}
              onSelect={setSelectedScenario}
              mode="lab"
              loading={loadingScenarios}
              noScenariosText={t('sandbox.noScenarios')}
              loadingText={t('common.loading')}
              onDifficultyChange={(level) => loadScenarios(level)}
            />
          </div>
        )}

        {/* Терминал */}
        {activeSession && (
          <div className="relative flex flex-col flex-1 rounded-2xl landing-panel overflow-hidden min-h-0">
            <div className="sandbox-terminal-toolbar">
              <div className="flex items-center gap-3">
                <span className={`w-2.5 h-2.5 rounded-full ${wsColor()}`} />
                <span className="text-xs text-[var(--text-secondary)]">{wsLabel()}</span>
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
                <TutorToggle
                  isOpen={tutorOpen}
                  onClick={() => setTutorOpen((v) => !v)}
                  disabled={wsStatus !== 'connected'}
                />
                <button onClick={() => setIsFullscreen(v => !v)} className={`${btnCheckClass} px-2 py-2 text-xs`} type="button" title={isFullscreen ? 'Свернуть (Esc)' : 'На весь экран'}>
                  {isFullscreen
                    ? <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 15v4.5M9 15H4.5M15 9h4.5M15 9V4.5M15 15h4.5M15 15v4.5" /></svg>
                    : <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" /></svg>
                  }
                </button>
                <button onClick={handleCheck} disabled={checking || wsStatus !== 'connected' || !terminalTouched} title={!terminalTouched ? SANDBOX_CHECK_NEED_INPUT_MSG : undefined} className={`${btnCheckClass} px-3.5 py-2 text-xs`} type="button">{t('sandbox.checkSolution')}</button>
                <button onClick={handleDestroy} disabled={destroying} className={`forge-btn-secondary !text-xs !py-2 !px-3.5 !text-[var(--status-error)] !border-[var(--status-error)]/40 ${destroying ? 'cursor-not-allowed' : ''}`} type="button">
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 to-white/5 opacity-0 transition-opacity group-hover:opacity-100" />
                  {destroying ? (
                    <svg className="relative h-3.5 w-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                  ) : (
                    <svg className="relative h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                  )}
                  <span className="relative">{destroying ? `${t('sandbox.destroying')} ${destroySec}с` : t('sandbox.destroySandbox')}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-1 min-h-0 min-w-0">
              <div className="flex flex-col flex-1 min-w-0 min-h-0">
            {/* Описание сценария (сворачиваемое) */}
            {selectedObj && (
              <div className="border-b" style={{ borderColor: 'var(--glass-border)' }}>
                <button
                  type="button"
                  onClick={() => setTaskCollapsed((v) => !v)}
                  className="w-full flex items-center justify-between gap-3 px-5 py-3 hover:bg-white/[0.03] transition-colors"
                  style={{ backgroundColor: 'var(--glass-bg)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ backgroundColor: 'var(--icon-accent-soft)' }}>
                      <svg className="h-3.5 w-3.5" style={{ color: 'var(--icon-accent)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5M14.25 3.104c.251.023.501.05.75.082M5 14.5l-.94 2.06a2.25 2.25 0 001.804 3.178 48.04 48.04 0 0012.272 0 2.25 2.25 0 001.804-3.178L19 14.5" />
                      </svg>
                    </div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">{selectedObj.title || selectedObj.name}</h3>
                    {selectedObj.difficulty && (
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                        selectedObj.difficulty === 'beginner' ? 'bg-[#27272a] text-[#a1a1aa] border-[#27272a]'
                        : selectedObj.difficulty === 'intermediate' ? 'bg-[#27272a] text-[#a1a1aa] border-[#27272a]'
                        : 'bg-[#27272a] text-[#a1a1aa] border-[#27272a]'
                      }`}>
                        {selectedObj.difficulty === 'beginner' ? 'Junior' : selectedObj.difficulty === 'intermediate' ? 'Middle' : 'Senior'}
                      </span>
                    )}
                  </div>
                  <svg className={`w-4 h-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${taskCollapsed ? '' : 'rotate-180'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {!taskCollapsed && (
                  <div className="px-5 pb-4" style={{ backgroundColor: 'var(--glass-bg)' }}>
                    <div className="rounded-xl border p-4 max-h-[180px] overflow-y-auto custom-scrollbar" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'rgba(0,0,0,0.15)' }}>
                      <div className="flex items-start gap-3">
                        <svg className="w-4 h-4 mt-0.5 shrink-0 text-[#a1a1aa] opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                        </svg>
                        <TaskDescription
                          text={selectedObj.description || selectedObj.description_preview || ''}
                          fallbackTitle={selectedObj.title || selectedObj.name}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Терминал */}
            <div className="relative flex min-h-0 flex-1 cursor-text flex-col" onClick={() => xtermRef.current?.focus()}>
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
            <div className="sandbox-terminal-footer text-xs">
              <span className={`flex items-center gap-1.5 ${wsStatus === 'connected' ? 'text-[var(--status-ok)]' : 'text-[var(--text-secondary)]'}`}>
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" /></svg>
                {wsStatus === 'connected' ? 'WS: CONNECTED' : wsStatus === 'connecting' ? 'WS: CONNECTING...' : 'WS: DISCONNECTED'}
              </span>
              <span className="text-[10px] text-[var(--text-secondary)] opacity-60 hidden sm:inline">
                Временная сессия (60 мин). Если не успеете — создайте новую, прогресс не потеряется.
              </span>
              <TerminalThemePicker
                value={terminalTheme}
                onChange={setTerminalTheme}
                label={t('sandbox.terminalThemesLabel')}
              />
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
          <SandboxCheckResultPanel
            result={checkResult}
            failedAttempts={failedCheckAttempts}
            variant="card"
            successLabel={t('sandbox.checkSuccess')}
            failedLabel={t('sandbox.checkFailed')}
          />
        )}

        {creating && !activeSession && (
          <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/70 backdrop-blur-sm">
            <div className="rounded-2xl landing-panel p-8 max-w-md w-full mx-4 text-center border" style={{ borderColor: 'var(--glass-border)', backgroundColor: 'var(--glass-bg)' }}>
              <div className="mx-auto mb-4 h-14 w-14 rounded-full border-4 animate-spin" style={{ borderColor: 'var(--glass-border)', borderTopColor: 'var(--icon-accent)' }} />
              <div className="text-lg font-bold text-[var(--text-primary)] mb-2">Готовим песочницу…</div>
              <div className="text-sm text-[var(--text-secondary)] mb-1">
                {warmup ? 'Поднимаем Kubernetes… обычно до 2 минут' : createElapsedSec < 10 ? 'Создаём контейнер' : createElapsedSec < 25 ? 'Запускаем сценарий' : 'Подключаем терминал'}
              </div>
              <div className="text-xs text-[var(--text-secondary)] opacity-70">{warmup ? 'Kubernetes стартует' : 'Обычно занимает 10–30 секунд'} · прошло {createElapsedSec}с</div>
              {createElapsedSec > 60 && (
                <div className="text-xs text-[var(--status-warn)] mt-4 px-3 py-2 rounded-lg border" style={{ borderColor: 'color-mix(in srgb, var(--status-warn) 30%, transparent)', backgroundColor: 'color-mix(in srgb, var(--status-warn) 10%, transparent)' }}>
                  Дольше обычного — но процесс идёт. Не закрывайте вкладку.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )

  return markup
}
