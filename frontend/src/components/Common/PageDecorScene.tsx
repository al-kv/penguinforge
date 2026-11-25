import type React from 'react'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'

type Props = {
  className?: string
}

/** Лёгкая 3D-декорация для шапок списков (упражнения, команды) */
export default function PageDecorScene({ className = '' }: Props): React.ReactElement {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    const accent = new THREE.Color(
      getComputedStyle(document.documentElement).getPropertyValue('--icon-accent').trim() || '#a1a1aa',
    )

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 50)
    camera.position.z = 5

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25))
    renderer.setClearColor(0x000000, 0)
    host.appendChild(renderer.domElement)

    const geo = new THREE.OctahedronGeometry(1.1, 0)
    const mat = new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.2 })
    const mesh = new THREE.Mesh(geo, mat)
    scene.add(mesh)

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.008, 6, 64),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.28 }),
    )
    ring.rotation.x = Math.PI * 0.42
    scene.add(ring)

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
    const animate = (now: number) => {
      frameId = requestAnimationFrame(animate)
      const t = (now - start) * 0.001
      mesh.rotation.x = t * 0.25
      mesh.rotation.y = t * 0.35
      ring.rotation.z = t * 0.15
      renderer.render(scene, camera)
    }
    frameId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resize)
      geo.dispose()
      mat.dispose()
      ring.geometry.dispose()
      ;(ring.material as THREE.Material).dispose()
      renderer.dispose()
      host.removeChild(renderer.domElement)
    }
  }, [])

  return <div ref={hostRef} className={className} aria-hidden />
}
