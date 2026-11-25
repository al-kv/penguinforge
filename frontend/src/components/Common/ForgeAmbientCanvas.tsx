import type React from 'react'
import { useEffect, useRef } from 'react'

type Props = {
  className?: string
  variant?: 'hero' | 'subtle' | 'card'
}

function readAccentRgb(): [number, number, number] {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--icon-accent').trim()
  const probe = document.createElement('span')
  probe.style.color = raw || '#a1a1aa'
  document.body.appendChild(probe)
  const computed = getComputedStyle(probe).color
  document.body.removeChild(probe)
  const m = computed.match(/[\d.]+/g)
  if (!m || m.length < 3) return [167, 139, 250]
  return [Number(m[0]), Number(m[1]), Number(m[2])]
}

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  a: number
  pulse: number
}

export default function ForgeAmbientCanvas({ className = '', variant = 'subtle' }: Props): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const density = variant === 'hero' ? 1 : variant === 'card' ? 0.45 : 0.7
    const count = Math.floor((variant === 'hero' ? 90 : variant === 'card' ? 36 : 58) * density)

    let accent = readAccentRgb()
    let w = 0
    let h = 0
    let particles: Particle[] = []
    let frameId = 0
    let visible = true
    const start = performance.now()

    const spawn = (): Particle => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.18,
      r: 0.6 + Math.random() * 2.2,
      a: 0.08 + Math.random() * 0.35,
      pulse: Math.random() * Math.PI * 2,
    })

    const resize = () => {
      const parent = canvas.parentElement
      if (!parent) return
      w = parent.clientWidth
      h = parent.clientHeight
      const dpr = Math.min(window.devicePixelRatio, 1.5)
      canvas.width = Math.max(1, Math.floor(w * dpr))
      canvas.height = Math.max(1, Math.floor(h * dpr))
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      particles = Array.from({ length: count }, spawn)
    }

    const drawOrb = (cx: number, cy: number, radius: number, alpha: number) => {
      const [r, g, b] = accent
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
      grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`)
      grad.addColorStop(0.45, `rgba(${r},${g},${b},${alpha * 0.25})`)
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.fill()
    }

    const animate = (now: number) => {
      frameId = requestAnimationFrame(animate)
      if (!visible || w === 0 || h === 0) return

      const t = (now - start) * 0.001
      ctx.clearRect(0, 0, w, h)

      const [ar, ag, ab] = accent
      const orbScale = variant === 'hero' ? 1 : 0.65
      drawOrb(w * 0.72 + Math.sin(t * 0.15) * 24, h * 0.28 + Math.cos(t * 0.12) * 18, 120 * orbScale, 0.14)
      drawOrb(w * 0.18 + Math.cos(t * 0.1) * 20, h * 0.62 + Math.sin(t * 0.14) * 16, 95 * orbScale, 0.1)

      for (const p of particles) {
        p.x += p.vx
        p.y += p.vy
        if (p.x < -8) p.x = w + 8
        if (p.x > w + 8) p.x = -8
        if (p.y < -8) p.y = h + 8
        if (p.y > h + 8) p.y = -8

        const flicker = 0.55 + 0.45 * Math.sin(t * 1.8 + p.pulse)
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r * flicker, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${ar},${ag},${ab},${p.a * flicker})`
        ctx.fill()
      }

      if (variant === 'hero') {
        ctx.strokeStyle = `rgba(${ar},${ag},${ab},0.06)`
        ctx.lineWidth = 1
        for (let i = 0; i < 5; i += 1) {
          const y = ((t * 28 + i * (h / 5)) % (h + 40)) - 20
          ctx.beginPath()
          ctx.moveTo(0, y)
          ctx.lineTo(w, y)
          ctx.stroke()
        }
      }
    }

    const onVis = () => {
      visible = document.visibilityState === 'visible'
    }

    const onTheme = () => {
      accent = readAccentRgb()
    }

    resize()
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVis)
    const observer = new MutationObserver(onTheme)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    frameId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVis)
      observer.disconnect()
    }
  }, [variant])

  return <canvas ref={canvasRef} className={`forge-ambient__canvas ${className}`} aria-hidden />
}
