import type React from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../services/api'
import Spinner from './Common/Spinner'
import { toast } from '../store/toastStore'

type AIExplainProps = {
  command: string
}

export default function AIExplain({ command }: AIExplainProps): React.ReactElement | null {
  const { t } = useTranslation()
  const [explanation, setExplanation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleExplain = async () => {
    setLoading(true)
    setError('')

    try {
      const response = (await api.post('/ai/explain', { command })) as any
      setExplanation(String(response?.data?.explanation || ''))
      toast().success(t('ai.ready'))
    } catch (err: any) {
      if (err?.response?.status === 429) {
        const msg = t('ai.rateLimit')
        setError(msg)
        toast().error(msg)
      } else {
        const msg = err?.response?.data?.error || t('ai.failed')
        setError(msg)
        toast().error(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  if (!command) {
    return null
  }

  return (
    <div className="p-4 rounded-2xl glass-chip">
      <button
        onClick={handleExplain}
        disabled={loading}
        className="min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl font-bold text-white glass-btn glass-accent glass-focus disabled:opacity-50"
      >
        {loading ? (
          <>
            <Spinner size="sm" />
            {t('ai.explaining')}
          </>
        ) : (
          t('ai.explain')
        )}
      </button>

      {error && <div className="text-[#a1a1aa] dark:text-[#d4d4d8] mt-2">{error}</div>}

      {explanation && (
        <div className="mt-4 p-4 rounded-2xl glass-panel">
          <p className="text-slate-800 dark:text-white/85 whitespace-pre-wrap">{explanation}</p>
        </div>
      )}
    </div>
  )
}
