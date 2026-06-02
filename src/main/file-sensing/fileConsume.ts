import { readFileSync, statSync } from 'node:fs'
import { basename, extname } from 'node:path'

const MAX_FILE_BYTES = 10 * 1024 * 1024
const PREVIEW_MAX_CHARS = 120
const TEXT_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.markdown',
  '.json',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.css',
  '.html',
  '.xml',
  '.yaml',
  '.yml',
  '.csv',
  '.log'
])

export type ConsumeFileResult =
  | { ok: true; name: string; preview: string }
  | { ok: false; name: string; reason: 'too-large' | 'unsupported' | 'unreadable' }

export function consumeFile(path: string): ConsumeFileResult {
  const name = basename(path)
  try {
    const stat = statSync(path)
    if (stat.size >= MAX_FILE_BYTES) return { ok: false, name, reason: 'too-large' }
    if (!TEXT_EXTENSIONS.has(extname(path).toLowerCase())) return { ok: false, name, reason: 'unsupported' }
    const text = readFileSync(path, 'utf8')
    const preview = text.replace(/\s+/g, ' ').trim().slice(0, PREVIEW_MAX_CHARS)
    return { ok: true, name, preview }
  } catch {
    return { ok: false, name, reason: 'unreadable' }
  }
}
