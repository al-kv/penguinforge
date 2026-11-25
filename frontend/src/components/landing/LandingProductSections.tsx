import type React from 'react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import PathCard from '../Common/PathCard'
import { CAREER_PATH_GROUPS, CAREER_PATHS } from '../../data/careerPaths'
import { resolveAppHref } from '../../utils/appLinks'
import { LandingAppLink, useLandingLink } from './LandingAuth'
import { LandingLabWorkspaceVisual, LandingPathRoadmapVisual } from './LandingIllustrations'
import { IconArrowRight } from '../Common/ForgeIcons'
import {
  LandingCheckIcon,
  LandingParallaxVisual,
  LandingReveal,
  LandingSectionHeader,
  fadeUpItem,
  landingSpring,
  staggerContainer,
} from './LandingMotion'

const FEATURES = [
  {
    label: 'Терминал',
    desc: 'настоящая VM',
    to: '/terminal',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="M6 8h4M6 12h8M6 16h6" />
      </svg>
    ),
  },
  {
    label: 'Лаборатория',
    desc: 'задачи с проверкой',
    to: '/lab',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M9 3h6v2l-1 12H10L9 5V3z" />
        <path d="M8 9h8M10 13h4" />
      </svg>
    ),
  },
  {
    label: 'Пути',
    desc: 'Junior → Middle',
    to: '/paths/linux-junior-admin',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M3 6h18M3 12h12M3 18h6" />
        <circle cx="19" cy="12" r="2" />
        <circle cx="13" cy="18" r="2" />
      </svg>
    ),
  },
  {
    label: 'Симулятор дня',
    desc: 'решения и эффект',
    to: '/production-day',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M4 19V5M4 19h16M8 15v-4M12 15V9M16 15v-2" />
      </svg>
    ),
  },
] as const

const PATH_STEPS = [
  { step: '01', title: 'Linux и терминал', desc: 'Команды, права, процессы — без слайдов, только руки.' },
  { step: '02', title: 'Лаборатория', desc: 'Поднимаешь сервисы, меняешь конфиги, сдаёшь на проверку.' },
  { step: '03', title: 'Инциденты', desc: 'Сломалось — диагностируешь и чинишь в Chaos-сценариях.' },
] as const

const SIM_CHOICES = [
  { id: 'cicd', label: 'CI/CD', desc: 'ускорить релизы' },
  { id: 'debt', label: 'Техдолг', desc: 'стабилизировать систему' },
  { id: 'platform', label: 'Платформа', desc: 'инвестиция в инфру' },
] as const

type SimChoice = (typeof SIM_CHOICES)[number]['id']

function LandingCareerPathCard({
  slug,
  title,
  description,
  badge,
  weeks,
  skills,
  highlight,
}: {
  slug: string
  title: string
  description: string
  badge: string
  weeks?: number
  skills?: string[]
  highlight?: boolean
}): React.ReactElement {
  const to = useLandingLink(`/paths/${slug}`)
  return (
    <motion.div variants={fadeUpItem}>
      <PathCard
        to={to}
        title={title}
        description={description}
        badge={badge}
        weeks={weeks}
        skills={skills}
        highlight={highlight}
      />
    </motion.div>
  )
}

export function LandingFeaturePills(): React.ReactElement {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-3"
      initial={reduceMotion ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, amount: 0.3 }}
      variants={staggerContainer}
    >
      {FEATURES.map((f) => (
        <motion.div key={f.to} variants={fadeUpItem}>
          <LandingAppLink to={f.to} className="landing-feature-pill group cursor-pointer h-full">
            <span className="landing-feature-pill__icon group-hover:shadow-[0_0_16px_-4px_var(--glow-color)] transition-shadow">
              {f.icon}
            </span>
            <span className="font-semibold text-[var(--text-primary)] group-hover:text-[var(--icon-accent)] transition-colors">
              {f.label}
            </span>
            <span className="text-xs text-[var(--text-secondary)]">{f.desc}</span>
          </LandingAppLink>
        </motion.div>
      ))}
    </motion.div>
  )
}

