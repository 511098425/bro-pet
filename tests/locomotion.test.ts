import { describe, it, expect } from 'vitest'
import { dragLoco, initialLoco, stepLoco, IDLE_REST_MIN_MS, NATURAL_MOVE_RADIUS, PET_SIZE, type Bounds } from '../src/renderer/pet/locomotion'

const bounds: Bounds = { width: 1000, height: 800 }

describe('stepLoco', () => {
  it('idle 未到休息结束时间不会开始走', () => {
    const s0 = { ...initialLoco(bounds), mode: 'idle' as const, restUntil: 5000 }
    const s1 = stepLoco(s0, 0.1, 1000, bounds, () => 0)
    expect(s1.mode).toBe('idle')
  })

  it('idle 到点后低概率开始走，并只设定附近目标', () => {
    const s0 = { ...initialLoco(bounds), mode: 'idle' as const, restUntil: 0 }
    const values = [0.05, 0, 1]
    const s1 = stepLoco(s0, 0.1, 1000, bounds, () => values.shift() ?? 0.5)
    expect(s1.mode).toBe('walking')
    expect(s1.target).not.toBeNull()
    expect(Math.hypot((s1.target?.x ?? 0) - s0.x, (s1.target?.y ?? 0) - s0.y)).toBeLessThanOrEqual(NATURAL_MOVE_RADIUS)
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
    expect(s1.restUntil).toBeGreaterThanOrEqual(3000 + IDLE_REST_MIN_MS)
  })

  it('始终把位置钳制在边界内', () => {
    const s0 = { ...initialLoco(bounds), mode: 'walking' as const, x: -50, y: -50, target: { x: -200, y: -200 } }
    const s1 = stepLoco(s0, 1, 4000, bounds, () => 0.5)
    expect(s1.x).toBeGreaterThanOrEqual(0)
    expect(s1.y).toBeGreaterThanOrEqual(0)
  })

  it('拖动会直接更新位置、停止自动行走并延后下一次移动', () => {
    const s0 = { ...initialLoco(bounds), mode: 'walking' as const, target: { x: 900, y: 100 } }
    const s1 = dragLoco(s0, { x: 2000, y: -20 }, 7000, bounds)
    expect(s1.x).toBe(bounds.width - PET_SIZE)
    expect(s1.y).toBe(0)
    expect(s1.mode).toBe('idle')
    expect(s1.target).toBeNull()
    expect(s1.restUntil).toBeGreaterThanOrEqual(7000 + IDLE_REST_MIN_MS)
  })
})
