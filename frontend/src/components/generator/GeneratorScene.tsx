import type React from 'react'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'

type Props = {
  className?: string
  intensity?: number
}

function readAccent(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--icon-accent').trim() || '#a1a1aa'
}

export default function GeneratorScene({ className = '', intensity = 1 }: Props): React.ReactElement {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const accent = new THREE.Color(readAccent())
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
    camera.position.set(0, 0.2, 4.2)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setClearColor(0x000000, 0)
    host.appendChild(renderer.domElement)

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.05, 1),
      new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.22 * intensity }),
    )
    scene.add(core)

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.012, 8, 96),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.35 * intensity }),
    )
    ring.rotation.x = Math.PI * 0.42
    scene.add(ring)

    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.008, 6, 120),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.14 * intensity }),
    )
    orbit.rotation.x = Math.PI * 0.62
    orbit.rotation.y = Math.PI * 0.2
    scene.add(orbit)

    const particleCount = 120
    const positions = new Float32Array(particleCount * 3)
    for (let i = 0; i < particleCount; i += 1) {
      const r = 1.8 + Math.random() * 1.4
      const a = Math.random() * Math.PI * 2
      const b = Math.acos(2 * Math.random() - 1)
      positions[i * 3] = r * Math.sin(b) * Math.cos(a)
      positions[i * 3 + 1] = r * Math.sin(b) * Math.sin(a) * 0.5
      positions[i * 3 + 2] = r * Math.cos(b) * 0.35
    }
    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({
        color: accent,
        size: 0.04,
        transparent: true,
        opacity: 0.45 * intensity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    scene.add(particles)

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      camera.aspect = w / Math.max(h, 1)
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    resize()
    window.addEventListener('resize', resize)

    let frameId = 0
    const start = performance.now()
    let visible = true
    const onVis = () => {
      visible = document.visibilityState === 'visible'
    }
    document.addEventListener('visibilitychange', onVis)

    const animate = (now: number) => {
      frameId = requestAnimationFrame(animate)
      if (!visible) return
      const t = (now - start) * 0.001
      core.rotation.x = t * 0.14
      core.rotation.y = t * 0.19
      ring.rotation.z = t * 0.11
      orbit.rotation.y = t * 0.08
      renderer.render(scene, camera)
    }
    frameId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVis)
      core.geometry.dispose()
      ;(core.material as THREE.Material).dispose()
      ring.geometry.dispose()
      ;(ring.material as THREE.Material).dispose()
      orbit.geometry.dispose()
      ;(orbit.material as THREE.Material).dispose()
      particleGeo.dispose()
      ;(particles.material as THREE.Material).dispose()
      renderer.dispose()
      host.removeChild(renderer.domElement)
    }
  }, [intensity])

  return <div ref={hostRef} className={className} aria-hidden />
}
