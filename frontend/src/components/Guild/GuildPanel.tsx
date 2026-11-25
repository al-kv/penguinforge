import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { guildsApi, sandboxApi, type SandboxScenario } from '../../services/api'
import type { GuildLeaderboardEntry, GuildMember, GuildQuest } from '../../services/api'
import { toast } from '../../store/toastStore'

export type GuildPanelTab = 'members' | 'leaderboard' | 'quests'
const TAB_LABELS: Record<GuildPanelTab, string> = { members: 'Участники', leaderboard: 'Лидерборд', quests: 'Квесты' }

export type GuildPanelProps = {
  guildId: string
  currentUserId?: string
  defaultTab?: GuildPanelTab
  hideTabBar?: boolean
  bare?: boolean
}

export default function GuildPanel({ guildId, currentUserId, defaultTab = 'members', hideTabBar = false, bare = false }: GuildPanelProps): React.ReactElement {
  const navigate = useNavigate()
  const [tab, setTab] = useState<GuildPanelTab>(defaultTab)
  const [members, setMembers] = useState<GuildMember[]>([])
  const [leaderboard, setLeaderboard] = useState<GuildLeaderboardEntry[]>([])
  const [quests, setQuests] = useState<GuildQuest[]>([])
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const [questTitle, setQuestTitle] = useState('')
  const [questDesc, setQuestDesc] = useState('')
  const [questUrl, setQuestUrl] = useState('')
  const [questXp, setQuestXp] = useState(100)
  const [creatingQuest, setCreatingQuest] = useState(false)
  const [kickingId, setKickingId] = useState<string | null>(null)
  const [availableLabs, setAvailableLabs] = useState<SandboxScenario[]>([])

  const isOwner = useMemo(() => Boolean(currentUserId && members.some((m) => m.user_id === currentUserId && m.role === 'leader')), [members, currentUserId])

  const loadMembers = useCallback(async () => {
    try { setMembers(await guildsApi.getMembers(guildId)) } catch (e: any) { setErr(String(e?.response?.data?.error || 'Ошибка загрузки участников')) }
  }, [guildId])

  useEffect(() => { void loadMembers() }, [loadMembers])

  // Загружаем список лаб И хаос-сценариев
  useEffect(() => {
    if (tab === 'quests' && isOwner && availableLabs.length === 0) {
      Promise.all([
        sandboxApi.getLabs().catch(() => []),
        sandboxApi.getChaos().catch(() => [])
      ]).then(([labs, chaos]) => {
        const formattedLabs = labs.map(l => ({ ...l, title: `[LAB] ${l.title}`, type: 'lab' as const }))
        const formattedChaos = chaos.map(c => ({ ...c, title: `[CHAOS] ${c.title}`, type: 'chaos' as const }))
        setAvailableLabs([...formattedLabs, ...formattedChaos])
      })
    }
  }, [tab, isOwner, availableLabs.length])

  useEffect(() => {
    if (tab === 'leaderboard') {
      setLoading(true); setErr(null)
      guildsApi.getLeaderboard(guildId).then(setLeaderboard).catch((e: any) => setErr(String(e?.response?.data?.error || 'Ошибка лидерборда'))).finally(() => setLoading(false))
    } else if (tab === 'quests') {
      setLoading(true); setErr(null)
      guildsApi.getQuests(guildId).then(setQuests).catch((e: any) => setErr(String(e?.response?.data?.error || 'Ошибка квестов'))).finally(() => setLoading(false))
    }
  }, [tab, guildId])

  const handleCreateQuest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!questTitle.trim()) return toast().error('Введите название')
  if (questUrl && !/^(lab|chaos):.+$/.test(questUrl)) {
    return toast().error('Некорректная привязка к заданию')
  }
    setCreatingQuest(true)
    try {
      await guildsApi.createQuest(guildId, {
        title: questTitle.trim(),
        description: questDesc.trim() || undefined,
        target_url: questUrl.trim() || undefined,
        xp_reward: Number(questXp) || 100
      })
      toast().success('Квест создан')
      setQuestTitle(''); setQuestDesc(''); setQuestUrl(''); setQuestXp(100)
      setQuests(await guildsApi.getQuests(guildId))
    } catch (err: any) {
      toast().error(String(err?.response?.data?.error || 'Ошибка создания'))
    } finally { setCreatingQuest(false) }
  }

  const handleCompleteQuest = async (questId: string) => {
    try {
      const res = await guildsApi.completeQuest(guildId, questId)
      toast().success(res.message)
      setQuests(await guildsApi.getQuests(guildId))
    } catch (err: any) {
      toast().error(String(err?.response?.data?.error || 'Ошибка выполнения'))
    }
  }

  const handleKick = async (userId: string, username: string) => {
    if (!window.confirm(`Исключить ${username}?`)) return
    setKickingId(userId)
    try { await guildsApi.kick(guildId, userId); toast().success('Исключен'); setMembers(await guildsApi.getMembers(guildId)) }
    catch (err: any) { toast().error(String(err?.response?.data?.error || 'Ошибка')) }
    finally { setKickingId(null) }
  }

  const content = (
    <>
      {!hideTabBar && (
        <div className="flex items-center gap-1 mb-4 border-b border-[var(--border-color,#2a2a2a)]">
          {(Object.keys(TAB_LABELS) as GuildPanelTab[]).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={'px-3 py-2 text-sm bg-transparent border-0 cursor-pointer -mb-px border-b-2 ' + (tab === t ? 'text-[var(--text-primary)] font-bold border-[var(--accent-color)]' : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]')}>
              {TAB_LABELS[t]}
            </button>
          ))}
        </div>
      )}

      {loading && <div className="text-xs text-[var(--text-secondary)]">Загрузка…</div>}
      {err && !loading && <div className="text-xs text-red-500">{err}</div>}

      {!loading && !err && tab === 'members' && (
        members.length === 0 ? <div className="text-xs text-[var(--text-secondary)]">Нет участников</div> : (
          <ul className="space-y-2">
            {members.map((m) => {
              const canKick = isOwner && m.role !== 'leader' && m.user_id !== currentUserId
              return (
                <li key={m.user_id} className="flex items-center justify-between gap-2 p-2 rounded border border-[var(--border-color,#2a2a2a)]">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text-primary)] truncate">{m.username}{m.role === 'leader' && <span className="ml-2 text-[10px] uppercase text-[var(--accent-color)]">лидер</span>}</div>
                    <div className="text-xs text-[var(--text-secondary)]">Уровень {m.level} · XP {m.xp}</div>
                  </div>
                  {canKick && <button type="button" onClick={() => handleKick(m.user_id, m.username)} disabled={kickingId === m.user_id} className="forge-btn-ghost text-xs cursor-pointer disabled:opacity-50 shrink-0">{kickingId === m.user_id ? '…' : 'Исключить'}</button>}
                </li>
              )
            })}
          </ul>
        )
      )}

      {!loading && !err && tab === 'leaderboard' && (
        leaderboard.length === 0 ? <div className="text-xs text-[var(--text-secondary)]">Пока нет данных</div> : (
          <ol className="space-y-2">
            {leaderboard.map((entry, i) => (
              <li key={`${entry.username}-${i}`} className="flex items-center justify-between gap-2 p-2 rounded border border-[var(--border-color,#2a2a2a)]">
                <div className="flex items-center gap-3 min-w-0"><span className="text-sm font-bold text-[var(--accent-color)] w-6 text-center">{i + 1}</span><span className="text-sm text-[var(--text-primary)] truncate">{entry.username}</span></div>
                <div className="text-xs text-[var(--text-secondary)] shrink-0">ур. {entry.level} · {entry.xp} XP</div>
              </li>
            ))}
          </ol>
        )
      )}

      {!loading && !err && tab === 'quests' && (
        <div className="space-y-4">
          {isOwner && (
            <form onSubmit={handleCreateQuest} className="space-y-2 p-3 rounded border border-[var(--border-color,#2a2a2a)]">
              <div className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wide">Новый квест</div>
              <input type="text" value={questTitle} onChange={(e) => setQuestTitle(e.target.value)} placeholder="Название квеста" className="forge-input w-full" maxLength={255} />
              <textarea value={questDesc} onChange={(e) => setQuestDesc(e.target.value)} placeholder="Описание (опционально)" className="forge-input w-full min-h-[60px]" maxLength={2000} />

              <select
                value={questUrl}
                onChange={(e) => setQuestUrl(e.target.value)}
                className="forge-input w-full text-sm cursor-pointer"
              >
                <option value="">-- Привязать к заданию (опционально) --</option>
                {availableLabs.map(lab => (
                  <option key={lab.id} value={`${lab.type}:${lab.id}`}>
                    {lab.title} ({lab.difficulty})
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <label className="text-xs text-[var(--text-secondary)]">XP:</label>
                <input type="number" value={questXp} onChange={(e) => setQuestXp(Number(e.target.value) || 0)} className="forge-input w-24" min={0} max={10000} />
                <button type="submit" disabled={creatingQuest || !questTitle.trim()} className="forge-btn-primary cursor-pointer disabled:opacity-50 ml-auto !text-xs !py-2 !px-4">{creatingQuest ? '…' : 'Создать'}</button>
              </div>
            </form>
          )}

          {quests.length === 0 ? <div className="text-xs text-[var(--text-secondary)]">Квестов пока нет</div> : (
            <ul className="space-y-2">
              {quests.map((q) => (
                <li key={q.id} className="p-3 rounded border border-[var(--border-color,#2a2a2a)]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-bold text-[var(--text-primary)]">{q.title}</div>
                    <div className="text-xs text-[var(--accent-color)] shrink-0">+{q.xp_reward} XP</div>
                  </div>
                  {q.description && <div className="text-xs text-[var(--text-secondary)] mt-1">{q.description}</div>}

                  <div className="flex gap-2 mt-3">
                    {q.target_url && !q.is_completed && (
                      <button
                        onClick={() => {
        const raw = q.target_url!
        const idx = raw.indexOf(':')
        const type = idx >= 0 ? raw.slice(0, idx) : 'lab'
        const id = idx >= 0 ? raw.slice(idx + 1) : raw
        if (!id) { toast().error('Квест повреждён: пустой id сценария'); return }
        const page = type === 'chaos' ? '/chaos' : '/lab'
        navigate(`${page}?scenario=${encodeURIComponent(id)}`)
      }}
                        className="forge-btn-secondary text-xs !py-1 !px-3 cursor-pointer inline-block text-center"
                      >
                        Перейти к заданию
                      </button>
                    )}
                    {!q.is_completed ? (
                      <button type="button" onClick={() => handleCompleteQuest(q.id)} className="forge-btn-primary text-xs !py-1 !px-3 cursor-pointer">
                        Выполнено
                      </button>
                    ) : (
                      <div className="text-[10px] uppercase text-green-500 font-bold self-center">Выполнен</div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  )

  return bare ? content : <div className="forge-panel p-5">{content}</div>
}
