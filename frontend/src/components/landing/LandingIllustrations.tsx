import type React from 'react'
import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { IconKeyboard, IconLab, IconWrench } from '../Common/ForgeIcons'

const spring = { type: 'spring' as const, stiffness: 260, damping: 22 }
const hoverSpring = { type: 'spring' as const, stiffness: 280, damping: 26 }

function AnimatedGlowOrb({ className = '', delay = 0 }: { className?: string; delay?: number }): React.ReactElement {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      className={`absolute rounded-full blur-3xl pointer-events-none ${className}`}
      style={{
        background: 'radial-gradient(circle, var(--icon-accent) 0%, var(--chart-accent-2) 45%, transparent 70%)',
      }}
      aria-hidden
      initial={{ opacity: 0.2, scale: 0.85 }}
      animate={
        reduceMotion
          ? { opacity: 0.35, scale: 1 }
          : { opacity: [0.25, 0.5, 0.3], scale: [0.9, 1.08, 0.95] }
      }
      transition={
        reduceMotion
          ? { duration: 0.3, delay }
          : { duration: 5, repeat: Infinity, ease: 'easeInOut', delay }
      }
    />
  )
}

const CHECK_LINES = [
  '✓ container web is running',
  '✓ port 8080 responds',
  '✓ image matches the task',
] as const

