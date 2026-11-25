import type React from 'react'
import type { ForgeZone } from '../../utils/forgeZones'

type Props = {
  title: string
  description?: string
  tag?: string
  selected: boolean
  onClick: () => void
  zone: ForgeZone
  difficulty?: string
  difficultyRank?: number
}

function rankBadge(rank: number | undefined): { text: string; color: string; bg: string } | null {
  switch (rank) {
    case 1: return { text: 'Easy',   color: '#a1a1aa', bg: 'rgba(161,161,170,0.10)' }
    case 2: return { text: 'Easy+',  color: '#a1a1aa', bg: 'rgba(161,161,170,0.12)' }
    case 3: return { text: 'Medium', color: '#d4d4d8', bg: 'rgba(212,212,216,0.12)' }
    case 4: return { text: 'Hard',   color: '#fafafa', bg: 'rgba(250,250,250,0.12)' }
    case 5: return { text: 'Boss',   color: '#a78bfa', bg: 'rgba(167,139,250,0.15)' }
    default: return null
  }
}

function difficultyLabel(d: string): string {
  switch (d) {
    case 'beginner': return 'JUNIOR'
    case 'intermediate': return 'MIDDLE'
    case 'advanced': return 'SENIOR'
    default: return d?.toUpperCase() || ''
  }
}

function ZoneIcon({ zone }: { zone: ForgeZone }): React.ReactElement {
  if (zone === 'chaos') {
    return (
      <svg className="forge-scenario-card__icon-svg" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
      </svg>
    )
  }
  if (zone === 'incidents') {
    return (
      <svg className="forge-scenario-card__icon-svg" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4M12 16h.01" />
      </svg>
    )
  }
  if (zone === 'security') {
    return (
      <svg className="forge-scenario-card__icon-svg" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
      </svg>
    )
  }
  return (
    <svg className="forge-scenario-card__icon-svg" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714a2.25 2.25 0 00.659 1.591L19 14.5M14.25 3.104c.251.023.501.05.75.082M5 14.5l-.94 2.06a2.25 2.25 0 001.804 3.178 48.04 48.04 0 0012.272 0 2.25 2.25 0 001.804-3.178L19 14.5" />
    </svg>
  )
}

export default function ScenarioCard({
  title,
  description,
  tag,
  selected,
  onClick,
  zone,
  difficulty,
  difficultyRank,
}: Props): React.ReactElement {
  const rb = rankBadge(difficultyRank)
  const diffClass =
    difficulty === 'beginner'
      ? 'forge-scenario-card__diff--junior'
      : difficulty === 'intermediate'
        ? 'forge-scenario-card__diff--middle'
        : difficulty === 'advanced'
          ? 'forge-scenario-card__diff--senior'
          : ''

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'forge-scenario-card',
        `forge-scenario-card--${zone}`,
        selected ? 'forge-scenario-card--selected' : '',
      ].filter(Boolean).join(' ')}
    >
      <div className="forge-scenario-card__head">
        <div className="forge-scenario-card__icon-wrap">
          <ZoneIcon zone={zone} />
        </div>
        <div className="forge-scenario-card__meta">
          {difficulty && (
            <span className={`forge-scenario-card__diff ${diffClass}`}>
              {difficultyLabel(difficulty)}
            </span>
          )}
          {rb && (
            <span
              className="forge-scenario-card__diff"
              style={{ color: rb.color, background: rb.bg, borderColor: rb.color }}
            >
              {rb.text}
            </span>
          )}
          {selected && (
            <span className="forge-scenario-card__check" aria-hidden>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </span>
          )}
        </div>
      </div>
      <div className="forge-scenario-card__body">
        <h4 className="forge-scenario-card__title">{title}</h4>
        {description && (
          <p className="forge-scenario-card__desc">{description}</p>
        )}
        {tag ? (
          <div className="forge-scenario-card__footer">
            <span className="forge-scenario-card__tag">{tag}</span>
          </div>
        ) : null}
      </div>
    </button>
  )
}
