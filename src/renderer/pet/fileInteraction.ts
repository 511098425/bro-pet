import { PET_SIZE, type Bounds } from './locomotion'

const FILE_APPROACH_OFFSET_X = 140
const FILE_APPROACH_OFFSET_Y = 80
const FILE_TEASE_DISTANCE = 190
const MAX_FILE_BYTES = 10 * 1024 * 1024
const PREVIEW_MAX_CHARS = 80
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

const clamp = (v: number, max: number): number => Math.max(0, Math.min(max, v))

export function fileDragTarget(pointer: { x: number; y: number }, bounds: Bounds): { x: number; y: number } {
  return {
    x: clamp(pointer.x - FILE_APPROACH_OFFSET_X, bounds.width - PET_SIZE),
    y: clamp(pointer.y - FILE_APPROACH_OFFSET_Y, bounds.height - PET_SIZE)
  }
}

export function shouldTeaseFile(pet: { x: number; y: number }, pointer: { x: number; y: number }): boolean {
  const centerX = pet.x + PET_SIZE / 2
  const centerY = pet.y + PET_SIZE / 2
  return Math.hypot(centerX - pointer.x, centerY - pointer.y) <= FILE_TEASE_DISTANCE
}

export function isReadableTextFile(file: { name: string; type: string; size: number }): boolean {
  if (file.size >= MAX_FILE_BYTES) return false
  if (file.type.startsWith('text/')) return true
  const dot = file.name.lastIndexOf('.')
  if (dot < 0) return false
  return TEXT_EXTENSIONS.has(file.name.slice(dot).toLowerCase())
}

export function fileDropMessage(file: { name: string; type: string; size: number }, text: string): string {
  if (file.size >= MAX_FILE_BYTES) return `${file.name} 太大了，我现在只能尝 10MB 以内的文件。`
  if (!isReadableTextFile(file)) return `${file.name} 我现在只能尝文本文件，先不碰这个类型。`

  const preview = text.replace(/\s+/g, ' ').trim().slice(0, PREVIEW_MAX_CHARS)
  if (!preview) return `我只读看了 ${file.name}，里面好像是空的。`
  return `我只读尝了一口 ${file.name}：${preview}`
}