export function LandingLabWorkspaceVisual(): React.ReactElement {
  const reduceMotion = useReducedMotion()
  const [checks, setChecks] = useState(0)
  const [hover, setHover] = useState({ x: 0, y: 0 })
  const [isHovering, setIsHovering] = useState(false)

  const parallax = (mx: number, my: number) =>
    reduceMotion || !isHovering ? { x: 0, y: 0 } : { x: hover.x * mx, y: hover.y * my }

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (reduceMotion) return
    const rect = event.currentTarget.getBoundingClientRect()
    setHover({
      x: (event.clientX - rect.left) / rect.width - 0.5,
      y: (event.clientY - rect.top) / rect.height - 0.5,
    })
  }

  const handleMouseLeave = () => {
    setIsHovering(false)
    setHover({ x: 0, y: 0 })
  }

  useEffect(() => {
    if (reduceMotion) {
      setChecks(CHECK_LINES.length)
      return
    }
    let cancelled = false
    const timers = CHECK_LINES.map((_, i) =>
      window.setTimeout(() => {
        if (!cancelled) setChecks(i + 1)
      }, 1200 + i * 450)
    )
    return () => {
      cancelled = true
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [reduceMotion])

  return (
    <div className="relative mx-auto w-full max-w-xl lg:max-w-2xl min-h-[420px] sm:min-h-[480px] lg:min-h-[520px] flex items-center justify-center pb-10 sm:pb-4 landing-visual-root">
      <AnimatedGlowOrb className="w-96 h-96 -top-10 right-[-12%]" delay={0} />
      <AnimatedGlowOrb className="w-64 h-64 bottom-2 left-0 opacity-60" delay={1.2} />
      <motion.div
        className="absolute w-52 h-52 rounded-full blur-2xl right-[18%] top-[28%] pointer-events-none"
        style={{ background: 'color-mix(in srgb, var(--status-ok) 35%, transparent)' }}
        animate={reduceMotion ? undefined : { opacity: [0.15, 0.35, 0.15], scale: [1, 1.15, 1] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
        aria-hidden
      />

      <div
        className="relative w-full max-w-xl scale-[1.02] sm:scale-105 lg:scale-110 origin-center"
        onMouseEnter={() => setIsHovering(true)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <motion.div
          className="absolute -top-4 -left-3 sm:-left-8 w-[62%] forge-card-static p-5 z-10 border-[var(--icon-accent)]/25 cursor-default"
          style={{ boxShadow: '0 24px 60px -30px rgba(0,0,0,0.8), 0 0 40px -20px var(--glow-color)' }}
          initial={{ opacity: 0, x: -24, rotate: -6 }}
          animate={{
            opacity: 1,
            x: parallax(-22, -16).x,
            y: parallax(-22, -16).y,
            rotate: reduceMotion || !isHovering ? -4 : -4 + hover.x * 5,
          }}
          transition={isHovering ? hoverSpring : { ...spring, delay: 0.1 }}
          whileHover={reduceMotion ? undefined : { scale: 1.02 }}
          aria-hidden
        >
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--icon-accent)]">Задача</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full border border-[var(--glass-border)] text-[var(--text-secondary)]">lab · #12</span>
          </div>
          <p className="text-base font-semibold text-[var(--text-primary)] leading-snug">Поднять nginx на порту 8080</p>
          <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
            <li className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-[var(--icon-accent)]" />
              контейнер с именем web
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-[var(--icon-accent)]" />
              HTTP 200 на localhost
            </li>
          </ul>
        </motion.div>

        <motion.div
          className="relative z-20 ml-auto w-[90%] forge-terminal shadow-[0_32px_80px_-40px_rgba(0,0,0,0.9)] cursor-default"
          initial={{ opacity: 0, y: 28, rotate: 2 }}
          animate={{
            opacity: 1,
            y: parallax(10, 8).y,
            x: parallax(10, 8).x,
            rotate: reduceMotion || !isHovering ? 1.5 : 1.5 + hover.x * 2.5,
          }}
          transition={isHovering ? hoverSpring : { ...spring, delay: 0.25 }}
          whileHover={reduceMotion ? undefined : { scale: 1.015 }}
        >
          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[var(--glass-border)] bg-white/[0.03]">
            <div className="w-2 h-2 rounded-full bg-[#a1a1aa]/50" />
            <div className="w-2 h-2 rounded-full bg-[#a1a1aa]/50" />
            <div className="w-2 h-2 rounded-full bg-[#27272a]" />
            <span className="ml-2 text-[10px] text-[var(--text-secondary)]">sandbox · bash</span>
          </div>
          <div className="p-5 font-mono text-[13px] sm:text-sm leading-relaxed">
            <motion.div
              className="text-[var(--icon-accent)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.55 }}
            >
              $ docker run -d --name web -p 8080:80 nginx
            </motion.div>
            <motion.div
              className="text-[var(--text-secondary)] mt-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.75 }}
            >
              a3f8c2d91e04...
            </motion.div>
            <motion.div
              className="text-[var(--icon-accent)] mt-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.95 }}
            >
              $ curl -I localhost:8080
            </motion.div>
            <motion.div
              className="text-[var(--status-ok)]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.15 }}
            >
              HTTP/1.1 200 OK
            </motion.div>
          </div>
        </motion.div>

        <motion.div
          className="absolute -bottom-6 right-0 sm:-right-6 w-[66%] z-30 rounded-2xl border border-[var(--status-ok)]/40 bg-[var(--glass-bg-strong)] backdrop-blur-xl p-5 rotate-[2deg] cursor-default"
          style={{ boxShadow: '0 0 48px -10px color-mix(in srgb, var(--status-ok) 50%, transparent)' }}
          initial={{ opacity: 0, y: 20, scale: 0.92 }}
          animate={{
            opacity: 1,
            x: parallax(26, 18).x,
            y: parallax(26, 18).y,
            scale: reduceMotion || !isHovering ? 1 : 1 + Math.abs(hover.x) * 0.02,
            rotate: reduceMotion || !isHovering ? 2 : 2 - hover.x * 4,
          }}
          transition={isHovering ? hoverSpring : { ...spring, delay: 0.45 }}
          whileHover={reduceMotion ? undefined : { scale: 1.03 }}
          aria-hidden
        >
          <div className="flex items-center gap-2 mb-2">
            <motion.span
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--status-ok)]/20 text-[var(--status-ok)] text-sm"
              animate={reduceMotion ? undefined : { scale: [1, 1.08, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              ✓
            </motion.span>
            <span className="text-xs font-semibold text-[var(--text-primary)]">check-task</span>
          </div>
          <div className="space-y-2 text-xs sm:text-[13px] font-mono">
            {CHECK_LINES.map((line, i) => (
              <motion.div
                key={line}
                className="text-[var(--status-ok)]"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: checks > i ? 1 : 0, x: checks > i ? 0 : 8 }}
                transition={{ duration: 0.35 }}
              >
                {line}
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div
          className="absolute top-[42%] -left-1 sm:left-0 z-30 flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--status-ok)]/30 bg-[var(--glass-bg-strong)] text-[10px] text-[var(--text-secondary)] shadow-lg cursor-default"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{
            opacity: 1,
            scale: 1,
            x: parallax(-14, -10).x,
            y: parallax(-14, -10).y,
          }}
          transition={isHovering ? hoverSpring : { ...spring, delay: 0.65 }}
        >
          <motion.span
            className="h-1.5 w-1.5 rounded-full bg-[var(--status-ok)]"
            style={{ boxShadow: '0 0 8px var(--status-ok)' }}
            animate={reduceMotion ? undefined : { opacity: [1, 0.4, 1] }}
            transition={{ duration: 1.6, repeat: Infinity }}
          />
          VM активна
        </motion.div>
      </div>
    </div>
  )
}

const PATH_NODES = [
  { step: '01', label: 'Linux', Icon: IconKeyboard, y: 12, desc: 'Команды и терминал' },
  { step: '02', label: 'Лаба', Icon: IconLab, y: 50, desc: 'Задачи с проверкой' },
  { step: '03', label: 'Инциденты', Icon: IconWrench, y: 88, desc: 'Chaos и восстановление' },
] as const

const PATH_CURVE = 'M 160 48 C 248 88, 248 152, 160 192 C 72 232, 72 296, 160 336'

export function LandingPathRoadmapVisual(): React.ReactElement {
  const reduceMotion = useReducedMotion()

  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-lg min-h-[400px] sm:min-h-[480px] flex items-center justify-center landing-visual-root px-2">
      <AnimatedGlowOrb className="w-96 h-96 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />

      <div className="relative w-full aspect-[4/5] max-h-[500px] scale-[1.05] sm:scale-110 lg:scale-[1.15] origin-center">
        <svg viewBox="0 0 320 400" className="absolute inset-0 w-full h-full" aria-hidden>
          <defs>
            <linearGradient id="path-line-gradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--icon-accent)" stopOpacity="1" />
              <stop offset="55%" stopColor="var(--chart-accent-2)" stopOpacity="0.85" />
              <stop offset="100%" stopColor="var(--icon-accent)" stopOpacity="0.2" />
            </linearGradient>
          </defs>
          <motion.path
            d={PATH_CURVE}
            fill="none"
            stroke="url(#path-line-gradient)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="6 10"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 0.9 }}
            transition={{ duration: reduceMotion ? 0.3 : 1.8, ease: 'easeInOut' }}
          />
          {[48, 192, 336].map((cy, i) => (
            <motion.circle
              key={cy}
              cx="160"
              cy={cy}
              r="6"
              fill="var(--icon-accent)"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 0.45, scale: 1 }}
              transition={{ delay: 0.4 + i * 0.35, ...spring }}
            />
          ))}
        </svg>

        {PATH_NODES.map((node, idx) => (
          <motion.div
            key={node.step}
            className="absolute left-1/2 w-[92%] max-w-[280px]"
            style={{
              top: `${node.y}%`,
              transform: `translate(-50%, -50%) rotate(${idx === 1 ? 0 : idx === 0 ? -1.5 : 1.5}deg)`,
            }}
            initial={{ opacity: 0, y: 24, scale: 0.92 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ ...spring, delay: 0.2 + idx * 0.18 }}
          >
            <motion.div
              className={`forge-card-static p-5 flex items-center gap-4 ${idx === 1 ? 'ring-1 ring-[var(--icon-accent)]/45' : ''}`}
              style={
                idx === 1
                  ? { boxShadow: '0 0 44px -16px var(--glow-color)' }
                  : undefined
              }
              whileHover={reduceMotion ? undefined : { y: -4, transition: { duration: 0.2 } }}
            >
              <div className="shrink-0 flex flex-col items-center gap-1">
                <span className="text-[var(--icon-accent)]" aria-hidden>
                  <node.Icon className="w-6 h-6" />
                </span>
                <span className="text-[10px] font-bold text-[var(--icon-accent)]">{node.step}</span>
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-base text-[var(--text-primary)]">{node.label}</div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">{node.desc}</div>
              </div>
              {idx < 2 ? (
                <motion.span
                  className="ml-auto text-[var(--icon-accent)]"
                  animate={reduceMotion ? undefined : { y: [0, 4, 0] }}
                  transition={{ duration: 1.8, repeat: Infinity, delay: idx * 0.3 }}
                  aria-hidden
                >
                  ↓
                </motion.span>
              ) : (
                <motion.span
                  className="ml-auto text-[var(--status-ok)] text-sm"
                  initial={{ scale: 0 }}
                  whileInView={{ scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ ...spring, delay: 0.9 }}
                  aria-hidden
                >
                  ✓
                </motion.span>
              )}
            </motion.div>
          </motion.div>
        ))}

        <motion.div
          className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-2 px-4 py-2 rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] text-[11px] text-[var(--text-secondary)] whitespace-nowrap"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 1.1 }}
        >
          Junior → Middle → Senior
        </motion.div>
      </div>
    </div>
  )
}
