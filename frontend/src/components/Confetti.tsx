import { motion, useAnimation } from 'motion/react'
import { useEffect } from 'react'

interface ConfettiProps {
  active: boolean
}

const colors = ['#ff2d75', '#a855f7', '#a1a1aa', '#a1a1aa', '#a1a1aa', '#a1a1aa']

function ConfettiPiece({ delay, x, color }: { delay: number; x: number; color: string }) {
  return (
    <motion.div
      initial={{ y: -20, x, opacity: 1, scale: 1, rotate: 0 }}
      animate={{
        y: [null, 300 + Math.random() * 200],
        x: [null, x + (Math.random() - 0.5) * 200],
        opacity: [null, 0],
        scale: [null, 0.5],
        rotate: [null, Math.random() * 720 - 360],
      }}
      transition={{
        duration: 2 + Math.random(),
        delay,
        ease: 'easeOut',
      }}
      style={{
        position: 'absolute',
        top: 0,
        width: 8 + Math.random() * 6,
        height: 8 + Math.random() * 6,
        backgroundColor: color,
        borderRadius: Math.random() > 0.5 ? '50%' : '2px',
      }}
    />
  )
}

export default function Confetti({ active }: ConfettiProps) {
  const controls = useAnimation()

  useEffect(() => {
    if (active) {
      controls.start('visible')
    }
  }, [active, controls])

  if (!active) return null

  const pieces = Array.from({ length: 50 }, (_, i) => ({
    id: i,
    delay: Math.random() * 0.5,
    x: Math.random() * (typeof window !== 'undefined' ? window.innerWidth : 1000),
    color: colors[Math.floor(Math.random() * colors.length)],
  }))

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        pointerEvents: 'none',
        zIndex: 9999,
        overflow: 'hidden',
      }}
    >
      {pieces.map((piece) => (
        <ConfettiPiece
          key={piece.id}
          delay={piece.delay}
          x={piece.x}
          color={piece.color}
        />
      ))}
    </div>
  )
}
