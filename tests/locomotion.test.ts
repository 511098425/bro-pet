import { describe, it, expect } from 'vitest'
import { initialLoco, stepLoco, PET_SIZE, type Bounds } from '../src/renderer/pet/locomotion'

const bounds: Bounds = { width: 1000, height: 800 }

describe('stepLoco', () => {
  it('idle 到点后开始走（rng 触发）并设定目标', () => {
    const s0 = { ...initialLoco(bounds), mode: 'idle' as const, restUntil: 0 }
    const s1 = stepLoco(s0, 0.1, 1000, bounds, () => 0.5)
    expect(s1.mode).toBe('walking')
    expect(s1.target).not.toBeNull()
  })

  it('walking 朝目标推进且不越界', () => {
    const s0 = { ...initialLoco(bounds), mode: 'walking' as const, x: 100, y: 100, target: { x: 900, y: 100 } }
    const s1 = stepLoco(s0, 0.5, 2000, bounds, () => 0.5)
    expect(s1.x).toBeGreaterThan(100)
    expect(s1.x).toBeLessThanOrEqual(bounds.width - PET_SIZE)
    expect(s1.facing).toBe(1)
  })

  it('到达目标附近转为 idle', () => {
    const s0 = { ...initialLoco(bounds), mode: 'walking' as const, x: 500, y: 300, target: { x: 503, y: 301 } }
    const s1 = stepLoco(s0, 0.1, 3000, bounds, () => 0.99)
    expect(s1.mode).toBe('idle')
  })

  it('始终把位置钳制在边界内', () => {
    const s0 = { ...initialLoco(bounds), mode: 'walking' as const, x: -50, y: -50, target: { x: -200, y: -200 } }
    const s1 = stepLoco(s0, 1, 4000, bounds, () => 0.5)
    expect(s1.x).toBeGreaterThanOrEqual(0)
    expect(s1.y).toBeGreaterThanOrEqual(0)
  })
})
