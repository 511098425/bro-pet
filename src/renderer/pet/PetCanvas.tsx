import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { PetEventType, PetState } from '../../shared/types'
import { applyClip, selectClip } from './animator'
import { fileDragTarget, fileDropMessage, isReadableTextFile, shouldTeaseFile } from './fileInteraction'
import { pickFileTeaseLine } from './filePrompt'
import { dragLoco, initialLoco, PET_SIZE, stepLoco, type Bounds } from './locomotion'
import { buildMinion } from './minion'

interface Props {
  state: PetState | null
  onEvent: (type: Extract<PetEventType, 'pet' | 'drag'>) => void
  talking?: boolean
}

export function PetCanvas({ state, onEvent, talking = false }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const canvasHostRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef<PetState | null>(state)
  const talkingRef = useRef(talking)
  const pettedUntilRef = useRef(0)
  const [bubble, setBubble] = useState('')
  stateRef.current = state
  talkingRef.current = talking

  useEffect(() => {
    const mount = mountRef.current
    const canvasHost = canvasHostRef.current
    if (!mount || !canvasHost) return

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setClearColor(0x000000, 0)
    renderer.setSize(PET_SIZE, PET_SIZE)
    renderer.setPixelRatio(window.devicePixelRatio)
    canvasHost.appendChild(renderer.domElement)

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
    let loco = initialLoco(bounds, performance.timeOrigin + performance.now())
    let bubbleTimer = 0
    let fileDrag: { active: boolean; pointer: { x: number; y: number }; teased: boolean } = {
      active: false,
      pointer: { x: 0, y: 0 },
      teased: false
    }
    const showBubble = (text: string): void => {
      setBubble(text)
      window.clearTimeout(bubbleTimer)
      bubbleTimer = window.setTimeout(() => setBubble(''), 2800)
    }

    const onEnter = (): void => window.petApi.setHover(true)
    const onLeave = (): void => window.petApi.setHover(false)
    mount.addEventListener('pointerenter', onEnter)
    mount.addEventListener('pointerleave', onLeave)

    let dragging: { active: boolean; moved: boolean; startX: number; startY: number; offsetX: number; offsetY: number } = {
      active: false,
      moved: false,
      startX: 0,
      startY: 0,
      offsetX: 0,
      offsetY: 0
    }
    const onDown = (e: PointerEvent): void => {
      e.preventDefault()
      mount.setPointerCapture(e.pointerId)
      dragging = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        offsetX: e.clientX - loco.x,
        offsetY: e.clientY - loco.y
      }
      mount.style.cursor = 'grabbing'
    }
    const onMove = (e: PointerEvent): void => {
      if (!dragging.active) return
      const distance = Math.hypot(e.clientX - dragging.startX, e.clientY - dragging.startY)
      if (distance > 6) dragging.moved = true
      const now = performance.timeOrigin + performance.now()
      loco = dragLoco(loco, { x: e.clientX - dragging.offsetX, y: e.clientY - dragging.offsetY }, now, bounds)
      mount.style.transform = `translate(${loco.x}px, ${loco.y}px)`
    }
    const onUp = (e: PointerEvent): void => {
      if (dragging.active) {
        mount.releasePointerCapture(e.pointerId)
        if (dragging.moved) {
          onEvent('drag')
        } else {
          onEvent('pet')
          pettedUntilRef.current = performance.timeOrigin + performance.now() + 800
        }
      }
      dragging = { active: false, moved: false, startX: 0, startY: 0, offsetX: 0, offsetY: 0 }
      mount.style.cursor = 'grab'
    }
    const onDragOver = (e: DragEvent): void => {
      e.preventDefault()
      if (!e.dataTransfer?.types.includes('Files')) return
      e.dataTransfer.dropEffect = 'copy'
      window.petApi.setHover(true)
      fileDrag = { active: true, pointer: { x: e.clientX, y: e.clientY }, teased: fileDrag.teased }
    }
    const onDrop = (e: DragEvent): void => {
      e.preventDefault()
      const file = e.dataTransfer?.files[0]
      if (file) {
        if (!isReadableTextFile(file)) {
          showBubble(fileDropMessage(file, ''))
        } else {
          file
            .text()
            .then((text) => showBubble(fileDropMessage(file, text)))
            .catch(() => showBubble(`${file.name} 我读不了，可能被系统拦住了。`))
        }
      }
      fileDrag = { active: false, pointer: { x: 0, y: 0 }, teased: false }
      window.petApi.setHover(false)
    }
    const onWindowDragEnter = (e: DragEvent): void => {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      window.petApi.setHover(true)
      fileDrag = { active: true, pointer: { x: e.clientX, y: e.clientY }, teased: false }
    }
    const onWindowDragOver = (e: DragEvent): void => {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
      fileDrag = { ...fileDrag, active: true, pointer: { x: e.clientX, y: e.clientY } }
    }
    const onWindowDragLeave = (e: DragEvent): void => {
      if (e.clientX !== 0 || e.clientY !== 0) return
      fileDrag = { active: false, pointer: { x: 0, y: 0 }, teased: false }
      window.petApi.setHover(false)
    }
    mount.addEventListener('pointerdown', onDown)
    mount.addEventListener('dragover', onDragOver)
    window.addEventListener('dragenter', onWindowDragEnter)
    window.addEventListener('dragover', onWindowDragOver)
    window.addEventListener('dragleave', onWindowDragLeave)
    window.addEventListener('drop', onDrop)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)

    let raf = 0
    let last = performance.now()
    const tickFrame = (): void => {
      const nowPerf = performance.now()
      const now = performance.timeOrigin + nowPerf
      const dt = Math.min(0.05, (nowPerf - last) / 1000)
      last = nowPerf

      if (!dragging.active && fileDrag.active) {
        loco = stepLoco(
          { ...loco, mode: 'walking', target: fileDragTarget(fileDrag.pointer, bounds), restUntil: now },
          dt,
          now,
          bounds,
          Math.random
        )
        if (!fileDrag.teased && shouldTeaseFile(loco, fileDrag.pointer)) {
          showBubble(pickFileTeaseLine())
          fileDrag = { ...fileDrag, teased: true }
        }
      } else if (!dragging.active) {
        loco = stepLoco(loco, dt, now, bounds, Math.random)
      }
      mount.style.transform = `translate(${loco.x}px, ${loco.y}px)`

      const currentState = stateRef.current
      if (currentState) {
        const clip = selectClip({
          state: currentState,
          isWalking: loco.mode === 'walking',
          isTalking: talkingRef.current,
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
      mount.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragenter', onWindowDragEnter)
      window.removeEventListener('dragover', onWindowDragOver)
      window.removeEventListener('dragleave', onWindowDragLeave)
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.clearTimeout(bubbleTimer)
      renderer.dispose()
      canvasHost.removeChild(renderer.domElement)
    }
  }, [onEvent])

  return (
    <div ref={mountRef} style={{ position: 'absolute', top: 0, left: 0, width: PET_SIZE, height: PET_SIZE, cursor: 'grab' }}>
      <div ref={canvasHostRef} />
      {bubble && (
        <div
          style={{
            position: 'absolute',
            left: 120,
            bottom: 128,
            maxWidth: 210,
            padding: '7px 10px',
            borderRadius: 8,
            background: 'rgba(24,24,28,0.86)',
            color: '#fff',
            font: '13px sans-serif',
            lineHeight: 1.35,
            pointerEvents: 'none',
            boxShadow: '0 6px 18px rgba(0,0,0,0.22)'
          }}
        >
          {bubble}
        </div>
      )}
    </div>
  )
}
