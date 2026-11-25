import type React from 'react'
import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { guildsApi } from '../services/api'
import { toast } from '../store/toastStore'
import { useAuthStore } from '../store/authStore'
import type { LayoutOutletContext } from '../components/Layout/Layout'
import GuildPanel from '../components/Guild/GuildPanel'

export default function Guilds(): React.ReactElement {
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const currentUserId = user?.id != null ? String(user.id) : undefined

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [creating, setCreating] = useState(false)
  const [joinId, setJoinId] = useState('')
  const [joining, setJoining] = useState(false)
  const [myGuildId, setMyGuildId] = useState<string>(() => {
    try {
      return localStorage.getItem('my_guild_id') || ''
    } catch {
      return ''
    }
  })

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">Гильдии</h1>
        <p className="app-shell-subtitle">Объединяйтесь с командой — общий чат и будущие совместные задачи</p>
      </div>,
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) {
      toast().error('Введите название')
      return
    }
    setCreating(true)
    try {
      const res = await guildsApi.create(n, description.trim())
      if (res?.guild_id) {
        setMyGuildId(res.guild_id)
        try {
          localStorage.setItem('my_guild_id', res.guild_id)
        } catch {
          /* ignore */
        }
        toast().success(`Гильдия создана: ${res.guild_id.slice(0, 8)}`)
        setName('')
        setDescription('')
      } else {
        toast().error('Бэк не вернул guild_id')
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Не удалось создать гильдию'
      toast().error(String(msg))
    } finally {
      setCreating(false)
    }
  }

  const handleJoin = async (gid?: string) => {
    const id = (gid ?? joinId).trim()
    if (!id) {
      toast().error('Введите ID гильдии')
      return
    }
    setJoining(true)
    try {
      await guildsApi.join(id)
      setMyGuildId(id)
      try {
        localStorage.setItem('my_guild_id', id)
      } catch {
        /* ignore */
      }
      toast().success('Вы присоединились')
      navigate(`/guilds/${id}`)
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Не удалось присоединиться'
      toast().error(String(msg))
    } finally {
      setJoining(false)
    }
  }

  const copyId = (id: string) => {
    navigator.clipboard.writeText(id).then(
      () => toast().success('ID скопирован'),
      () => toast().error('Не удалось скопировать'),
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {myGuildId ? (
        <>
          <div className="forge-panel p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-[var(--text-secondary)]">Ваша гильдия</div>
              <div className="text-sm font-bold text-[var(--text-primary)] forge-mono truncate">{myGuildId}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={() => copyId(myGuildId)} className="forge-btn-ghost text-xs cursor-pointer">
                Копировать
              </button>
              <button
                type="button"
                onClick={() => navigate(`/guilds/${myGuildId}`)}
                className="forge-btn-primary !text-xs !py-2 !px-4 cursor-pointer"
              >
                Открыть чат →
              </button>
            </div>
          </div>

          <GuildPanel guildId={myGuildId} currentUserId={currentUserId} />
        </>
      ) : null}

      <div className="forge-panel p-5">
        <h2 className="forge-section-heading mb-3">Создать гильдию</h2>
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="forge-field-label">Название</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Например: DevOps Penguins"
              className="forge-input w-full"
              maxLength={100}
            />
          </div>
          <div>
            <label className="forge-field-label">Описание (опционально)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Короткое описание вашей команды"
              className="forge-input w-full min-h-[80px]"
              maxLength={500}
            />
          </div>
          <button
            type="submit"
            disabled={creating || !name.trim()}
            className="forge-btn-primary cursor-pointer disabled:opacity-50"
          >
            {creating ? 'Создание…' : 'Создать гильдию'}
          </button>
        </form>
      </div>

      <div className="forge-panel p-5">
        <h2 className="forge-section-heading mb-3">Присоединиться к гильдии</h2>
        <p className="text-xs text-[var(--text-secondary)] mb-3">
          Получите ID гильдии от её создателя и вставьте сюда.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={joinId}
            onChange={(e) => setJoinId(e.target.value)}
            placeholder="guild_id"
            className="forge-input flex-1 forge-mono text-sm"
          />
          <button
            type="button"
            onClick={() => handleJoin()}
            disabled={joining || !joinId.trim()}
            className="forge-btn-secondary cursor-pointer disabled:opacity-50"
          >
            {joining ? '…' : 'Вступить'}
          </button>
        </div>
      </div>
    </div>
  )
}
