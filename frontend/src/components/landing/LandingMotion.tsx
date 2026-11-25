import type React from 'react'
import { useRef } from 'react'
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type Variants,
} from 'framer-motion'

export const landingSpring = { type: 'spring' as const, stiffness: 260, damping: 28 }

export const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.07, delayChildren: 0.05 },
  },
}

export const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 28, filter: 'blur(6px)' },
  show: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: landingSpring,
  },
}

export const fadeLeftItem: Variants = {
  hidden: { opacity: 0, x: -36, filter: 'blur(4px)' },
  show: {
    opacity: 1,
    x: 0,
    filter: 'blur(0px)',
    transition: landingSpring,
  },
}

export const fadeRightItem: Variants = {
  hidden: { opacity: 0, x: 36, filter: 'blur(4px)' },
  show: {
    opacity: 1,
    x: 0,
    filter: 'blur(0px)',
    transition: landingSpring,
  },
}

type RevealProps = {
  children: React.ReactNode
  className?: string
  delay?: number
  direction?: 'up' | 'left' | 'right'
  once?: boolean
  amount?: number
}

export function LandingReveal({
  children,
  className = '',
  delay = 0,
  direction = 'up',
  once = true,
  amount = 0.2,
}: RevealProps): React.ReactElement {
  const reduceMotion = useReducedMotion()
  const variants =
    direction === 'left' ? fadeLeftItem : direction === 'right' ? fadeRightItem : fadeUpItem

  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : 'hidden'}
      whileInView="show"
      viewport={{ once, amount }}
      variants={variants}
      transition={{ ...landingSpring, delay }}
    >
      {children}
    </motion.div>
  )
}

type SectionHeaderProps = {
  eyebrow: string
  title: React.ReactNode
  description?: string
  align?: 'center' | 'left'
  className?: string
}

export function LandingSectionHeader({
  eyebrow,
  title,
  description,
  align = 'center',
  className = '',
}: SectionHeaderProps): React.ReactElement {
  const alignClass = align === 'center' ? 'text-center mx-auto' : 'text-left'

  return (
    <LandingReveal className={`max-w-2xl mb-14 ${alignClass} ${className}`}>
      <p className="landing-section-eyebrow">{eyebrow}</p>
      <h2 className="landing-section-title landing-display mt-3">{title}</h2>
      {description ? (
        <p className="mt-4 text-[var(--text-secondary)] leading-relaxed">{description}</p>
      ) : null}
    </LandingReveal>
  )
}

type ParallaxProps = {
  children: React.ReactNode
  className?: string
  offset?: [number, number]
}

export function LandingParallaxVisual({
  children,
  className = '',
  offset = [32, -32],
}: ParallaxProps): React.ReactElement {
  const reduceMotion = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  })
  const y = useTransform(scrollYProgress, [0, 1], offset)

  if (reduceMotion) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div ref={ref} style={{ y }} className={className}>
      {children}
    </motion.div>
  )
}

export function LandingCheckIcon({ className = 'w-4 h-4' }: { className?: string }): React.ReactElement {
  return (
    <svg className={`shrink-0 text-[var(--status-ok)] ${className}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path
        fillRule="evenodd"
        d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.25a1 1 0 0 1-1.414 0l-3.25-3.25a1 1 0 1 1 1.414-1.414l2.543 2.543 6.543-6.543a1 1 0 0 1 1.408-.006Z"
        clipRule="evenodd"
      />
    </svg>
  )
}
