import { describe, it, expect } from 'vitest'
import { applyClip, selectClip, type AnimInputs } from '../src/renderer/pet/animator'
import { buildMinion } from '../src/renderer/pet/minion'

const base = (over: Partial<AnimInputs> = {}): AnimInputs => ({
  state: { mood: 50, energy: 50, satiety: 50, activity: 50, updatedAt: 0 },
  isWalking: false,
  isTalking: false,
  hasSensedFile: false,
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
  it('感知到文件时进入 curious', () => {
    expect(selectClip(base({ hasSensedFile: true, isWalking: true }))).toBe('curious')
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

describe('applyClip 表情', () => {
  it('curious 明显改变眉毛、瞳孔和嘴型', () => {
    const parts = buildMinion()
    applyClip(parts, 'idle', 0)
    const idleMouthY = parts.mouth.scale.y

    applyClip(parts, 'curious', 0)

    expect(parts.leftBrow.rotation.z).toBeGreaterThan(0.15)
    expect(parts.rightBrow.rotation.z).toBeLessThan(-0.15)
    expect(parts.leftPupil.position.x).toBeGreaterThan(0)
    expect(parts.rightPupil.position.x).toBeGreaterThan(0)
    expect(parts.mouth.scale.y).toBeGreaterThan(idleMouthY)
  })
})
