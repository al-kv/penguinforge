import { useCallback, useEffect, useState } from 'react'

/** Блокировка кнопки генерации после HTTP 429 (лимит 3 запроса/мин). */
export function useGeneratorRateLimit(cooldownSec = 60) {
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)

  useEffect(() => {
    if (!cooldownUntil) {
      setSecondsLeft(0)
      return
    }

    const tick = () => {
      const left = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000))
      setSecondsLeft(left)
      if (left <= 0) setCooldownUntil(null)
    }

    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [cooldownUntil])

  const startCooldown = useCallback(() => {
    setCooldownUntil(Date.now() + cooldownSec * 1000)
  }, [cooldownSec])

  const isRateLimited = secondsLeft > 0

  return { isRateLimited, secondsLeft, startCooldown }
}
