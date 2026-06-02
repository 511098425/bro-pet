import type { ChatMessage } from '../../shared/types'
import type { AIProvider, ChatOpts } from './provider'

interface OpenAIChunk {
  choices?: Array<{ delta?: { content?: string } }>
}

export class OpenAICompatibleAdapter implements AIProvider {
  readonly id = 'openai-compatible'

  constructor(
    private apiKey: string,
    private baseUrl: string,
    private fetchImpl: typeof fetch = fetch
  ) {}

  async *chat(messages: ChatMessage[], systemPrompt: string, opts: ChatOpts): AsyncIterable<string> {
    const endpoint = `${this.baseUrl.replace(/\/+$/, '')}/chat/completions`
    const res = await this.fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: opts.model,
        stream: true,
        messages: [{ role: 'system', content: systemPrompt }, ...messages.map((m) => ({ role: m.role, content: m.content }))]
      }),
      signal: opts.signal
    })
    if (!res.ok) throw new Error(`OpenAI-compatible API failed: ${res.status} ${res.statusText}`)
    if (!res.body) throw new Error('OpenAI-compatible API returned no stream body')

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split(/\r?\n/)
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          const text = parseOpenAIStreamLine(line)
          if (text) yield text
        }
      }
      const tail = parseOpenAIStreamLine(buffer)
      if (tail) yield tail
    } finally {
      reader.releaseLock()
    }
  }
}

function parseOpenAIStreamLine(line: string): string | null {
  const trimmed = line.trim()
  if (!trimmed.startsWith('data:')) return null
  const data = trimmed.slice(5).trim()
  if (!data || data === '[DONE]') return null
  const chunk = JSON.parse(data) as OpenAIChunk
  return chunk.choices?.[0]?.delta?.content ?? null
}
