import { describe, expect, it } from 'vitest'
import { MockProvider, extractTextDelta } from '../src/main/ai/provider'

describe('MockProvider', () => {
  it('逐段产出文本，拼起来等于完整句', async () => {
    const p = new MockProvider('你好呀朋友')
    let acc = ''
    for await (const chunk of p.chat([{ role: 'user', content: 'hi' }], 'sys', { model: 'mock' })) {
      acc += chunk
    }
    expect(acc).toBe('你好呀朋友')
  })
})

describe('extractTextDelta', () => {
  it('从 anthropic text_delta 事件取文本', () => {
    expect(extractTextDelta({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'A' } })).toBe('A')
  })

  it('非文本事件返回 null', () => {
    expect(extractTextDelta({ type: 'message_start' })).toBeNull()
    expect(extractTextDelta({ type: 'content_block_delta', delta: { type: 'input_json_delta', partial_json: '{' } })).toBeNull()
  })
})

describe('无 Key 兜底', () => {
  it('MockProvider 给定兜底句会逐字产出', async () => {
    const p = new MockProvider('去设置填 Key')
    let acc = ''
    for await (const c of p.chat([], 's', { model: 'mock' })) acc += c
    expect(acc).toBe('去设置填 Key')
  })
})
