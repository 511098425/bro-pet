import type { MemoryFact } from '../../shared/types'

const MAX_MEMORY_CHARS = 160

export function extractMemoryCandidates(text: string, createdAt: number, source = 'chat'): MemoryFact[] {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return []
  const content = source.startsWith('file:')
    ? `文件 ${source.slice('file:'.length)}：${normalized.slice(0, MAX_MEMORY_CHARS)}`
    : `用户说：${normalized.slice(0, MAX_MEMORY_CHARS)}`
  return [{ content, source, createdAt }]
}

export function keywordScore(query: string, content: string): number {
  const tokens = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
  return tokens.reduce((score, token) => score + (content.toLowerCase().includes(token) ? 1 : 0), 0)
}

export function formatMemoryPrompt(memories: Pick<MemoryFact, 'content'>[]): string {
  if (memories.length === 0) return ''
  return `[长期记忆]\n${memories.map((memory) => `- ${memory.content}`).join('\n')}`
}
