export interface Bounds {
  width: number
  height: number
}

export interface LocoState {
  x: number
  y: number
  mode: 'idle' | 'walking'
  target: { x: number; y: number } | null
  restUntil: number
  facing: 1 | -1
}

export const PET_SIZE = 160

const SPEED = 90
const ARRIVE = 6

const clampPos = (v: number, max: number): number => Math.max(0, Math.min(max, v))

export function initialLoco(b: Bounds): LocoState {
  return {
    x: (b.width - PET_SIZE) / 2,
    y: (b.height - PET_SIZE) / 2,
    mode: 'idle',
    target: null,
    restUntil: 0,
    facing: 1
  }
}

function pickTarget(b: Bounds, rng: () => number): { x: number; y: number } {
  return {
    x: rng() * (b.width - PET_SIZE),
    y: rng() * (b.height - PET_SIZE)
  }
}

export function stepLoco(s: LocoState, dtSec: number, now: number, b: Bounds, rng: () => number): LocoState {
  const maxX = b.width - PET_SIZE
  const maxY = b.height - PET_SIZE

  if (s.mode === 'idle') {
    if (now >= s.restUntil && rng() > 0.3) {
      return { ...s, mode: 'walking', target: pickTarget(b, rng) }
    }
    return s
  }

  const target = s.target ?? pickTarget(b, rng)
  const dx = target.x - s.x
  const dy = target.y - s.y
  const dist = Math.hypot(dx, dy)

  if (dist <= ARRIVE) {
    return {
      ...s,
      x: clampPos(target.x, maxX),
      y: clampPos(target.y, maxY),
      mode: 'idle',
      target: null,
      restUntil: now + 2000 + rng() * 3000
    }
  }

  const step = Math.min(dist, SPEED * dtSec)
  const nx = clampPos(s.x + (dx / dist) * step, maxX)
  const ny = clampPos(s.y + (dy / dist) * step, maxY)
  return { ...s, x: nx, y: ny, facing: dx >= 0 ? 1 : -1 }
}
