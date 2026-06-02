import { describe, expect, it } from 'vitest'
import { PERSONA, buildMessages, buildSystemPrompt } from '../src/main/ai/prompt'

describe('buildSystemPrompt', () => {
  it('包含稳定人设并按心情/精力分支', () => {
    const sys = buildSystemPrompt({ mood: 90, energy: 80, satiety: 50, activity: 50, updatedAt: 0 })
    expect(sys).toContain(PERSONA)
    expect(sys).toContain('心情很好')
  })

  it('低精力 -> 犯困措辞', () => {
    const sys = buildSystemPrompt({ mood: 50, energy: 10, satiety: 50, activity: 50, updatedAt: 0 })
    expect(sys).toContain('犯困')
  })
})

describe('buildMessages', () => {
  it('把用户输入追加在历史尾部', () => {
    const msgs = buildMessages(
      [
        { role: 'user', content: 'a' },
        { role: 'assistant', content: 'b' }
      ],
      'c'
    )
    expect(msgs[msgs.length - 1]).toEqual({ role: 'user', content: 'c' })
  })

  it('按 maxTurns 截断历史（保留最近）', () => {
    const hist = Array.from({ length: 40 }, (_, i) => ({ role: 'user' as const, content: String(i) }))
    const msgs = buildMessages(hist, 'last', 5)
    expect(msgs.length).toBe(11)
    expect(msgs[msgs.length - 1].content).toBe('last')
  })
})
