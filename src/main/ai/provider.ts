import type { ChatMessage } from '../../shared/types'

export interface ChatOpts {
  model: string
  signal?: AbortSignal
}

export interface AIProvider {
  readonly id: string
  chat(messages: ChatMessage[], systemPrompt: string, opts: ChatOpts): AsyncIterable<string>
}

export class MockProvider implements AIProvider {
  readonly id = 'mock'

  constructor(private reply = '这是一条本地占位回复。') {}

  async *chat(_messages: ChatMessage[], _systemPrompt: string, _opts: ChatOpts): AsyncIterable<string> {
    for (const ch of [...this.reply]) {
      yield ch
    }
  }
}

export function extractTextDelta(event: unknown): string | null {
  const e = event as { type?: string; delta?: { type?: string; text?: string } } | null
  if (e?.type === 'content_block_delta' && e.delta?.type === 'text_delta') {
    return e.delta.text ?? null
  }
  return null
}
