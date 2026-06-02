import { describe, expect, it } from 'vitest'
import { applyPersonalityEvent, initialPersonality, personalityPromptFragment } from '../src/main/brain/personality'

describe('personality', () => {
  it('starts from a neutral personality', () => {
    expect(initialPersonality(100)).toEqual({ playful: 50, clingy: 50, curious: 50, updatedAt: 100 })
  })

  it('chat makes the pet slightly clingier', () => {
    const next = applyPersonalityEvent(initialPersonality(0), { type: 'chat' }, 10)

    expect(next.playful).toBe(50)
    expect(next.clingy).toBe(52)
    expect(next.curious).toBe(51)
    expect(next.updatedAt).toBe(10)
  })

  it('drag makes the pet more playful', () => {
    const next = applyPersonalityEvent(initialPersonality(0), { type: 'drag' }, 10)

    expect(next.playful).toBe(53)
    expect(next.clingy).toBe(50)
    expect(next.curious).toBe(50)
  })

  it('prompt fragment describes dominant traits', () => {
    expect(personalityPromptFragment({ playful: 80, clingy: 30, curious: 75, updatedAt: 0 })).toContain('更调皮')
    expect(personalityPromptFragment({ playful: 30, clingy: 80, curious: 40, updatedAt: 0 })).toContain('更黏人')
  })
})
