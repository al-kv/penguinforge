import type React from 'react'
import type { SandboxCheckResponse } from '../services/api'
import {
  sandboxCheckHintLockedMessage,
  shouldRevealSandboxCheckHint,
} from '../utils/sandboxCheck'

type Props = {
  result: SandboxCheckResponse
  failedAttempts: number
  variant?: 'bar' | 'card'
  successLabel?: string
  failedLabel?: string
  className?: string
}

export default function SandboxCheckResultPanel({
  result,
  failedAttempts,
  variant = 'bar',
  successLabel = 'Задание выполнено!',
  failedLabel = 'Проверка не прошла',
  className = '',
}: Props): React.ReactElement {
  const showOutput = shouldRevealSandboxCheckHint(result.success, failedAttempts)
  const lockedMessage = !result.success ? sandboxCheckHintLockedMessage(failedAttempts) : ''

  const content = (
    <>
      <div className="flex items-center gap-2 mb-1">
        {result.success ? (
          <svg className="w-4 h-4 text-[var(--status-ok)]" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
          </svg>
        ) : (
          <svg className="w-4 h-4 text-[var(--status-error)]" fill="currentColor" viewBox="0 0 24 24">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        )}
        <span
          className={`text-xs font-bold ${result.success ? 'text-[var(--status-ok)]' : 'text-[var(--status-error)]'}`}
        >
          {result.success ? successLabel : failedLabel}
        </span>
        {result.success && result.xp_earned > 0 && (
          <span className="text-xs font-semibold text-[var(--status-ok)] ml-2">+{result.xp_earned} XP</span>
        )}
      </div>
      {showOutput && result.output ? (
        <pre className="text-[11px] text-[var(--text-secondary)] whitespace-pre-wrap">{result.output}</pre>
      ) : lockedMessage ? (
        <p className="text-[11px] text-[var(--text-secondary)] opacity-80">{lockedMessage}</p>
      ) : null}
      {!result.success && result.explanation ? (
        <div
          className="mt-2 rounded-lg p-2.5 text-[11px] leading-relaxed"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--icon-accent) 10%, transparent)',
            borderLeft: '3px solid var(--icon-accent)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="font-semibold mb-1" style={{ color: 'var(--icon-accent)' }}>
            🤖 AI-тьютор объясняет:
          </div>
          <div className="whitespace-pre-wrap">{result.explanation}</div>
        </div>
      ) : null}
      {!result.success && result.xp_earned > 0 && (
        <div className="text-xs font-semibold text-[var(--status-ok)] mt-1">+{result.xp_earned} XP</div>
      )}
    </>
  )

  if (variant === 'card') {
    return (
      <div
        className={`rounded-2xl p-4 border ${className}`}
        style={
          result.success
            ? { borderColor: 'rgba(16, 185, 129, 0.30)', backgroundColor: 'rgba(16, 185, 129, 0.06)' }
            : { borderColor: 'rgba(239, 68, 68, 0.30)', backgroundColor: 'rgba(239, 68, 68, 0.06)' }
        }
      >
        {content}
      </div>
    )
  }

  return (
    <div
      className={`px-4 py-3 border-t shrink-0 ${className}`}
      style={
        result.success
          ? { borderColor: 'var(--accent-green-soft)', backgroundColor: 'var(--accent-green-soft)' }
          : { borderColor: 'var(--accent-red-soft)', backgroundColor: 'var(--accent-red-soft)' }
      }
    >
      {content}
    </div>
  )
}
