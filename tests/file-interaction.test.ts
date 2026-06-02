import { describe, expect, it } from 'vitest'
import { fileDragTarget, fileDropMessage, isReadableTextFile, shouldTeaseFile } from '../src/renderer/pet/fileInteraction'
import { PET_SIZE, type Bounds } from '../src/renderer/pet/locomotion'

const bounds: Bounds = { width: 1000, height: 800 }

describe('fileInteraction', () => {
  it('places the pet beside a dragged file while staying in bounds', () => {
    expect(fileDragTarget({ x: 500, y: 300 }, bounds)).toEqual({ x: 360, y: 220 })
    expect(fileDragTarget({ x: 20, y: 20 }, bounds)).toEqual({ x: 0, y: 0 })
    expect(fileDragTarget({ x: 990, y: 790 }, bounds)).toEqual({
      x: bounds.width - PET_SIZE,
      y: bounds.height - PET_SIZE
    })
  })

  it('teases only after the pet gets close to the dragged file', () => {
    expect(shouldTeaseFile({ x: 360, y: 220 }, { x: 500, y: 300 })).toBe(true)
    expect(shouldTeaseFile({ x: 0, y: 0 }, { x: 500, y: 300 })).toBe(false)
  })

  it('allows common text files under 10MB only', () => {
    expect(isReadableTextFile({ name: 'notes.md', type: '', size: 1000 })).toBe(true)
    expect(isReadableTextFile({ name: 'main.ts', type: '', size: 1000 })).toBe(true)
    expect(isReadableTextFile({ name: 'plain.txt', type: 'text/plain', size: 1000 })).toBe(true)
    expect(isReadableTextFile({ name: 'photo.png', type: 'image/png', size: 1000 })).toBe(false)
    expect(isReadableTextFile({ name: 'large.md', type: '', size: 10 * 1024 * 1024 })).toBe(false)
  })

  it('returns a friendly drop response for accepted, oversized, and unsupported files', () => {
    expect(fileDropMessage({ name: 'notes.md', type: '', size: 200 }, '今天要开会\n记得准备材料')).toBe(
      '我只读尝了一口 notes.md：今天要开会 记得准备材料'
    )
    expect(fileDropMessage({ name: 'large.md', type: '', size: 10 * 1024 * 1024 }, '')).toContain('太大了')
    expect(fileDropMessage({ name: 'photo.png', type: 'image/png', size: 200 }, '')).toContain('现在只能尝文本文件')
  })
})
