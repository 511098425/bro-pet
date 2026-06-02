import type { PersonalityState, PetEvent } from '../../shared/types'
import { clamp } from './state-engine'

const PERSONALITY_EVENT_GAIN: Record<PetEvent['type'], { playful: number; clingy: number; curious: number }> = {
  pet: { playful: 1, clingy: 1, curious: 0 },
  drag: { playful: 3, clingy: 0, curious: 0 },
  chat: { playful: 0, clingy: 2, curious: 1 },
  feed: { playful: 0, clingy: 0, curious: 3 }
}

export function initialPersonality(now: number): PersonalityState {
  return { playful: 50, clingy: 50, curious: 50, updatedAt: now }
}

export function applyPersonalityEvent(state: PersonalityState, event: PetEvent, now: number): PersonalityState {
  const gain = PERSONALITY_EVENT_GAIN[event.type]
  return {
    playful: clamp(state.playful + gain.playful),
    clingy: clamp(state.clingy + gain.clingy),
    curious: clamp(state.curious + gain.curious),
    updatedAt: now
  }
}

export function personalityPromptFragment(personality: PersonalityState): string {
  const traits: string[] = []
  if (personality.playful >= 70) traits.push('更调皮')
  if (personality.clingy >= 70) traits.push('更黏人')
  if (personality.curious >= 70) traits.push('好奇心强')
  if (personality.playful <= 35) traits.push('更安静')
  if (personality.clingy <= 35) traits.push('更独立')
  return traits.length > 0 ? traits.join('；') : '性格平衡'
}
