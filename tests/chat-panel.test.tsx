// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ChatPanel } from '../src/renderer/chat/ChatPanel'

beforeEach(() => {
  window.petApi = {
    getState: vi.fn(),
    sendEvent: vi.fn(),
    onState: vi.fn(() => () => {}),
    getSettings: vi.fn(),
    saveSettings: vi.fn(),
    startChat: vi.fn().mockResolvedValue({ id: 'x' }),
    onChatDelta: vi.fn(() => () => {}),
    onChatDone: vi.fn(() => () => {}),
    onSettingsOpen: vi.fn(() => () => {}),
    onFilePrompt: vi.fn(() => () => {}),
    onFileSensed: vi.fn(() => () => {}),
    consumeFile: vi.fn(),
    setSettingsActive: vi.fn(),
    setPetBounds: vi.fn(),
    setHover: vi.fn()
  }
})

describe('ChatPanel', () => {
  it('渲染输入框与发送按钮', () => {
    const { container } = render(<ChatPanel onTalking={() => {}} />)
    expect(screen.getByPlaceholderText('和 Bro 说点什么…')).toBeTruthy()
    expect(screen.getByText('发送')).toBeTruthy()

    const panel = container.firstElementChild as HTMLElement
    fireEvent.pointerEnter(panel)
    expect(window.petApi.setHover).toHaveBeenCalledWith(true)
    fireEvent.pointerLeave(panel)
    expect(window.petApi.setHover).toHaveBeenCalledWith(false)
  })
})
