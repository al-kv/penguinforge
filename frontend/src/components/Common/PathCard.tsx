import type React from 'react'
import { Link } from 'react-router-dom'
import { IconArrowRight } from './ForgeIcons'

type Props = {
  to: string
  title: string
  description: string
  badge: string
  weeks?: number
  skills?: string[]
  progress?: number
  highlight?: boolean
  completed?: boolean
  accentClass?: string
  className?: string
}

export default function PathCard({
  to,
  title,
  description,
  badge,
  weeks,
  skills = [],
  progress,
  highlight,
  completed = false,
  accentClass = '',
  className = '',
}: Props): React.ReactElement {
  const showProgress = typeof progress === 'number' && progress > 0

  return (
    <Link
      to={to}
      className={[
        'cabinet-block cabinet-block--accent-top cabinet-path-card group flex flex-col h-full min-h-0 p-5 transition-all duration-300',
        highlight ? 'cabinet-path-card--active' : '',
        completed ? 'cabinet-path-card--done' : '',
        accentClass,
        className,
      ].filter(Boolean).join(' ')}
    >
      <div className="cabinet-block__inner flex flex-col h-full min-h-0">
        <div className="flex items-start justify-between gap-2 mb-3">
          <span className="forge-path-badge">{badge}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {completed ? (
              <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--path-accent,var(--icon-accent))] opacity-80">
                Пройдено
              </span>
            ) : null}
            {weeks != null ? (
              <span className="text-[11px] text-[var(--text-secondary)]">~{weeks} нед.</span>
            ) : null}
          </div>
        </div>
        <h3 className="text-base font-bold text-[var(--text-primary)] mb-2 line-clamp-2 group-hover:text-[var(--path-accent,var(--icon-accent))] transition-colors">
          {title}
        </h3>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed flex-1 line-clamp-3">{description}</p>
        <div className="flex flex-wrap gap-1.5 mt-4 min-h-[3.25rem] content-start">
          {skills.length > 0
            ? skills.slice(0, 4).map((skill) => (
                <span
                  key={skill}
                  className="text-[10px] px-2 py-0.5 rounded-md border border-[var(--glass-border)] text-[var(--text-secondary)] bg-white/[0.03]"
                >
                  {skill}
                </span>
              ))
            : null}
        </div>
        {showProgress ? (
          <div className="mt-4 pt-3 border-t border-[var(--glass-border)]">
            <div className="flex justify-between gap-3 text-[10px] text-[var(--text-secondary)] mb-1.5 px-0.5">
              <span>Прогресс</span>
              <span className="forge-num forge-num--sm text-[var(--text-primary)] tabular-nums">{progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden mx-0.5">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${progress}%`, background: 'var(--path-gradient, var(--btn-gradient))' }}
              />
            </div>
          </div>
        ) : (
          <div className="mt-4 pt-3 min-h-[2.25rem] flex items-center gap-1 text-xs font-medium text-[var(--path-accent,var(--icon-accent))] opacity-0 group-hover:opacity-100 transition-opacity">
            Открыть путь
            <IconArrowRight className="w-4 h-4" />
          </div>
        )}
      </div>
    </Link>
  )
}
