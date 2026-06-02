import { describe, expect, it, vi } from 'vitest'
import { OpenAICompatibleAdapter } from '../src/main/ai/openai-compatible-adapter'

describe('OpenAICompatibleAdapter', () => {
  it('streams text from OpenAI-compatible chat completions endpoints', async () => {
    const chunks = [
      new TextEncoder().encode('data: {"choices":[{"delta":{"content":"你"}}]}\n\n'),
      new TextEncoder().encode('data: {"choices":[{"delta":{"content":"好"}}]}\n\n'),
      new TextEncoder().encode('data: [DONE]\n\n')
    ]
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      body: new ReadableStream({
        pull(controller) {
          const chunk = chunks.shift()
          if (chunk) controller.enqueue(chunk)
          else controller.close()
        }
      })
    })
    const adapter = new OpenAICompatibleAdapter('test-key', 'https://dashscope.aliyuncs.com/compatible-mode/v1', fetchImpl)

    let text = ''
    for await (const chunk of adapter.chat([{ role: 'user', content: 'hi' }], 'sys', { model: 'deepseek-r1' })) {
      text += chunk
    }

    expect(text).toBe('你好')
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-key',
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({
          model: 'deepseek-r1',
          stream: true,
          messages: [
            { role: 'system', content: 'sys' },
            { role: 'user', content: 'hi' }
          ]
        })
      })
    )
  })
})
