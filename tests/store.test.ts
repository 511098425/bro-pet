import { describe, it, expect } from 'vitest'
import { Store } from '../src/main/persistence/store'

describe('Store 状态存取', () => {
  it('新库 loadState 返回 null', () => {
    const s = new Store(':memory:')
    expect(s.loadState()).toBeNull()
  })

  it('saveState 后 loadState 回读相同值', () => {
    const s = new Store(':memory:')
    const state = { mood: 60, energy: 55, satiety: 40, activity: 30, updatedAt: 12345 }
    s.saveState(state)
    expect(s.loadState()).toEqual(state)
  })

  it('再次 saveState 覆盖（单行）', () => {
    const s = new Store(':memory:')
    s.saveState({ mood: 1, energy: 1, satiety: 1, activity: 1, updatedAt: 1 })
    s.saveState({ mood: 2, energy: 2, satiety: 2, activity: 2, updatedAt: 2 })
    expect(s.loadState()?.mood).toBe(2)
  })
})

describe('Store 设置', () => {
  it('getSetting 缺失返回 null；setSetting 后回读', () => {
    const s = new Store(':memory:')
    expect(s.getSetting('model')).toBeNull()
    s.setSetting('model', 'claude-sonnet-4-6')
    expect(s.getSetting('model')).toBe('claude-sonnet-4-6')
  })

  it('setSetting 覆盖同 key', () => {
    const s = new Store(':memory:')
    s.setSetting('model', 'a')
    s.setSetting('model', 'b')
    expect(s.getSetting('model')).toBe('b')
  })
})
