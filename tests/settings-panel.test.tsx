// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsPanel } from '../src/renderer/settings/SettingsPanel'

beforeEach(() => {
  window.petApi = {
    getState: vi.fn(),
    sendEvent: vi.fn(),
    onState: vi.fn(() => () => {}),
    getSettings: vi.fn().mockResolvedValue({
      provider: 'openai-compatible',
      model: 'claude-test',
      baseUrl: 'https://third-party.example/v1',
      hasKey: true
    }),
    saveSettings: vi.fn().mockResolvedValue({
      provider: 'openai-compatible',
      model: 'claude-next',
      baseUrl: 'https://proxy.example/v1',
      hasKey: true
    }),
    startChat: vi.fn(),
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

describe('SettingsPanel', () => {
  it('加载当前模型和 Key 状态，并保存模型与新 Key', async () => {
    const onClose = vi.fn()
    const { container } = render(<SettingsPanel onClose={onClose} />)

    const panel = container.firstElementChild as HTMLElement
    fireEvent.pointerEnter(panel)
    expect(window.petApi.setSettingsActive).toHaveBeenCalledWith(true)
    expect(window.petApi.setHover).toHaveBeenCalledWith(true)
    fireEvent.pointerLeave(panel)
    expect(window.petApi.setHover).toHaveBeenCalledWith(false)

    const modelInput = await screen.findByDisplayValue('claude-test')
    expect(screen.getByText('（已配置）')).toBeTruthy()
    expect((await screen.findByLabelText('API 协议') as HTMLSelectElement).value).toBe('openai-compatible')
    const baseUrlInput = await screen.findByDisplayValue('https://third-party.example/v1')

    fireEvent.change(modelInput, { target: { value: 'claude-next' } })
    fireEvent.change(baseUrlInput, { target: { value: 'https://proxy.example/v1' } })
    fireEvent.change(screen.getByPlaceholderText('留空则不修改'), { target: { value: 'sk-ant-test' } })
    fireEvent.click(screen.getByText('保存'))

    await waitFor(() => {
      expect(window.petApi.saveSettings).toHaveBeenCalledWith({
        provider: 'openai-compatible',
        model: 'claude-next',
        baseUrl: 'https://proxy.example/v1',
        apiKey: 'sk-ant-test'
      })
      expect(onClose).toHaveBeenCalled()
    })
  })
})
