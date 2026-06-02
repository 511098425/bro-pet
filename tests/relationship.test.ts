import { describe, expect, it } from 'vitest'
import { applyRelationshipEvent, initialRelationship } from '../src/main/brain/relationship'

describe('relationship', () => {
  it('starts at level 1 with zero intimacy and xp', () => {
    expect(initialRelationship(100)).toEqual({ intimacy: 0, xp: 0, level: 1, updatedAt: 100 })
  })

  it('chat increases intimacy and xp', () => {
    const next = applyRelationshipEvent(initialRelationship(0), { type: 'chat' }, 10)

    expect(next.intimacy).toBe(6)
    expect(next.xp).toBe(8)
    expect(next.level).toBe(1)
    expect(next.updatedAt).toBe(10)
  })

  it('levels up from accumulated xp', () => {
    const next = applyRelationshipEvent({ intimacy: 95, xp: 98, level: 1, updatedAt: 0 }, { type: 'feed' }, 10)

    expect(next.intimacy).toBe(100)
    expect(next.xp).toBe(108)
    expect(next.level).toBe(2)
  })
})
