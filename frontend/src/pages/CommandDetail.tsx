import type React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import api from '../services/api'
import Spinner from '../components/Common/Spinner'
import { IconBook } from '../components/Common/ForgeIcons'
import { toast } from '../store/toastStore'

type RouteParams = {
  id?: string
}

type Command = {
  id: string
  name: string
  description: string
  syntax: string
  examples: string[]
  category: string
  difficulty: string
}

export default function CommandDetail(): React.ReactElement {
  const { t } = useTranslation()
  const params = useParams<RouteParams>()

  const initialCommand = useMemo(() => {
    const raw = params.id || ''
    try {
      return decodeURIComponent(raw)
    } catch {
      return raw
    }
  }, [params.id])

  const [command, setCommand] = useState(initialCommand)
  const [data, setData] = useState<Command | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchCommand = useCallback(async () => {
    const id = initialCommand
    if (!id) {
      setLoading(false)
      setData(null)
      return
    }

    setLoading(true)
    setError('')
    try {
      const res = (await api.get(`/commands/${encodeURIComponent(id)}`)) as any
      const payload = (res?.data || null) as Command | null
      setData(payload)
      if (payload?.name) {
        setCommand(payload.name)
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || t('commandDetail.fetchFailed', 'Не удалось загрузить команду')
      setError(msg)
      toast().error(msg)
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [initialCommand, t])

  useEffect(() => {
    fetchCommand()
  }, [fetchCommand])

  return (
    <div className="app-page-shell max-w-3xl">
      <div className="flex items-start justify-between gap-4 mb-8">
        <div>
          <p className="forge-eyebrow">Справка</p>
          <h1 className="page-title mt-1">{t('commandDetail.title')}</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">{t('commandDetail.id', { id: params.id })}</p>
        </div>
        <button type="button" onClick={fetchCommand} className="forge-btn-secondary cursor-pointer shrink-0">
          {t('common.refresh')}
        </button>
      </div>

      {loading && (
        <div className="forge-panel p-6 inline-flex items-center gap-3">
          <Spinner />
          <span className="text-[var(--text-secondary)]">{t('common.loading')}</span>
        </div>
      )}

      {error && !loading && <div className="forge-alert forge-alert--error mb-4">{error}</div>}

      {!loading && data && (
        <div className="forge-panel p-6 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <code className="text-lg font-bold text-[var(--icon-accent)] forge-mono px-2.5 py-1 rounded-lg border border-[var(--glass-border)] bg-[var(--icon-accent-soft)]">
                {data.name}
              </code>
              <Link
                to={`/man/${encodeURIComponent(data.name)}`}
                className="forge-btn-secondary !py-2 !px-3 text-xs cursor-pointer"
                title="Открыть MAN"
              >
                <IconBook className="w-3.5 h-3.5" />
                Полный MAN
              </Link>
            </div>
            <div className="text-xs text-[var(--text-secondary)] forge-mono">
              {data.category} · {data.difficulty}
            </div>
          </div>

          <p className="text-[var(--text-secondary)] mb-5 leading-relaxed">{data.description}</p>

          <div className="mb-5">
            <div className="forge-field-label mb-2">
              {t('commands.syntax', 'Синтаксис')}
            </div>
            <pre className="forge-mono text-sm rounded-xl p-4 overflow-auto border border-[var(--glass-border)] bg-[var(--glass-bg)]">
              {data.syntax}
            </pre>
          </div>

          <div>
            <div className="forge-field-label mb-2">
              {t('commands.examples', 'Примеры')}
            </div>
            <div className="space-y-2">
              {(Array.isArray(data.examples) ? data.examples : []).map((ex, idx) => (
                <pre
                  key={idx}
                  className="forge-mono text-sm rounded-xl p-3 overflow-auto border border-[var(--glass-border)] bg-[var(--glass-bg)]"
                >
                  {ex}
                </pre>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="forge-panel p-6">
        <label className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
          {t('commandDetail.commandLabel')}
        </label>
        <input
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          placeholder={t('commandDetail.placeholder')}
          className="forge-input forge-mono"
        />
      </div>
    </div>
  )
}
