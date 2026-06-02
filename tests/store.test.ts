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

describe('Store 文件摄取记录', () => {
  it('保存最近摄取文件，并按最新优先回读', () => {
    const s = new Store(':memory:')

    s.saveIngestedFile({ name: 'old.md', path: '/tmp/old.md', preview: '旧内容', ingestedAt: 100 })
    s.saveIngestedFile({ name: 'new.md', path: '/tmp/new.md', preview: '新内容', ingestedAt: 200 })

    expect(s.listRecentIngestedFiles(5)).toEqual([
      { name: 'new.md', path: '/tmp/new.md', preview: '新内容', ingestedAt: 200 },
      { name: 'old.md', path: '/tmp/old.md', preview: '旧内容', ingestedAt: 100 }
    ])
  })
})

describe('Store 对话历史', () => {
  it('保存最近对话，并按时间正序回读给提示词使用', () => {
    const s = new Store(':memory:')

    s.appendConversationMessage({ role: 'user', content: '旧问题', createdAt: 100 })
    s.appendConversationMessage({ role: 'assistant', content: '旧回答', createdAt: 101 })
    s.appendConversationMessage({ role: 'user', content: '新问题', createdAt: 200 })

    expect(s.listRecentConversationMessages(2)).toEqual([
      { role: 'assistant', content: '旧回答', createdAt: 101 },
      { role: 'user', content: '新问题', createdAt: 200 }
    ])
  })
})

describe('Store 关系成长', () => {
  it('新库 loadRelationship 返回 null；save 后回读', () => {
    const s = new Store(':memory:')
    expect(s.loadRelationship()).toBeNull()

    const relationship = { intimacy: 12, xp: 34, level: 2, updatedAt: 500 }
    s.saveRelationship(relationship)

    expect(s.loadRelationship()).toEqual(relationship)
  })
})

describe('Store 性格养成', () => {
  it('新库 loadPersonality 返回 null；save 后回读', () => {
    const s = new Store(':memory:')
    expect(s.loadPersonality()).toBeNull()

    const personality = { playful: 60, clingy: 42, curious: 80, updatedAt: 600 }
    s.savePersonality(personality)

    expect(s.loadPersonality()).toEqual(personality)
  })
})

describe('Store 长期记忆', () => {
  it('保存记忆并按关键词检索', () => {
    const s = new Store(':memory:')
    s.saveMemory({ content: '用户周五有面试', source: 'chat', createdAt: 100 })
    s.saveMemory({ content: '用户喜欢咖啡', source: 'chat', createdAt: 200 })

    expect(s.searchMemories('周五 面试', 5)).toEqual([{ content: '用户周五有面试', source: 'chat', createdAt: 100 }])
  })
})
