import type React from 'react'

type Tab<T extends string> = {
  id: T
  label: React.ReactNode
}

type Props<T extends string> = {
  tabs: Tab<T>[]
  value: T
  onChange: (id: T) => void
  className?: string
  ariaLabel?: string
}

export default function ForgeTabs<T extends string>({
  tabs,
  value,
  onChange,
  className = '',
  ariaLabel,
}: Props<T>): React.ReactElement {
  return (
    <div className={`forge-tabs ${className}`} role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => {
        const active = tab.id === value
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`forge-tab ${active ? 'forge-tab--active' : ''}`}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
