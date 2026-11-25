import type { SpringOptions } from 'motion/react'
import type React from 'react'
import { useRef } from 'react'
import { motion, useMotionValue, useSpring } from 'motion/react'

export interface TiltedCardProps {
  children: React.ReactNode
  containerHeight?: React.CSSProperties['height']
  containerWidth?: React.CSSProperties['width']
  scaleOnHover?: number
  rotateAmplitude?: number
  tiltMultiplier?: number
  showMobileWarning?: boolean
  showTooltip?: boolean
  captionText?: string
  className?: string
  glow?: boolean
  glowRadiusClassName?: string
}

const springValues: SpringOptions = {
  damping: 60,
  stiffness: 90,
  mass: 2.8,
  restDelta: 0.001,
  restSpeed: 0.01,
}

export default function TiltedCard({
  children,
  containerHeight = 'auto',
  containerWidth = '100%',
  scaleOnHover = 1.05,
  rotateAmplitude = 12,
  tiltMultiplier = 0.65,
  showMobileWarning = false,
  showTooltip = false,
  captionText = '',
  className = '',
  glow = true,
  glowRadiusClassName = 'rounded-2xl',
}: TiltedCardProps) {
  const ref = useRef<HTMLElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotateXTarget = useMotionValue(0)
  const rotateYTarget = useMotionValue(0)
  const scaleTarget = useMotionValue(1)

  const rotateX = useSpring(rotateXTarget, springValues)
  const rotateY = useSpring(rotateYTarget, springValues)
  const scale = useSpring(scaleTarget, springValues)
  const opacity = useSpring(0)
  const rotateFigcaption = useSpring(0, {
    stiffness: 350,
    damping: 30,
    mass: 1,
  })

  const lastY = useRef(0)

  function clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value))
  }

  function handleMouse(e: React.MouseEvent<HTMLElement>) {
    if (!ref.current) return

    const rect = ref.current.getBoundingClientRect()
    const offsetX = e.clientX - rect.left - rect.width / 2
    const offsetY = e.clientY - rect.top - rect.height / 2

    const nx = rect.width ? offsetX / (rect.width / 2) : 0
    const ny = rect.height ? offsetY / (rect.height / 2) : 0
    const cx = clamp(nx, -1, 1)
    const cy = clamp(ny, -1, 1)

    const rotationX = cy * -rotateAmplitude
    const rotationY = cx * rotateAmplitude

    rotateXTarget.set(rotationX * tiltMultiplier)
    rotateYTarget.set(rotationY * tiltMultiplier)

    x.set(e.clientX - rect.left)
    y.set(e.clientY - rect.top)

    const velocityY = offsetY - lastY.current
    rotateFigcaption.set(-velocityY * 0.6)
    lastY.current = offsetY
  }

  function handleMouseEnter() {
    scaleTarget.set(scaleOnHover)
    opacity.set(1)
  }

  function handleMouseLeave() {
    opacity.set(0)
    scaleTarget.set(1)
    rotateXTarget.set(0)
    rotateYTarget.set(0)
    rotateFigcaption.set(0)
  }

  return (
    <figure
      ref={ref}
      className={`group relative w-full [perspective:800px] flex flex-col items-center justify-center ${className}`.trim()}
      style={{
        height: containerHeight,
        width: containerWidth,
      }}
      onMouseMove={handleMouse}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {showMobileWarning && (
        <div className="absolute top-4 text-center text-sm block sm:hidden text-white/80">
          This effect is not optimized for mobile. Check on desktop.
        </div>
      )}

      <motion.div
        className="relative z-[1] [transform-style:preserve-3d]"
        style={{
          rotateX,
          rotateY,
          scale,
        }}
      >
        <div className="relative [transform:translateZ(0)]">
          {glow && (
            <div
              className={`pointer-events-none absolute inset-0 z-[5] ${glowRadiusClassName} opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100`}
              style={
                {
                  padding: '2px',
                  background:
                    'linear-gradient(90deg, rgba(99,102,241,0.70), rgba(56,189,248,0.55), rgba(16,185,129,0.50))',
                  WebkitMask:
                    'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
                  WebkitMaskComposite: 'xor',
                  maskComposite: 'exclude',
                } as React.CSSProperties
              }
            />
          )}
          <div className="relative z-[1]">{children}</div>
        </div>
      </motion.div>

      {showTooltip && (
        <motion.figcaption
          className="pointer-events-none absolute left-0 top-0 rounded-[4px] bg-white px-[10px] py-[4px] text-[10px] text-[#2d2d2d] opacity-0 z-[3] hidden sm:block"
          style={{
            x,
            y,
            opacity,
            rotate: rotateFigcaption,
          }}
        >
          {captionText}
        </motion.figcaption>
      )}
    </figure>
  )
}
