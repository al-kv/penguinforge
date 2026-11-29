import { useEffect, useState } from 'react'
import SandboxModal from '../components/SandboxModal'
import { findingsApi, type FindingDraft } from '../services/findingsApi'
import { toast } from '../store/toastStore'

type Active = {
  name: string
  title: string
  description: string
  scripts: Record<string, string>
  sandboxType: string
  requiresSystemd: boolean
}

export default function Findings() {
  const [items, setItems] = useState<FindingDraft[]>([])
  const [loading, setLoading] = useState(true)
  const [opening, setOpening] = useState('')
  const [active, setActive] = useState<Active | null>(null)

  useEffect(() => {
    findingsApi
      .list()
      .then((r) => setItems(Array.isArray(r.data) ? r.data : []))
      .catch(() => toast().error('Не удалось загрузить находки'))
      .finally(() => setLoading(false))
  }, [])

  const open = async (f: FindingDraft) => {
    setOpening(f.filename)
    try {
      const r = await findingsApi.get(f.filename)
      const d = r.data
      const setup = d.action_cmd || ''
      const check = d.check_cmd || ''
      const asScript = (cmd: string) => (cmd.startsWith('#!') ? cmd : '#!/bin/bash\n' + cmd)
      if (!setup || !check) {
        toast().error('В черновике нет команд запуска или проверки')
        return
      }
      const text = (setup + '\n' + check).toLowerCase()
      let sandboxType = ''
      let requiresSystemd = false
      if (text.includes('systemctl') || text.includes('/etc/systemd')) {
        requiresSystemd = true
      } else if (text.includes('kubectl')) {
        sandboxType = 'k8s'
      } else if (text.includes('docker ')) {
        sandboxType = 'docker'
      } else if (text.includes('terraform')) {
        sandboxType = 'terraform'
      }
      setActive({
        name: d.title || f.title,
        title: d.title || f.title,
        description: d.description || '',
        scripts: { 'setup.sh': asScript(setup), 'check.sh': asScript(check) },
        sandboxType,
        requiresSystemd,
      })
    } catch (e: any) {
      toast().error(e?.response?.data?.error || 'Не удалось открыть сценарий')
    } finally {
      setOpening('')
    }
  }

  if (loading) return <div className="p-8">Загрузка…</div>

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold">Находки</h1>
      <p className="text-sm opacity-70 mt-2">Сценарии, найденные ботом в реальных инцидентах.</p>

      {items.length === 0 && (
        <p className="mt-6 opacity-60">Пока пусто — бот ищет каждую ночь.</p>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((f) => (
          <div key={f.id} className="rounded-2xl border p-5" style={{ borderColor: 'var(--glass-border)' }}>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs opacity-60">{f.level}</div>
              <div className="flex items-center gap-2">
                {f.check_status === 'ok' && (
                  <span className="text-[10px] uppercase tracking-wide rounded-full border px-2 py-0.5 opacity-80">
                    Проверено
                  </span>
                )}
                {(f.check_status === 'warn' || f.check_status === 'broken') && (
                  <span
                    className="text-[10px] uppercase tracking-wide rounded-full border px-2 py-0.5 opacity-80"
                    title={f.check_note || ''}
                  >
                    На доработке
                  </span>
                )}
                {f.runnable === false && (
                  <span
                    className="text-[10px] uppercase tracking-wide rounded-full border px-2 py-0.5 opacity-70"
                    style={{ borderColor: 'var(--glass-border)' }}
                  >
                    Скоро
                  </span>
                )}
              </div>
            </div>
            <h3 className="font-semibold mt-1">{f.title}</h3>
            <p className="text-sm opacity-70 mt-2">{f.description}</p>
            <div
              title={
                f.runnable === false
                  ? (f.reason || 'Сценарий в разработке')
                  : f.check_status === 'warn' || f.check_status === 'broken'
                    ? (f.check_note || 'Сценарий на доработке')
                    : undefined
              }
            >
              <button
                onClick={() => open(f)}
                disabled={
                  opening === f.filename ||
                  f.runnable === false ||
                  f.check_status === 'warn' ||
                  f.check_status === 'broken'
                }
                className="mt-4 w-full rounded-full py-2 text-sm font-bold text-white disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  background:
                    f.runnable === false || f.check_status === 'warn' || f.check_status === 'broken'
                      ? 'var(--glass-border)'
                      : 'var(--btn-gradient)',
                }}
              >
                {opening === f.filename
                  ? 'Открываю…'
                  : f.runnable === false
                    ? 'Скоро'
                    : f.check_status === 'warn' || f.check_status === 'broken'
                      ? 'На доработке'
                      : 'Попробовать'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {active && (
        <div className="fixed inset-0 z-[100] bg-black/70 overflow-y-auto p-4">
          <div className="max-w-6xl mx-auto">
            <SandboxModal
              type="rws"
              scenarioName={active.name}
              scenarioTitle={active.title}
              scenarioDescription={active.description}
              trackPathProgress={false}
              customData={{ scripts: active.scripts, sandbox_type: active.sandboxType || null, requires_systemd: active.requiresSystemd, description: active.description, run_setup: true }}
              onClose={() => setActive(null)}
            />
          </div>
        </div>
      )}
    </div>
  )
}
