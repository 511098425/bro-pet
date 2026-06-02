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

  it('把最近摄取文件摘要注入系统提示词', () => {
    const sys = buildSystemPrompt(
      { mood: 50, energy: 50, satiety: 50, activity: 50, updatedAt: 0 },
      [{ name: 'plan.md', preview: '下周要准备演示', ingestedAt: 123 }]
    )

    expect(sys).toContain('[最近吃过的文件]')
    expect(sys).toContain('plan.md：下周要准备演示')
  })

  it('把关系等级注入系统提示词', () => {
    const sys = buildSystemPrompt(
      { mood: 50, energy: 50, satiety: 50, activity: 50, updatedAt: 0 },
      [],
      { intimacy: 42, xp: 120, level: 2, updatedAt: 10 }
    )

    expect(sys).toContain('[关系] 亲密度 42/100；等级 2。')
  })

  it('把性格倾向注入系统提示词', () => {
    const sys = buildSystemPrompt(
      { mood: 50, energy: 50, satiety: 50, activity: 50, updatedAt: 0 },
      [],
      null,
      { playful: 80, clingy: 30, curious: 75, updatedAt: 10 }
    )

    expect(sys).toContain('[性格]')
    expect(sys).toContain('更调皮')
    expect(sys).toContain('好奇心强')
  })

  it('把长期记忆注入系统提示词', () => {
    const sys = buildSystemPrompt(
      { mood: 50, energy: 50, satiety: 50, activity: 50, updatedAt: 0 },
      [],
      null,
      null,
      [{ content: '用户周五有面试', source: 'chat', createdAt: 1 }]
    )

    expect(sys).toContain('[长期记忆]')
    expect(sys).toContain('用户周五有面试')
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
