import type React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { LandingAppLink } from './LandingAuth'
import { LandingFeaturePills } from './LandingProductSections'
import { resolveAppHref } from '../../utils/appLinks'
import { IconArrowRight } from '../Common/ForgeIcons'

const TERMINAL_LINES = [
  { text: '$ docker ps --format \'{{.Names}}\'', className: 'text-[var(--icon-accent)]' },
  { text: 'penguinforge-nginx-web', className: 'text-[var(--text-primary)]' },
  { text: 'penguinforge-sandbox', className: 'text-[var(--text-primary)]' },
  { text: '', className: '' },
  { text: '$ ls -la /courses/', className: 'text-[var(--icon-accent)]' },
  { text: 'drwxr-xr-x  linux-basics', className: 'text-[var(--text-secondary)]' },
  { text: 'drwxr-xr-x  shell-scripts', className: 'text-[var(--text-secondary)]' },
  { text: '', className: '' },
  { text: '$ check-task', className: 'text-[var(--text-primary)]' },
  { text: '✓ sandbox is running', className: 'text-[var(--status-ok)]' },
  { text: '✓ port 8080 responds', className: 'text-[var(--status-ok)]' },
] as const

const MARQUEE_ITEMS = [
  'REAL VM',
  'AUTO CHECK',
  'LINUX PATHS',
  'CHAOS LAB',
  'PRODUCTION DAY',
  'FLASHCARDS',
  'CAREER JUNIOR → SENIOR',
  'TERMINAL FIRST',
] as const

const spring = { type: 'spring' as const, stiffness: 260, damping: 24 }

type Props = {
  isAuthenticated: boolean
}

export default function LandingHero({ isAuthenticated }: Props): React.ReactElement {
  const reduceMotion = useReducedMotion()
  const [typing, setTyping] = useState({ line: 0, char: 0 })

  useEffect(() => {
    if (reduceMotion) {
      setTyping({ line: TERMINAL_LINES.length, char: 0 })
      return
    }
    let cancelled = false
    let timeoutId: number | undefined

    const typeNext = (line: number, char: number) => {
      if (cancelled) return
      if (line >= TERMINAL_LINES.length) {
        setTyping({ line: TERMINAL_LINES.length, char: 0 })
        return
      }
      const current = TERMINAL_LINES[line]?.text ?? ''
      setTyping({ line, char })
      if (char < current.length) {
        timeoutId = window.setTimeout(() => typeNext(line, char + 1), 12)
      } else {
        timeoutId = window.setTimeout(() => typeNext(line + 1, 0), current.length === 0 ? 100 : 280)
      }
    }

    typeNext(0, 0)
    return () => {
      cancelled = true
      if (timeoutId) window.clearTimeout(timeoutId)
    }
  }, [reduceMotion])

  const marquee = useMemo(
    () => [...MARQUEE_ITEMS, ...MARQUEE_ITEMS],
    [],
  )

  return (
    <section className="relative pt-10 pb-6 sm:pt-14 sm:pb-10" id="product">
      <div className="landing-orb landing-orb--1" aria-hidden />
      <div className="landing-orb landing-orb--2" aria-hidden />
      <div className="landing-orb landing-orb--3" aria-hidden />

      <div className="w-full max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 40, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ ...spring, delay: 0.2, duration: 0.9 }}
          >
            <div className="landing-glass-chip mb-7">
              <span className="landing-glass-chip__dot" aria-hidden />
              Linux · hands-on · 2026
            </div>

            <h1 className="landing-hero-title landing-display">
              Учись в{' '}
              <span className="landing-hero-gradient">настоящем</span>
              <br />
              терминале
            </h1>

            <p className="landing-hero-sub mt-6">
              Не слайды и не «похоже на правду» — VM, команды, поломки и автопроверка.
              Как в проде, только безопасно.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to={resolveAppHref('/terminal', isAuthenticated)} className="forge-btn-primary cursor-pointer">
                Открыть терминал
                <IconArrowRight className="w-4 h-4" />
              </Link>
              <LandingAppLink to="/lab" className="forge-btn-secondary cursor-pointer">
                Лаборатория
              </LandingAppLink>
            </div>

            <div className="landing-stat-grid">
              <div className="landing-stat-card">
                <div className="landing-stat-card__value">VM</div>
                <div className="landing-stat-card__label">Живая среда, не эмулятор в браузере</div>
              </div>
              <div className="landing-stat-card">
                <div className="landing-stat-card__value">check</div>
                <div className="landing-stat-card__label">Автопроверка фактов внутри окружения</div>
              </div>
              <div className="landing-stat-card">
                <div className="landing-stat-card__value">XP</div>
                <div className="landing-stat-card__label">Пути Junior → Middle и специализации</div>
              </div>
            </div>
          </motion.div>

          <motion.div
            className="relative"
            initial={reduceMotion ? false : { opacity: 0, x: 48, scale: 0.92, rotateY: -8 }}
            animate={{ opacity: 1, x: 0, scale: 1, rotateY: 0 }}
            transition={{ ...spring, delay: 0.35, duration: 1 }}
            style={{ perspective: 1200 }}
          >
            <div className="forge-terminal-glow" aria-hidden />

            <motion.div
              className="landing-float-badge landing-float-badge--ok"
              style={{ top: '-0.75rem', right: '8%' }}
              animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <span className="text-[var(--status-ok)] mr-1">●</span> VM online
            </motion.div>

            <motion.div
              className="landing-float-badge"
              style={{ bottom: '12%', left: '-0.5rem' }}
              animate={reduceMotion ? undefined : { y: [0, 5, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
            >
              check-task · passed
            </motion.div>

            <div className="landing-hud-terminal">
              <div className="landing-hud-terminal__bar">
                <div className="w-2.5 h-2.5 rounded-full bg-[#a1a1aa]/55" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#a1a1aa]/55" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#27272a]" />
                <span className="ml-2 text-[10px] uppercase tracking-widest text-[var(--text-secondary)] landing-mono">
                  penguin@forge — bash
                </span>
              </div>
              <div className="landing-hud-terminal__body">
                {TERMINAL_LINES.map((l, idx) => {
                  const fullyVisible = idx < typing.line
                  const partiallyVisible = idx === typing.line
                  const visibleText = fullyVisible ? l.text : partiallyVisible ? l.text.slice(0, typing.char) : ''
                  const showCursor = partiallyVisible
                  return (
                    <div key={idx} className={idx === 3 || idx === 7 ? 'mt-2' : ''}>
                      <div className={l.className}>
                        <span>{visibleText}</span>
                        {showCursor && (
                          <span className="inline-block w-2 h-4 align-[-2px] ml-0.5 bg-[var(--icon-accent)] shadow-[0_0_8px_var(--glow-color)] animate-pulse" />
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </motion.div>
        </div>

        <div className="landing-marquee" aria-hidden>
          <div className="landing-marquee-track">
            {marquee.map((item, i) => (
              <span key={`${item}-${i}`}>{item}</span>
            ))}
          </div>
        </div>

        <LandingFeaturePills />
      </div>
    </section>
  )
}
