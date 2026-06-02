import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { consumeFile } from '../src/main/file-sensing/fileConsume'

describe('consumeFile', () => {
  it('returns preview for readable text files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bro-pet-'))
    const path = join(dir, 'notes.md')
    writeFileSync(path, '今天要开会\n记得准备材料')

    expect(consumeFile(path)).toEqual({
      ok: true,
      name: 'notes.md',
      preview: '今天要开会 记得准备材料'
    })
  })

  it('rejects unsupported file types', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bro-pet-'))
    const path = join(dir, 'photo.png')
    writeFileSync(path, 'png')

    expect(consumeFile(path)).toEqual({
      ok: false,
      name: 'photo.png',
      reason: 'unsupported'
    })
  })
})
