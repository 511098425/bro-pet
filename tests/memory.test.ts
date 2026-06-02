import { describe, expect, it } from 'vitest'
import { extractMemoryCandidates, formatMemoryPrompt, keywordScore } from '../src/main/memory/memory'

describe('memory helpers', () => {
  it('extracts simple user facts from chat text', () => {
    expect(extractMemoryCandidates('我叫小王，我周五有面试', 100)).toEqual([
      { content: '用户说：我叫小王，我周五有面试', source: 'chat', createdAt: 100 }
    ])
  })

  it('extracts file memory candidates from accepted ingestion', () => {
    expect(extractMemoryCandidates('项目计划：周五演示 MVP', 200, 'file:plan.md')).toEqual([
      { content: '文件 plan.md：项目计划：周五演示 MVP', source: 'file:plan.md', createdAt: 200 }
    ])
  })

  it('scores keyword overlap and formats prompt facts', () => {
    expect(keywordScore('周五 面试', '我周五有面试')).toBeGreaterThan(0)
    expect(formatMemoryPrompt([{ content: '用户周五有面试' }])).toBe('[长期记忆]\n- 用户周五有面试')
  })
})
