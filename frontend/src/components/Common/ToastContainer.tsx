import type React from 'react'
import { useTranslation } from 'react-i18next'
import { useToastStore } from '../../store/toastStore'

type ToastType = 'success' | 'error' | 'info'

type ToastItem = {
  id: string
  type: ToastType
  message: string
}

export default function ToastContainer(): React.ReactElement {
  const { t } = useTranslation()
  const toasts = useToastStore((s: any) => s.toasts) as ToastItem[]
  const removeToast = useToastStore((s: any) => s.removeToast) as (id: string) => void

  const getToastAccent = (type: ToastType) => {
    if (type === 'success') return 'var(--accent-green)'
    if (type === 'error') return 'var(--accent-red)'
    return 'var(--icon-accent)'
  }

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 w-[min(92vw,420px)]">
      {toasts.map((toastItem) => (
        (() => {
          const accent = getToastAccent(toastItem.type)
          return (
        <div
          key={toastItem.id}
          className="glass-panel toast-panel rounded-2xl p-4 text-sm"
          style={{ borderColor: 'var(--glass-border)' }}
          role="status"
        >
          <div className="flex items-start justify-between gap-3">
            <div
              className="font-semibold"
              style={{ color: accent }}
            >
              {toastItem.type === 'success'
                ? t('common.success')
                : toastItem.type === 'error'
                  ? t('common.error')
                  : t('common.info')}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toastItem.id)}
              className="transition-colors"
              style={{ color: 'var(--text-secondary)' }}
              aria-label={t('common.close')}
            >
              ✕
            </button>
          </div>
          <div className="mt-1 whitespace-pre-wrap text-[var(--text-primary)]">{toastItem.message}</div>
        </div>
          )
        })()
      ))}
    </div>
  )
}
