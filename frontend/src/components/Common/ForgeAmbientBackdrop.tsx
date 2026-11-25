import type React from 'react'
import { useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import ForgeAmbientCanvas from './ForgeAmbientCanvas'

type Props = {
  className?: string
  /** Если появится файл из Higgsfield — подхватится автоматически */
  videoSrc?: string
  poster?: string
  variant?: 'hero' | 'subtle' | 'card'
  /** Процедурная canvas-анимация (по умолчанию вкл.) */
  animated?: boolean
}

const DEFAULT_HERO_POSTER = '/assets/images/hero-poster.png'

export default function ForgeAmbientBackdrop({
  className = '',
  videoSrc,
  poster = DEFAULT_HERO_POSTER,
  variant = 'subtle',
  animated = true,
}: Props): React.ReactElement {
  const reduceMotion = useReducedMotion()
  const [videoFailed, setVideoFailed] = useState(false)
  const showVideo = Boolean(videoSrc) && !reduceMotion && !videoFailed
  const showCanvas = animated && !reduceMotion && !showVideo

  return (
    <div className={`forge-ambient forge-ambient--${variant} ${className}`} aria-hidden>
      {showVideo ? (
        <video
          className="forge-ambient__video"
          autoPlay
          muted
          loop
          playsInline
          poster={poster}
          src={videoSrc}
          onError={() => setVideoFailed(true)}
        />
      ) : null}
      {showCanvas ? <ForgeAmbientCanvas variant={variant} /> : null}
      <div
        className="forge-ambient__poster"
        style={poster ? { backgroundImage: `url(${poster})` } : undefined}
        aria-hidden
      />
      <div className="forge-ambient__mesh" />
      <div className="forge-ambient__vignette" />
    </div>
  )
}
