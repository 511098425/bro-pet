import { describe, it, expect } from 'vitest'
import { selectClip, type AnimInputs } from '../src/renderer/pet/animator'

const base = (over: Partial<AnimInputs> = {}): AnimInputs => ({
  state: { mood: 50, energy: 50, satiety: 50, activity: 50, updatedAt: 0 },
  isWalking: false,
  isTalking: false,
  pettedUntil: 0,
  now: 1000,
  ...over
})

describe('selectClip 优先级', () => {
  it('被摸窗口内优先 petted', () => {
    expect(selectClip(base({ pettedUntil: 2000, isTalking: true }))).toBe('petted')
  })
  it('说话优先于走/睡', () => {
    expect(selectClip(base({ isTalking: true, isWalking: true }))).toBe('talking')
  })
  it('走优先于待机', () => {
    expect(selectClip(base({ isWalking: true }))).toBe('walk')
  })
  it('低精力 → sleepy', () => {
    expect(selectClip(base({ state: { mood: 50, energy: 10, satiety: 50, activity: 50, updatedAt: 0 } }))).toBe('sleepy')
  })
  it('高心情 → happy', () => {
    expect(selectClip(base({ state: { mood: 90, energy: 80, satiety: 50, activity: 50, updatedAt: 0 } }))).toBe('happy')
  })
  it('其余 → idle', () => {
    expect(selectClip(base())).toBe('idle')
  })
})
