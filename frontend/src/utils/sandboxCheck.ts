import type { SandboxCheckResponse } from '../services/api'

/** Подсказка из output check.sh показывается только после стольких неудачных проверок */
export const SANDBOX_CHECK_HINT_AFTER_ATTEMPTS = 3

const CHECK_FAIL_OUTPUT_RE =
  /\b(FAIL(?:ED|URE)?|CHECK FAILED|TESTS FAILED|не пройден(?:а|о)?|ошибка проверки|exit code [1-9])\b/i

function unwrapRecord(data: unknown): Record<string, unknown> {
  let raw = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  for (const key of ['data', 'result', 'check'] as const) {
    const nested = raw[key]
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      raw = { ...raw, ...(nested as Record<string, unknown>) }
    }
  }
  return raw
}

function readExplicitSuccess(raw: Record<string, unknown>): boolean | null {
  if (
    raw.success === false ||
    raw.success === 0 ||
    raw.success === 'false' ||
    raw.success === '0' ||
    raw.passed === false ||
    raw.ok === false ||
    raw.status === 'failed' ||
    raw.status === 'error'
  ) {
    return false
  }

  if (
    raw.success === true ||
    raw.success === 1 ||
    raw.success === 'true' ||
    raw.success === '1' ||
    raw.passed === true ||
    raw.passed === 1 ||
    raw.ok === true ||
    raw.status === 'passed' ||
    raw.status === 'success'
  ) {
    return true
  }

  return null
}

export function shouldRevealSandboxCheckHint(success: boolean, failedAttempts: number): boolean {
  return success || failedAttempts >= SANDBOX_CHECK_HINT_AFTER_ATTEMPTS
}

export function sandboxCheckHintLockedMessage(failedAttempts: number): string {
  const left = SANDBOX_CHECK_HINT_AFTER_ATTEMPTS - failedAttempts
  if (left <= 0) return ''
  const word = left === 1 ? 'попытки' : 'попыток'
  return `Подсказка появится после ещё ${left} ${word}`
}

/** Нормализует ответ POST /sandbox/check/<session_id>. */
export function normalizeSandboxCheckResponse(data: unknown): SandboxCheckResponse {
  const raw = unwrapRecord(data)
  const output = String(raw.output ?? raw.message ?? raw.stderr ?? raw.stdout ?? '').trim()
  const explicit = readExplicitSuccess(raw)
  let success = explicit === true

  // Бэкенд иногда отдаёт success:true, хотя в output явный FAIL.
  if (success && output && CHECK_FAIL_OUTPUT_RE.test(output)) {
    success = false
  }

  const xpRaw = Number(raw.xp_earned ?? raw.xp ?? 0)
  const xp = Number.isFinite(xpRaw) ? xpRaw : 0

  const explanationRaw = raw.explanation
  const explanation =
    typeof explanationRaw === 'string' && explanationRaw.trim() ? explanationRaw.trim() : null

  return {
    success,
    output,
    xp_earned: success ? xp : 0,
    explanation,
  }
}

export function formatSandboxCheckSuccessMessage(result: SandboxCheckResponse): string {
  const xpPart = result.xp_earned > 0 ? ` +${result.xp_earned} XP` : ''
  if (!result.output) return `Задание выполнено!${xpPart}`
  const snippet = result.output.length > 180 ? `${result.output.slice(0, 180)}…` : result.output
  return `Задание выполнено!${xpPart}\n${snippet}`
}

export function formatSandboxCheckFailureMessage(
  result: SandboxCheckResponse,
  failedAttempts = SANDBOX_CHECK_HINT_AFTER_ATTEMPTS,
): string {
  if (!shouldRevealSandboxCheckHint(false, failedAttempts)) {
    return 'Проверка не прошла. Попробуйте ещё раз.'
  }
  if (!result.output) return 'Проверка не прошла. Выполните задание и попробуйте снова.'
  const snippet = result.output.length > 220 ? `${result.output.slice(0, 220)}…` : result.output
  return `Проверка не прошла: ${snippet}`
}
