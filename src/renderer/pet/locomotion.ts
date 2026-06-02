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
export const IDLE_REST_MIN_MS = 12_000
export const IDLE_REST_MAX_MS = 30_000
export const NATURAL_MOVE_RADIUS = 220

const SPEED = 90
const ARRIVE = 6
const WALK_CHANCE = 0.18
const MIN_MOVE_RADIUS = 70

const clampPos = (v: number, max: number): number => Math.max(0, Math.min(max, v))

export function initialLoco(b: Bounds, now = 0): LocoState {
  return {
    x: (b.width - PET_SIZE) / 2,
    y: (b.height - PET_SIZE) / 2,
    mode: 'idle',
    target: null,
    restUntil: now + IDLE_REST_MIN_MS,
    facing: 1
  }
}

function pickTarget(s: LocoState, b: Bounds, rng: () => number): { x: number; y: number } {
  const angle = rng() * Math.PI * 2
  const distance = MIN_MOVE_RADIUS + rng() * (NATURAL_MOVE_RADIUS - MIN_MOVE_RADIUS)
  return {
    x: clampPos(s.x + Math.cos(angle) * distance, b.width - PET_SIZE),
    y: clampPos(s.y + Math.sin(angle) * distance, b.height - PET_SIZE)
  }
}

function nextRestUntil(now: number, rng: () => number): number {
  return now + IDLE_REST_MIN_MS + rng() * (IDLE_REST_MAX_MS - IDLE_REST_MIN_MS)
}

export function dragLoco(s: LocoState, pos: { x: number; y: number }, now: number, b: Bounds): LocoState {
  return {
    ...s,
    x: clampPos(pos.x, b.width - PET_SIZE),
    y: clampPos(pos.y, b.height - PET_SIZE),
    mode: 'idle',
    target: null,
    restUntil: now + IDLE_REST_MIN_MS
  }
}

export function stepLoco(s: LocoState, dtSec: number, now: number, b: Bounds, rng: () => number): LocoState {
  const maxX = b.width - PET_SIZE
  const maxY = b.height - PET_SIZE

  if (s.mode === 'idle') {
    if (now >= s.restUntil && rng() < WALK_CHANCE) {
      return { ...s, mode: 'walking', target: pickTarget(s, b, rng) }
    }
    return s
  }

  const target = s.target ?? pickTarget(s, b, rng)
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
      restUntil: nextRestUntil(now, rng)
    }
  }

  const step = Math.min(dist, SPEED * dtSec)
  const nx = clampPos(s.x + (dx / dist) * step, maxX)
  const ny = clampPos(s.y + (dy / dist) * step, maxY)
  return { ...s, x: nx, y: ny, facing: dx >= 0 ? 1 : -1 }
}
