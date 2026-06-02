import { describe, expect, it } from 'vitest'
import { FILE_TEASE_LINES, PET_DRAG_FILE_TEASE_LINE, pickFileTeaseLine, shouldPromptWhileDraggingPet } from '../src/renderer/pet/filePrompt'

describe('filePrompt', () => {
  it('提供文件靠近宠物时的自然提示话术', () => {
    expect(FILE_TEASE_LINES).toContain('这个看起来很香，我可以吃吗？')
    expect(pickFileTeaseLine(() => 0)).toBe(FILE_TEASE_LINES[0])
  })

  it('拖动宠物一段距离后提示可以看文件', () => {
    expect(PET_DRAG_FILE_TEASE_LINE).toContain('文件')
    expect(shouldPromptWhileDraggingPet(20, false)).toBe(false)
    expect(shouldPromptWhileDraggingPet(80, false)).toBe(true)
    expect(shouldPromptWhileDraggingPet(80, true)).toBe(false)
  })
})
