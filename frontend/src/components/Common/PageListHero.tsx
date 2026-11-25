import type React from 'react'
import type { ForgeZone } from '../../utils/forgeZones'

type Props = {
  title: string
  subtitle: string
  zone?: ForgeZone
}

export default function PageListHero({ title, subtitle, zone }: Props): React.ReactElement {
  return (
    <div className={['page-list-hero', zone ? `page-list-hero--${zone}` : ''].filter(Boolean).join(' ')}>
      <div className="page-list-hero__text">
        <p className="page-list-hero__title">{title}</p>
        <p className="page-list-hero__sub">{subtitle}</p>
      </div>
    </div>
  )
}
