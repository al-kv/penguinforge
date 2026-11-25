import type React from 'react'

type Props = {
  checked: boolean
  onChange: () => void
  label: React.ReactNode
  count?: number
  className?: string
}

export default function ForgeCheckbox({
  checked,
  onChange,
  label,
  count,
  className = '',
}: Props): React.ReactElement {
  return (
    <label className={`forge-check-row ${className}`}>
      <input type="checkbox" className="forge-checkbox" checked={checked} onChange={onChange} />
      <span className="min-w-0 flex-1 text-sm text-[var(--text-secondary)] leading-snug">{label}</span>
      {count != null ? <span className="forge-badge forge-badge--muted">{count}</span> : null}
    </label>
  )
}

type RadioProps = {
  checked: boolean
  onChange: () => void
  label: React.ReactNode
  name: string
  className?: string
}

export function ForgeRadio({ checked, onChange, label, name, className = '' }: RadioProps): React.ReactElement {
  return (
    <label className={`forge-check-row ${className}`}>
      <input type="radio" name={name} className="forge-radio" checked={checked} onChange={onChange} />
      <span className="min-w-0 flex-1 text-sm text-[var(--text-secondary)]">{label}</span>
    </label>
  )
}
