import { describe, expect, it } from 'vitest'
import { FILE_TEASE_LINES, pickFileTeaseLine } from '../src/renderer/pet/filePrompt'

describe('filePrompt', () => {
  it('提供文件靠近宠物时的自然提示话术', () => {
    expect(FILE_TEASE_LINES).toContain('这个看起来很香，我可以吃吗？')
    expect(pickFileTeaseLine(() => 0)).toBe(FILE_TEASE_LINES[0])
  })
})
