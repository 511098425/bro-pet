import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { PetEventType, PetState } from '../../shared/types'
import { applyClip, selectClip } from './animator'
import { initialLoco, PET_SIZE, stepLoco, type Bounds } from './locomotion'
import { buildMinion } from './minion'

interface Props {
  state: PetState | null
  onEvent: (type: Extract<PetEventType, 'pet' | 'drag'>) => void
}

export function PetCanvas({ state, onEvent }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef<PetState | null>(state)
  const pettedUntilRef = useRef(0)
  stateRef.current = state

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setClearColor(0x000000, 0)
    renderer.setSize(PET_SIZE, PET_SIZE)
    renderer.setPixelRatio(window.devicePixelRatio)
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
    camera.position.set(0, 0, 5)
    scene.add(new THREE.AmbientLight(0xffffff, 0.8))

    const dir = new THREE.DirectionalLight(0xffffff, 0.8)
    dir.position.set(2, 4, 3)
    scene.add(dir)

    const parts = buildMinion()
    scene.add(parts.root)

    const bounds: Bounds = { width: window.innerWidth, height: window.innerHeight }
    let loco = initialLoco(bounds)

    const onEnter = (): void => window.petApi.setHover(true)
    const onLeave = (): void => window.petApi.setHover(false)
    mount.addEventListener('pointerenter', onEnter)
    mount.addEventListener('pointerleave', onLeave)

    let dragging = false
    let movedWhileDown = false
    const onDown = (): void => {
      dragging = true
      movedWhileDown = false
    }
    const onMove = (): void => {
      if (dragging) movedWhileDown = true
    }
    const onUp = (): void => {
      if (dragging) {
        if (movedWhileDown) {
          onEvent('drag')
        } else {
          onEvent('pet')
          pettedUntilRef.current = performance.timeOrigin + performance.now() + 800
        }
      }
      dragging = false
    }
    mount.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)

    let raf = 0
    let last = performance.now()
    const tickFrame = (): void => {
      const nowPerf = performance.now()
      const now = performance.timeOrigin + nowPerf
      const dt = Math.min(0.05, (nowPerf - last) / 1000)
      last = nowPerf

      loco = stepLoco(loco, dt, now, bounds, Math.random)
      mount.style.transform = `translate(${loco.x}px, ${loco.y}px)`

      const currentState = stateRef.current
      if (currentState) {
        const clip = selectClip({
          state: currentState,
          isWalking: loco.mode === 'walking',
          isTalking: false,
          pettedUntil: pettedUntilRef.current,
          now
        })
        applyClip(parts, clip, nowPerf / 1000)
      }
      parts.root.scale.x = Math.abs(parts.root.scale.x) * loco.facing

      renderer.render(scene, camera)
      raf = requestAnimationFrame(tickFrame)
    }
    raf = requestAnimationFrame(tickFrame)

    return () => {
      cancelAnimationFrame(raf)
      mount.removeEventListener('pointerenter', onEnter)
      mount.removeEventListener('pointerleave', onLeave)
      mount.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      renderer.dispose()
      mount.removeChild(renderer.domElement)
    }
  }, [onEvent])

  return <div ref={mountRef} style={{ position: 'absolute', top: 0, left: 0, width: PET_SIZE, height: PET_SIZE, cursor: 'grab' }} />
}
