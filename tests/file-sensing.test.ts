import { describe, expect, it } from 'vitest'
import { nearestSensedFile, shouldEmitSensedFile } from '../src/main/file-sensing/fileSensing'

const pet = { x: 400, y: 250, width: 160, height: 160 }

describe('nearestSensedFile', () => {
  it('selects nearest file within sensing radius', () => {
    const file = nearestSensedFile(pet, [
      { name: 'far.md', path: '/tmp/far.md', bounds: { x: 900, y: 700, width: 64, height: 64 } },
      { name: 'notes.md', path: '/tmp/notes.md', bounds: { x: 520, y: 300, width: 64, height: 64 } }
    ])

    expect(file?.name).toBe('notes.md')
  })

  it('returns null when no file is close enough', () => {
    expect(nearestSensedFile(pet, [{ name: 'far.md', path: '/tmp/far.md', bounds: { x: 900, y: 700, width: 64, height: 64 } }])).toBeNull()
  })
})

describe('shouldEmitSensedFile', () => {
  it('emits only when file identity changes', () => {
    expect(shouldEmitSensedFile(null, { path: '/tmp/a.md' })).toBe(true)
    expect(shouldEmitSensedFile('/tmp/a.md', { path: '/tmp/a.md' })).toBe(false)
    expect(shouldEmitSensedFile('/tmp/a.md', { path: '/tmp/b.md' })).toBe(true)
  })
})
