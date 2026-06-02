import type { PetEvent, RelationshipState } from '../../shared/types'

const RELATIONSHIP_EVENT_GAIN: Record<PetEvent['type'], { intimacy: number; xp: number }> = {
  pet: { intimacy: 4, xp: 4 },
  drag: { intimacy: 2, xp: 3 },
  chat: { intimacy: 6, xp: 8 },
  feed: { intimacy: 8, xp: 10 }
}

export function initialRelationship(now: number): RelationshipState {
  return { intimacy: 0, xp: 0, level: 1, updatedAt: now }
}

export function levelFromXp(xp: number): number {
  return Math.max(1, Math.floor(xp / 100) + 1)
}

export function applyRelationshipEvent(state: RelationshipState, event: PetEvent, now: number): RelationshipState {
  const gain = RELATIONSHIP_EVENT_GAIN[event.type]
  const xp = state.xp + gain.xp
  return {
    intimacy: Math.min(100, state.intimacy + gain.intimacy),
    xp,
    level: levelFromXp(xp),
    updatedAt: now
  }
}
