import type { PetState, PetEvent } from '../../shared/types'

export const STATE_MIN = 0
export const STATE_MAX = 100

export const clamp = (v: number): number => Math.max(STATE_MIN, Math.min(STATE_MAX, v))

export function initialState(now: number): PetState {
  return { mood: 70, energy: 80, satiety: 70, activity: 50, updatedAt: now }
}

// 每小时衰减点数
const DECAY_PER_HOUR = { mood: 4, energy: 6, satiety: 10, activity: 8 } as const

export function tick(state: PetState, now: number): PetState {
  const hours = Math.max(0, (now - state.updatedAt) / 3_600_000)
  return {
    mood: clamp(state.mood - DECAY_PER_HOUR.mood * hours),
    energy: clamp(state.energy - DECAY_PER_HOUR.energy * hours),
    satiety: clamp(state.satiety - DECAY_PER_HOUR.satiety * hours),
    activity: clamp(state.activity - DECAY_PER_HOUR.activity * hours),
    updatedAt: now
  }
}

export function applyEvent(state: PetState, event: PetEvent, now: number): PetState {
  const b = tick(state, now) // 先衰减到 now，再叠加事件
  switch (event.type) {
    case 'pet':
      return { ...b, mood: clamp(b.mood + 12), activity: clamp(b.activity + 6) }
    case 'feed':
      return { ...b, satiety: clamp(b.satiety + 25), mood: clamp(b.mood + 5) }
    case 'chat':
      return { ...b, mood: clamp(b.mood + 6), energy: clamp(b.energy - 3), activity: clamp(b.activity + 10) }
    case 'drag':
      return { ...b, activity: clamp(b.activity + 8), mood: clamp(b.mood + 2) }
  }
}
