import { describe, expect, it } from 'vitest'
import { AnthropicAdapter } from '../src/main/ai/anthropic-adapter'

describe('AnthropicAdapter', () => {
  it('使用 prompt caching system block 并逐段产出文本 delta', async () => {
    const calls: Array<{ body: unknown; options: unknown }> = []
    const fakeClient = {
      messages: {
        stream(body: unknown, options: unknown) {
          calls.push({ body, options })
          return (async function* () {
            yield { type: 'message_start' }
            yield { type: 'content_block_delta', delta: { type: 'text_delta', text: '你' } }
            yield { type: 'content_block_delta', delta: { type: 'text_delta', text: '好' } }
          })()
        }
      }
    }
    const signal = new AbortController().signal
    const adapter = new AnthropicAdapter('test-key', { client: fakeClient })

    let text = ''
    for await (const chunk of adapter.chat([{ role: 'user', content: 'hi' }], 'sys', { model: 'claude-test', signal })) {
      text += chunk
    }

    expect(text).toBe('你好')
    expect(calls[0]).toEqual({
      body: {
        model: 'claude-test',
        max_tokens: 1024,
        system: [{ type: 'text', text: 'sys', cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: 'hi' }]
      },
      options: { signal }
    })
  })
})
