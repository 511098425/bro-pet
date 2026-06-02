import { describe, expect, it } from 'vitest'
import { parseFinderIconRows } from '../src/main/file-sensing/fileProbe'

describe('parseFinderIconRows', () => {
  it('parses tab-separated Finder icon rows', () => {
    expect(parseFinderIconRows('notes.md\t/Users/chang/Desktop/notes.md\t420\t260\t64\t64\nphoto.png\t/Users/chang/Desktop/photo.png\t800\t300\t64\t64')).toEqual([
      { name: 'notes.md', path: '/Users/chang/Desktop/notes.md', bounds: { x: 420, y: 260, width: 64, height: 64 } },
      { name: 'photo.png', path: '/Users/chang/Desktop/photo.png', bounds: { x: 800, y: 300, width: 64, height: 64 } }
    ])
  })

  it('ignores malformed rows', () => {
    expect(parseFinderIconRows('bad row\nok.txt\t/Users/chang/Desktop/ok.txt\t10\t20\t64\t64')).toEqual([
      { name: 'ok.txt', path: '/Users/chang/Desktop/ok.txt', bounds: { x: 10, y: 20, width: 64, height: 64 } }
    ])
  })
})