export function LandingCareerPaths(): React.ReactElement {
  const reduceMotion = useReducedMotion()
  const juniorPath = useLandingLink('/paths/linux-junior-admin')

  return (
    <section className="landing-section landing-section--first" id="career-paths">
      <div className="max-w-7xl mx-auto px-6">
        <LandingSectionHeader
          eyebrow="Карьерные пути"
          title={
            <>
              Выбери траекторию —{' '}
              <span className="landing-section-accent">от Junior до специализации</span>
            </>
          }
          description="Те же маршруты, что в личном кабинете: модули, лаборатории, упражнения и прогресс по каждому пути."
        />

        <div className="space-y-14">
          {CAREER_PATH_GROUPS.map((group, groupIdx) => {
            const items = CAREER_PATHS.filter((p) => p.group === group.id)
            return (
              <LandingReveal key={group.id} delay={groupIdx * 0.05} direction="up">
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-[var(--text-primary)] landing-display">{group.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)] mt-1">{group.subtitle}</p>
                </div>
                <motion.div
                  className={`grid gap-4 ${group.id === 'career' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}
                  initial={reduceMotion ? false : 'hidden'}
                  whileInView="show"
                  viewport={{ once: true, amount: 0.12 }}
                  variants={staggerContainer}
                >
                  {items.map((p, idx) => (
                    <LandingCareerPathCard
                      key={p.slug}
                      slug={p.slug}
                      title={p.title}
                      description={p.description}
                      badge={p.groupLabel}
                      weeks={p.weeks}
                      skills={p.skills}
                      highlight={group.id === 'career' && idx === 0}
                    />
                  ))}
                </motion.div>
              </LandingReveal>
            )
          })}
        </div>

        <LandingReveal className="mt-12 text-center" delay={0.1}>
          <Link to={juniorPath} className="forge-btn-primary cursor-pointer">
            Начать с Junior
            <IconArrowRight className="w-4 h-4" />
          </Link>
        </LandingReveal>
      </div>
    </section>
  )
}

export function LandingLabDemo(): React.ReactElement {
  const checks = [
    'команда на реальной VM',
    'сервис отвечает на нужном порту',
    'ошибка объясняется сразу',
  ] as const

  return (
    <section className="landing-section" id="lab">
      <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">
        <LandingReveal direction="left">
          <p className="landing-section-eyebrow">Практика и проверка</p>
          <h2 className="landing-section-title landing-display mt-3">
            Сделал задачу —{' '}
            <span className="landing-section-accent">сразу видишь результат</span>
          </h2>
          <p className="mt-4 text-[var(--text-secondary)] leading-relaxed max-w-lg">
            В лаборатории настоящий терминал: запускаешь команды, поднимаешь сервисы. Автопроверка смотрит, что получилось внутри окружения — не «похоже на правду», а факт.
          </p>
          <ul className="mt-6 space-y-2.5 text-sm text-[var(--text-secondary)]">
            {checks.map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <LandingCheckIcon />
                {item}
              </li>
            ))}
          </ul>
          <LandingAppLink to="/lab" className="forge-btn-secondary mt-8 inline-flex cursor-pointer">
            Открыть лабораторию
            <IconArrowRight className="w-4 h-4" />
          </LandingAppLink>
        </LandingReveal>

        <LandingReveal direction="right" delay={0.08}>
          <LandingParallaxVisual offset={[40, -20]}>
            <LandingLabWorkspaceVisual />
          </LandingParallaxVisual>
        </LandingReveal>
      </div>
    </section>
  )
}

export function LandingSimulatorDemo(): React.ReactElement {
  const reduceMotion = useReducedMotion()
  const [choice, setChoice] = useState<SimChoice>('cicd')

  const metrics =
    choice === 'cicd'
      ? { deploy: 'Высокий', mttr: 'Средний', budget: 72, debt: 38 }
      : choice === 'debt'
        ? { deploy: 'Средний', mttr: 'Элитный', budget: 58, debt: 18 }
        : { deploy: 'Высокий', mttr: 'Высокий', budget: 45, debt: 42 }

  return (
    <section className="landing-section" id="simulator">
      <div className="max-w-7xl mx-auto px-6">
        <LandingSectionHeader
          eyebrow="Симулятор дня"
          title={
            <>
              Решай, что внедрять —{' '}
              <span className="landing-section-accent">смотри на эффект</span>
            </>
          }
          description="CI/CD, техдолг или платформа — каждое решение меняет скорость релизов, риск и нагрузку на команду."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <LandingReveal className="lg:col-span-5" direction="left">
            <div className="space-y-3">
              {SIM_CHOICES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setChoice(c.id)}
                  className={`landing-sim-choice ${choice === c.id ? 'landing-sim-choice--active' : ''}`}
                >
                  <div className="font-semibold text-[var(--text-primary)]">{c.label}</div>
                  <div className="text-xs text-[var(--text-secondary)] mt-1">{c.desc}</div>
                </button>
              ))}
              <LandingAppLink to="/production-day" className="forge-btn-primary w-full justify-center mt-4 cursor-pointer">
                Запустить симулятор
                <IconArrowRight className="w-4 h-4" />
              </LandingAppLink>
            </div>
          </LandingReveal>

          <LandingReveal className="lg:col-span-7" direction="right" delay={0.06}>
            <div className="landing-glass-panel p-6 h-full">
              <AnimatePresence mode="wait">
                <motion.div
                  key={choice}
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                >
                  <div className="text-[10px] uppercase tracking-widest text-[var(--text-secondary)] mb-4 landing-mono">
                    DORA · бюджет · техдолг
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[var(--glass-border)] bg-white/[0.03] p-4">
                      <div className="text-xs text-[var(--text-secondary)]">Частота деплоя</div>
                      <div className="mt-1 text-lg font-bold text-[var(--icon-accent)] landing-display">{metrics.deploy}</div>
                    </div>
                    <div className="rounded-xl border border-[var(--glass-border)] bg-white/[0.03] p-4">
                      <div className="text-xs text-[var(--text-secondary)]">Восстановление</div>
                      <div className="mt-1 text-lg font-bold text-[var(--icon-accent)] landing-display">{metrics.mttr}</div>
                    </div>
                  </div>
                  <div className="mt-6 space-y-4">
                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-[var(--text-secondary)]">Бюджет</span>
                        <span className="text-[var(--text-primary)] font-mono">{metrics.budget}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundImage: 'var(--btn-gradient)' }}
                          initial={false}
                          animate={{ width: `${metrics.budget}%` }}
                          transition={{ ...landingSpring, duration: 0.5 }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-[var(--text-secondary)]">Техдолг</span>
                        <span className="text-[var(--text-primary)] font-mono">{metrics.debt}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
                        <motion.div
                          className="h-full rounded-full bg-[var(--accent-orange)]"
                          style={{ opacity: 0.85 }}
                          initial={false}
                          animate={{ width: `${metrics.debt}%` }}
                          transition={{ ...landingSpring, duration: 0.5 }}
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </LandingReveal>
        </div>
      </div>
    </section>
  )
}

export function LandingPathSection(): React.ReactElement {
  const juniorPath = useLandingLink('/paths/linux-junior-admin')

  return (
    <section className="landing-section" id="learning-path">
      <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
        <LandingReveal className="lg:col-span-7 order-2 lg:order-1" direction="left">
          <p className="landing-section-eyebrow">Маршрут обучения</p>
          <h2 className="landing-section-title landing-display mt-3">
            От <span className="landing-section-accent">ls</span> до инцидентов — по шагам
          </h2>
          <p className="mt-4 text-[var(--text-secondary)] max-w-xl">
            Сначала привыкаешь к терминалу и командам Linux, затем закрепляешь в лаборатории. Потом — реальные сбои и восстановление.
          </p>
          <div className="mt-8">
            {PATH_STEPS.map((s, idx) => (
              <motion.div
                key={s.step}
                className="landing-story-step"
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ ...landingSpring, delay: idx * 0.08 }}
              >
                <div className="landing-glass-panel p-5 flex gap-4 items-start">
                  <span className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold border border-[var(--glass-border)] bg-[var(--icon-accent-soft)] text-[var(--icon-accent)] landing-mono">
                    {s.step}
                  </span>
                  <div>
                    <h3 className="font-semibold text-[var(--text-primary)]">{s.title}</h3>
                    <p className="text-sm text-[var(--text-secondary)] mt-1">{s.desc}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
          <Link to={juniorPath} className="forge-btn-primary mt-8 inline-flex cursor-pointer">
            Начать маршрут Junior
            <IconArrowRight className="w-4 h-4" />
          </Link>
        </LandingReveal>

        <LandingReveal className="lg:col-span-5 order-1 lg:order-2 lg:pl-4" direction="right" delay={0.1}>
          <LandingParallaxVisual offset={[28, -28]}>
            <LandingPathRoadmapVisual />
          </LandingParallaxVisual>
        </LandingReveal>
      </div>
    </section>
  )
}

export function LandingCardsTeaser(): React.ReactElement {
  const reduceMotion = useReducedMotion()
  const cards = [
    {
      to: '/flashcards/review',
      label: 'Карточки',
      preview: <div className="font-mono text-sm text-[var(--text-primary)]">chmod 755 script.sh</div>,
      desc: 'Короткие сессии — даже в обеденный перерыв.',
    },
    {
      to: '/exercises',
      label: 'Упражнения',
      preview: (
        <div className="flex gap-1.5 mt-1">
          {['A', 'B', 'C', 'D'].map((l) => (
            <span
              key={l}
              className="w-8 h-8 rounded-lg border border-[var(--glass-border)] flex items-center justify-center text-xs text-[var(--text-secondary)]"
            >
              {l}
            </span>
          ))}
        </div>
      ),
      desc: 'Проверка понимания, не зубрёжка.',
    },
    {
      to: '/analytics',
      label: 'Прогресс',
      preview: (
        <div className="mt-2 h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
          <div className="h-full w-[68%] rounded-full" style={{ backgroundImage: 'var(--btn-gradient)' }} />
        </div>
      ),
      desc: 'XP, уровни, аналитика — без воды.',
    },
  ] as const

  return (
    <section className="landing-section !pb-16" id="trainers">
      <div className="max-w-7xl mx-auto px-6">
        <LandingSectionHeader
          eyebrow="Тренажёры"
          title={
            <>
              Закрепляй навыки{' '}
              <span className="landing-section-accent">между сессиями</span>
            </>
          }
          description="Карточки, упражнения и аналитика — короткие циклы, чтобы прогресс не останавливался."
        />
        <motion.div
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
          initial={reduceMotion ? false : 'hidden'}
          whileInView="show"
          viewport={{ once: true, amount: 0.2 }}
          variants={staggerContainer}
        >
          {cards.map((card) => (
            <motion.div key={card.to} variants={fadeUpItem}>
              <LandingAppLink to={card.to} className="landing-teaser-card cursor-pointer h-full">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--icon-accent)] mb-2">
                  {card.label}
                </div>
                {card.preview}
                <p className="text-xs text-[var(--text-secondary)] mt-3">{card.desc}</p>
              </LandingAppLink>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

export function LandingCtaSection({ isAuthenticated }: { isAuthenticated: boolean }): React.ReactElement {
  return (
    <section className="landing-section !pt-12 !pb-20">
      <div className="max-w-3xl mx-auto px-6">
        <LandingReveal direction="right">
          <div className="landing-glass-panel p-10 sm:p-12 text-center landing-display">
            <h3 className="text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)] mb-3 tracking-tight">
              Меньше обещаний —{' '}
              <span className="landing-hero-gradient">больше команд</span>
            </h3>
            <p className="text-[var(--text-secondary)] mb-8 max-w-md mx-auto">
              Открой терминал, сделай задачу в лаборатории, закрепи в тренажёре. Так набирается рабочая практика.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link to={resolveAppHref('/terminal', isAuthenticated)} className="forge-btn-primary cursor-pointer">
                Учиться на практике
                <IconArrowRight className="w-4 h-4" />
              </Link>
              <LandingAppLink to="/exercises" className="forge-btn-secondary cursor-pointer">
                Открыть тренажёры
              </LandingAppLink>
            </div>
          </div>
        </LandingReveal>
      </div>
    </section>
  )
}
