import type React from 'react'
import { motion } from 'motion/react'

export interface SpinnerProps {
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

export default function Spinner({ className = '', size = 'md' }: SpinnerProps): React.ReactElement {
  const dim   = size === 'sm' ? 18 : size === 'lg' ? 56 : 36
  const thick = size === 'sm' ? 2  : 3
  const inner = Math.round(dim * 0.58)

  return (
    <span
      className={`relative inline-flex flex-shrink-0 items-center justify-center ${className}`}
      style={{ width: dim, height: dim }}
      aria-label="Загрузка"
    >
      {/* Outer track */}
      <span
        className="absolute inset-0 rounded-full"
        style={{ border: `${thick}px solid rgba(255,255,255,0.07)` }}
      />
      {/* Outer arc — вращается по часовой */}
      <motion.span
        className="absolute inset-0 rounded-full"
        style={{
          border: `${thick}px solid transparent`,
          borderTopColor: 'var(--icon-accent)',
          borderRightColor: 'color-mix(in srgb, var(--icon-accent) 25%, transparent)',
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
      />

      {/* Inner track */}
      {size !== 'sm' && (
        <span
          className="absolute rounded-full"
          style={{ width: inner, height: inner, border: `${thick - 1}px solid rgba(255,255,255,0.05)` }}
        />
      )}
      {/* Inner arc — вращается против часовой, другой цвет */}
      {size !== 'sm' && (
        <motion.span
          className="absolute rounded-full"
          style={{
            width: inner, height: inner,
            border: `${thick - 1}px solid transparent`,
            borderBottomColor: 'var(--chart-accent-2)',
            borderLeftColor: 'color-mix(in srgb, var(--chart-accent-2) 25%, transparent)',
          }}
          animate={{ rotate: -360 }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
        />
      )}

      {/* Центральная точка для lg */}
      {size === 'lg' && (
        <motion.span
          className="absolute rounded-full"
          style={{ width: 6, height: 6, background: 'var(--icon-accent)' }}
          animate={{ scale: [1, 1.6, 1], opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
    </span>
  )
}
