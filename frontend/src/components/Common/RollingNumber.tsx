import type React from 'react'
import { useEffect, useState } from 'react'

type RollingNumberProps = {
  value: number
  className?: string
  durationMs?: number
  active?: boolean
}

/** Прокрутка цифр как в слот-машине, затем остановка на значении. */
export default function RollingNumber({
  value,
  className = '',
  durationMs = 1200,
  active = true,
}: RollingNumberProps): React.ReactElement {
  const safeValue = Math.max(0, Math.floor(value))
  const [display, setDisplay] = useState(() => (active ? 0 : safeValue))

  useEffect(() => {
    if (!active) {
      setDisplay(safeValue)
      return
    }

    const digits = Math.max(1, String(safeValue).length)
    const scrambleMax = Math.max(safeValue, 10 ** digits - 1, 9)
    const scrambleEnd = durationMs * 0.72

    let frameId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const elapsed = now - start

      if (elapsed < scrambleEnd) {
        setDisplay(Math.floor(Math.random() * (scrambleMax + 1)))
        frameId = window.requestAnimationFrame(tick)
        return
      }

      const settleProgress = Math.min((elapsed - scrambleEnd) / (durationMs - scrambleEnd), 1)
      const eased = 1 - (1 - settleProgress) ** 3
      setDisplay(Math.round(safeValue * eased))

      if (settleProgress < 1) {
        frameId = window.requestAnimationFrame(tick)
      } else {
        setDisplay(safeValue)
      }
    }

    setDisplay(0)
    frameId = window.requestAnimationFrame(tick)

    return () => window.cancelAnimationFrame(frameId)
  }, [active, durationMs, safeValue])

  return (
    <span className={`forge-num inline-block min-w-[1ch] text-center tabular-nums ${className}`}>
      {display.toLocaleString('ru-RU')}
    </span>
  )
}
