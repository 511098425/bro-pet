import { describe, it, expect } from 'vitest'
import {
  initialState,
  tick,
  applyEvent,
  clamp,
  STATE_MIN,
  STATE_MAX
} from '../src/main/brain/state-engine'

describe('initialState', () => {
  it('所有数值落在 [0,100] 且带时间戳', () => {
    const s = initialState(1000)
    for (const k of ['mood', 'energy', 'satiety', 'activity'] as const) {
      expect(s[k]).toBeGreaterThanOrEqual(STATE_MIN)
      expect(s[k]).toBeLessThanOrEqual(STATE_MAX)
    }
    expect(s.updatedAt).toBe(1000)
  })
})

describe('clamp', () => {
  it('钳制到 [0,100]', () => {
    expect(clamp(-5)).toBe(0)
    expect(clamp(150)).toBe(100)
    expect(clamp(50)).toBe(50)
  })
})

describe('tick 时间衰减', () => {
  it('一小时后各数值按速率下降', () => {
    const s0 = initialState(0)
    const s1 = tick(s0, 3_600_000) // +1h
    expect(s1.mood).toBe(66) // 70 - 4
    expect(s1.energy).toBe(74) // 80 - 6
    expect(s1.satiety).toBe(60) // 70 - 10
    expect(s1.activity).toBe(42) // 50 - 8
    expect(s1.updatedAt).toBe(3_600_000)
  })

  it('衰减不会跌破 0', () => {
    const s0 = { mood: 1, energy: 1, satiety: 1, activity: 1, updatedAt: 0 }
    const s1 = tick(s0, 100 * 3_600_000)
    expect(s1.mood).toBe(0)
    expect(s1.satiety).toBe(0)
  })

  it('now 早于 updatedAt 时不增长（钳到 0 小时）', () => {
    const s0 = initialState(5_000_000)
    const s1 = tick(s0, 0)
    expect(s1.mood).toBe(70)
  })
})

describe('applyEvent', () => {
  it('先衰减到 now 再施加事件效果（pet 提升心情/活跃）', () => {
    const s0 = initialState(0)
    // 1 小时后被摸：mood 66 -> +12 = 78；activity 42 -> +6 = 48
    const s1 = applyEvent(s0, { type: 'pet' }, 3_600_000)
    expect(s1.mood).toBe(78)
    expect(s1.activity).toBe(48)
  })

  it('feed 提升饱足', () => {
    const s1 = applyEvent(initialState(0), { type: 'feed' }, 0)
    expect(s1.satiety).toBe(95) // 70 + 25
    expect(s1.mood).toBe(75) // 70 + 5
  })

  it('chat 提升心情/活跃但略降精力', () => {
    const s1 = applyEvent(initialState(0), { type: 'chat' }, 0)
    expect(s1.mood).toBe(76)
    expect(s1.energy).toBe(77)
    expect(s1.activity).toBe(60)
  })

  it('drag 提升活跃/心情', () => {
    const s1 = applyEvent(initialState(0), { type: 'drag' }, 0)
    expect(s1.activity).toBe(58)
    expect(s1.mood).toBe(72)
  })

  it('效果钳制在 100 以内', () => {
    const s0 = { mood: 95, energy: 50, satiety: 90, activity: 50, updatedAt: 0 }
    const s1 = applyEvent(s0, { type: 'feed' }, 0)
    expect(s1.satiety).toBe(100)
  })
})
