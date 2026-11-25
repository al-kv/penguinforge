import type React from 'react'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'

type Props = {
  className?: string
  disabled?: boolean
}

function readThemeColors(): { primary: string; secondary: string; fog: string } {
  const style = getComputedStyle(document.documentElement)
  return {
    primary: style.getPropertyValue('--icon-accent').trim() || '#c084fc',
    secondary: style.getPropertyValue('--chart-accent-2').trim() || '#818cf8',
    fog: style.getPropertyValue('--page-bg').trim() || '#08070f',
  }
}

export default function LandingHeroScene({ className = '', disabled = false }: Props): React.ReactElement {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (disabled) return undefined
    const host = hostRef.current
    if (!host) return undefined

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return undefined

    const { primary, secondary, fog } = readThemeColors()
    const colorA = new THREE.Color(primary)
    const colorB = new THREE.Color(secondary)
    const fogColor = new THREE.Color(fog)

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.048)

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100)
    camera.position.set(0, 0.15, 7.5)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    renderer.setClearColor(0x000000, 0)
    host.appendChild(renderer.domElement)

    const isMobile = window.innerWidth < 768
    const particleCount = isMobile ? 480 : 1000
    const positions = new Float32Array(particleCount * 3)
    const targets = new Float32Array(particleCount * 3)
    const seeds = new Float32Array(particleCount)

    const spread = isMobile ? 5.2 : 7.2
    for (let i = 0; i < particleCount; i += 1) {
      const i3 = i * 3
      const radius = spread * (0.3 + Math.random() * 0.7)
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      targets[i3] = radius * Math.sin(phi) * Math.cos(theta)
      targets[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.5
      targets[i3 + 2] = radius * Math.cos(phi) * 0.32 - 1.4
      positions[i3] = 0
      positions[i3 + 1] = 0
      positions[i3 + 2] = 0
      seeds[i] = Math.random() * Math.PI * 2
    }

    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const particleMat = new THREE.PointsMaterial({
      color: colorA,
      size: isMobile ? 0.026 : 0.032,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })
    const particles = new THREE.Points(particleGeo, particleMat)
    scene.add(particles)

    const focal = new THREE.Group()
    focal.position.set(1.9, 0.1, -1.6)
    scene.add(focal)

    const wireSphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(isMobile ? 1.45 : 1.95, 1),
      new THREE.MeshBasicMaterial({ color: colorB, wireframe: true, transparent: true, opacity: 0.12 }),
    )
    focal.add(wireSphere)

    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(isMobile ? 1.05 : 1.38, 0.01, 8, 120),
      new THREE.MeshBasicMaterial({ color: colorA, transparent: true, opacity: 0.2 }),
    )
    torus.rotation.x = Math.PI * 0.46
    focal.add(torus)

    const orbitAMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.16, depthWrite: false, color: colorA })
    const orbitA = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 129 }, (_, i) => {
          const a = (i / 128) * Math.PI * 2
          const r = isMobile ? 2.2 : 2.8
          return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.35, Math.sin(a) * r * 0.2)
        }),
      ),
      orbitAMat,
    )
    orbitA.rotation.x = Math.PI * 0.38
    orbitA.position.copy(focal.position)
    scene.add(orbitA)

    const orbitBMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.14, depthWrite: false, color: colorB })
    const orbitB = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 97 }, (_, i) => {
          const a = (i / 96) * Math.PI * 2
          const r = isMobile ? 1.6 : 2.1
          return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.35, Math.sin(a) * r * 0.2)
        }),
      ),
      orbitBMat,
    )
    orbitB.rotation.x = Math.PI * 0.62
    orbitB.position.set(focal.position.x - 0.2, focal.position.y - 0.15, focal.position.z + 0.3)
    scene.add(orbitB)

    const applyTheme = () => {
      const next = readThemeColors()
      particleMat.color.set(next.primary)
      wireSphere.material.color.set(next.secondary)
      torus.material.color.set(next.primary)
      orbitAMat.color.set(next.primary)
      orbitBMat.color.set(next.secondary)
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(next.fog)
      }
    }

    let width = host.clientWidth
    let height = host.clientHeight
    const resize = () => {
      width = host.clientWidth
      height = host.clientHeight
      camera.aspect = width / Math.max(height, 1)
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    }
    resize()

    const pointer = { x: 0, y: 0 }
    const onPointerMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2
      pointer.y = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('resize', resize)

    const observer = new MutationObserver(applyTheme)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    let frameId = 0
    const start = performance.now()
    let visible = true
    const onVisibility = () => {
      visible = document.visibilityState === 'visible'
    }
    document.addEventListener('visibilitychange', onVisibility)

    const disposables: Array<{ dispose: () => void }> = [
      particleGeo,
      particleMat,
      wireSphere.geometry,
      wireSphere.material as THREE.Material,
      torus.geometry,
      torus.material as THREE.Material,
      orbitA.geometry,
      orbitAMat,
      orbitB.geometry,
      orbitBMat,
    ]

    const animate = (now: number) => {
      frameId = requestAnimationFrame(animate)
      if (!visible) return

      const t = (now - start) * 0.001
      const intro = Math.min(1, t / 2.6)
      const ease = 1 - (1 - intro) ** 3

      const pos = particleGeo.attributes.position.array as Float32Array
      for (let i = 0; i < particleCount; i += 1) {
        const i3 = i * 3
        const drift = Math.sin(t * 0.22 + seeds[i]) * 0.035
        pos[i3] = targets[i3] * ease + drift
        pos[i3 + 1] = targets[i3 + 1] * ease + Math.cos(t * 0.18 + seeds[i]) * 0.025
        pos[i3 + 2] = targets[i3 + 2] * ease
      }
      particleGeo.attributes.position.needsUpdate = true
      particleMat.opacity = 0.18 + ease * 0.34

      focal.rotation.x = t * 0.07
      focal.rotation.y = t * 0.11
      orbitA.rotation.y = t * 0.09
      orbitB.rotation.z = t * 0.06

      const targetX = pointer.x * 0.28
      const targetY = -pointer.y * 0.16
      camera.position.x += (targetX - camera.position.x) * 0.03
      camera.position.y += (0.15 + targetY - camera.position.y) * 0.03
      camera.lookAt(0.55, 0, -0.45)

      renderer.render(scene, camera)
    }
    frameId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
      observer.disconnect()
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
      host.removeChild(renderer.domElement)
    }
  }, [disabled])

  return <div ref={hostRef} className={className} aria-hidden />
}
