import Anthropic from '@anthropic-ai/sdk'
import type { ChatMessage } from '../../shared/types'
import type { AIProvider, ChatOpts } from './provider'
import { extractTextDelta } from './provider'

interface AnthropicClient {
  messages: {
    stream(body: unknown, options?: unknown): AsyncIterable<unknown>
  }
}

export class AnthropicAdapter implements AIProvider {
  readonly id = 'anthropic'
  private client: AnthropicClient

  constructor(apiKey: string, opts: { baseURL?: string; client?: AnthropicClient } = {}) {
    this.client = opts.client ?? new Anthropic({ apiKey, ...(opts.baseURL ? { baseURL: opts.baseURL } : {}) })
  }

  async *chat(messages: ChatMessage[], systemPrompt: string, opts: ChatOpts): AsyncIterable<string> {
    const stream = this.client.messages.stream(
      {
        model: opts.model,
        max_tokens: 1024,
        system: [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }],
        messages: messages.map((m) => ({ role: m.role, content: m.content }))
      },
      { signal: opts.signal }
    )

    for await (const event of stream) {
      const text = extractTextDelta(event)
      if (text) yield text
    }
  }
}
