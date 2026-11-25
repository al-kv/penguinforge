import type React from 'react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { multiplayerApi, type MultiplayerRoom } from '../services/api'
import { sandboxApi, type SandboxScenario } from '../services/api'
import Spinner from '../components/Common/Spinner'
import { toast } from '../store/toastStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'

type CreateForm = {
  mode: 'scenario' | 'weak'
  type: 'chaos' | 'lab'
  scenario: string
  maxPlayers: number
}

const initialForm: CreateForm = {
  mode: 'scenario',
  type: 'chaos',
  scenario: '',
  maxPlayers: 4,
}

export default function Multiplayer(): React.ReactElement {
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const navigate = useNavigate()

  const [rooms, setRooms] = useState<MultiplayerRoom[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [joinId, setJoinId] = useState('')
  const [form, setForm] = useState<CreateForm>(initialForm)
  const [scenarios, setScenarios] = useState<SandboxScenario[]>([])
  const [scenariosLoading, setScenariosLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Командные игры</h1>
        <p className="app-shell-subtitle">Общий терминал на всех участников · как в реальном инциденте</p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  const loadRooms = useCallback(async () => {
    setLoading(true)
    try {
      const rows = await multiplayerApi.listRooms()
      setRooms(rows)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRooms()
    const id = window.setInterval(loadRooms, 10000)
    return () => window.clearInterval(id)
  }, [loadRooms])

  // Загрузка сценариев для формы создания (ленивая)
  const openCreate = async () => {
    setShowCreate(true)
    if (scenarios.length > 0) return
    setScenariosLoading(true)
    try {
      const [chaos, labs] = await Promise.all([
        sandboxApi.getChaos().catch(() => [] as SandboxScenario[]),
        sandboxApi.getLabs().catch(() => [] as SandboxScenario[]),
      ])
      setScenarios([...chaos, ...labs])
    } finally {
      setScenariosLoading(false)
    }
  }

  const handleCreate = async () => {
    if (form.mode === 'scenario' && !form.scenario) {
      toast().error('Выберите сценарий')
      return
    }
    setCreating(true)
    try {
      const body =
        form.mode === 'weak'
          ? { weak_themes: true, max_players: form.maxPlayers }
          : { type: form.type, scenario: form.scenario, max_players: form.maxPlayers }
      const res = await multiplayerApi.create(body)
      const roomId = res?.room_id
      if (roomId) {
        toast().success('Комната создана. Скопируйте ID и поделитесь с командой.')
        setShowCreate(false)
        setForm(initialForm)
        navigate(`/multiplayer/${roomId}`)
      } else {
        toast().error('Не удалось получить room_id')
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Не удалось создать комнату'
      toast().error(String(msg))
    } finally {
      setCreating(false)
    }
  }

  const handleJoin = async (roomId?: string) => {
    const rid = (roomId ?? joinId).trim()
    if (!rid) {
      toast().error('Введите ID комнаты')
      return
    }
    setJoining(true)
    try {
      await multiplayerApi.join(rid)
      toast().success('Вы присоединились к комнате')
      navigate(`/multiplayer/${rid}`)
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.response?.data?.message || 'Не удалось присоединиться'
      toast().error(String(msg))
    } finally {
      setJoining(false)
    }
  }

  const filteredScenarios = scenarios.filter((s) => (s.type ?? form.type) === form.type)

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Панель создания/join */}
      <div className="forge-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="forge-section-heading">Командные комнаты</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Один терминал на всех · лидер вводит команды · остальные наблюдают и обсуждают в чате
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={openCreate} className="forge-btn-primary cursor-pointer">
              + Создать комнату
            </button>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={joinId}
                onChange={(e) => setJoinId(e.target.value)}
                placeholder="ID комнаты"
                className="forge-input !py-2 !px-3 text-xs w-56"
              />
              <button
                type="button"
                onClick={() => handleJoin()}
                disabled={joining || !joinId.trim()}
                className="forge-btn-secondary cursor-pointer disabled:opacity-50"
              >
                {joining ? '...' : 'Присоединиться'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Модалка создания */}
      {showCreate ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button type="button" className="absolute inset-0 bg-black/70 cursor-pointer" onClick={() => setShowCreate(false)} aria-label="Закрыть" />
          <div className="relative w-full max-w-lg rounded-3xl landing-panel p-6">
            <h3 className="forge-heading-sm mb-4">Новая комната</h3>

            {/* Режим */}
            <div className="forge-tabs mb-4">
              <button
                type="button"
                className={`forge-tab ${form.mode === 'scenario' ? 'forge-tab--active' : ''}`}
                onClick={() => setForm((f) => ({ ...f, mode: 'scenario' }))}
              >
                По сценарию
              </button>
              <button
                type="button"
                className={`forge-tab ${form.mode === 'weak' ? 'forge-tab--active' : ''}`}
                onClick={() => setForm((f) => ({ ...f, mode: 'weak' }))}
              >
                Тренировка слабых мест
              </button>
            </div>

            {form.mode === 'scenario' ? (
              <>
                <div className="mb-4">
                  <div className="forge-filter-label mb-2">Тип</div>
                  <div className="forge-tabs">
                    <button
                      type="button"
                      className={`forge-tab ${form.type === 'chaos' ? 'forge-tab--active' : ''}`}
                      onClick={() => setForm((f) => ({ ...f, type: 'chaos', scenario: '' }))}
                    >
                      Chaos
                    </button>
                    <button
                      type="button"
                      className={`forge-tab ${form.type === 'lab' ? 'forge-tab--active' : ''}`}
                      onClick={() => setForm((f) => ({ ...f, type: 'lab', scenario: '' }))}
                    >
                      Lab
                    </button>
                  </div>
                </div>

                <div className="mb-4">
                  <div className="forge-filter-label mb-2">Сценарий</div>
                  {scenariosLoading ? (
                    <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)] py-3">
                      <Spinner size="sm" /> Загрузка…
                    </div>
                  ) : (
                    <select
                      value={form.scenario}
                      onChange={(e) => setForm((f) => ({ ...f, scenario: e.target.value }))}
                      className="forge-input w-full"
                    >
                      <option value="">— Выберите —</option>
                      {filteredScenarios.slice(0, 200).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title || s.name} · {s.difficulty || '—'}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </>
            ) : (
              <p className="text-sm text-[var(--text-secondary)] mb-4">
                Бэкенд проанализирует последние ошибки пользователя и подберёт сценарий по слабым темам.
                Нужно минимум несколько ошибок в упражнениях.
              </p>
            )}

            <div className="mb-5">
              <div className="forge-filter-label mb-2">Максимум участников</div>
              <input
                type="number"
                min={2}
                max={8}
                value={form.maxPlayers}
                onChange={(e) => setForm((f) => ({ ...f, maxPlayers: Math.max(2, Math.min(8, Number(e.target.value) || 4)) }))}
                className="forge-input w-32"
              />
            </div>

            <div className="flex gap-2 justify-end">
              <button type="button" className="forge-btn-secondary cursor-pointer" onClick={() => setShowCreate(false)} disabled={creating}>
                Отмена
              </button>
              <button type="button" className="forge-btn-primary cursor-pointer" onClick={handleCreate} disabled={creating}>
                {creating ? 'Создание…' : 'Создать'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Список комнат */}
      <div className="forge-panel p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="forge-section-heading">Активные комнаты</h3>
          <button type="button" className="forge-btn-ghost text-xs cursor-pointer" onClick={loadRooms}>
            Обновить
          </button>
        </div>

        {loading && rooms.length === 0 ? (
          <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)] py-6">
            <Spinner size="sm" /> Загрузка…
          </div>
        ) : rooms.length === 0 ? (
          <div className="forge-empty-state">
            <p className="text-sm text-[var(--text-secondary)]">Пока нет активных комнат. Создайте первую.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {rooms.map((r) => (
              <div key={r.room_id} className="forge-glass-card p-4">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                      {r.scenario_type === 'chaos' ? '⚡ Chaos' : r.scenario_type === 'lab' ? '🧪 Lab' : '🎯 Слабые места'}
                      {r.scenario_name ? ` · ${r.scenario_name}` : ''}
                    </div>
                    <div className="text-[10px] text-[var(--text-secondary)] forge-mono mt-0.5 truncate">
                      {r.room_id}
                    </div>
                  </div>
                  <span className="forge-chip forge-chip--muted shrink-0">
                    {r.current_players}/{r.max_players}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleJoin(r.room_id)}
                    disabled={joining || r.current_players >= r.max_players || r.status !== 'active'}
                    className="forge-btn-primary !text-xs !py-2 !px-4 cursor-pointer disabled:opacity-50"
                  >
                    {r.current_players >= r.max_players ? 'Заполнена' : 'Войти'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(r.room_id).then(
                        () => toast().success('ID скопирован'),
                        () => toast().error('Не удалось скопировать'),
                      )
                    }}
                    className="forge-btn-ghost text-xs cursor-pointer"
                  >
                    Копировать ID
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}