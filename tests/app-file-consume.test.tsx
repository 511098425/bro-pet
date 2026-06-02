// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FileSensedPayload } from '../src/shared/types'
import { App } from '../src/renderer/App'

vi.mock('../src/renderer/pet/PetCanvas', () => ({
  PetCanvas: ({
    filePrompt,
    onConsumeSensedFile
  }: {
    filePrompt: { id: number; text: string } | null
    onConsumeSensedFile: () => Promise<void>
  }) => (
    <button type="button" onClick={() => void onConsumeSensedFile()}>
      {filePrompt?.text ?? 'pet'}
    </button>
  )
}))

vi.mock('../src/renderer/chat/ChatPanel', () => ({
  ChatPanel: () => null
}))

vi.mock('../src/renderer/settings/SettingsPanel', () => ({
  SettingsPanel: () => null
}))

let fileSensedCallback: ((p: FileSensedPayload) => void) | null = null

beforeEach(() => {
  fileSensedCallback = null
  window.petApi = {
    getState: vi.fn().mockResolvedValue({ mood: 50, energy: 50, satiety: 50, activity: 50, updatedAt: 0 }),
    sendEvent: vi.fn().mockResolvedValue({ mood: 50, energy: 50, satiety: 60, activity: 50, updatedAt: 1 }),
    onState: vi.fn(() => () => {}),
    getSettings: vi.fn(),
    saveSettings: vi.fn(),
    startChat: vi.fn(),
    onChatDelta: vi.fn(() => () => {}),
    onChatDone: vi.fn(() => () => {}),
    onSettingsOpen: vi.fn(() => () => {}),
    onFilePrompt: vi.fn(() => () => {}),
    onFileSensed: vi.fn((cb) => {
      fileSensedCallback = cb
      return () => {}
    }),
    consumeFile: vi.fn().mockResolvedValue({ ok: true, name: 'nearby.md', preview: '靠近文件后的内容' }),
    setSettingsActive: vi.fn(),
    setPetBounds: vi.fn(),
    setHover: vi.fn()
  }
})

describe('App file consume flow', () => {
  it('asks for consent before consuming the currently sensed file', async () => {
    render(<App />)

    fileSensedCallback?.({ name: 'nearby.md', path: '/tmp/nearby.md', distance: 40 })
    fireEvent.click(await screen.findByText('nearby.md 看起来很香，我可以吃吗？'))

    expect(window.petApi.consumeFile).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: '文件读取确认' })).toBeTruthy()
    fireEvent.click(screen.getByText('同意读取'))

    await waitFor(() => {
      expect(window.petApi.consumeFile).toHaveBeenCalledWith('/tmp/nearby.md')
      expect(screen.getByText('我尝了一口 nearby.md：靠近文件后的内容')).toBeTruthy()
      expect(window.petApi.sendEvent).toHaveBeenCalledWith({ type: 'feed' })
    })
  })

  it('cancels file consent without reading', async () => {
    render(<App />)

    fileSensedCallback?.({ name: 'nearby.md', path: '/tmp/nearby.md', distance: 40 })
    fireEvent.click(await screen.findByText('nearby.md 看起来很香，我可以吃吗？'))
    fireEvent.click(screen.getByText('取消'))

    expect(window.petApi.consumeFile).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog', { name: '文件读取确认' })).toBeNull()
  })
})
