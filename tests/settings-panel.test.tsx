// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsPanel } from '../src/renderer/settings/SettingsPanel'

beforeEach(() => {
  window.petApi = {
    getState: vi.fn(),
    sendEvent: vi.fn(),
    onState: vi.fn(() => () => {}),
    getSettings: vi.fn().mockResolvedValue({ model: 'claude-test', hasKey: true }),
    saveSettings: vi.fn().mockResolvedValue({ model: 'claude-next', hasKey: true }),
    startChat: vi.fn(),
    onChatDelta: vi.fn(() => () => {}),
    onChatDone: vi.fn(() => () => {}),
    setHover: vi.fn()
  }
})

describe('SettingsPanel', () => {
  it('加载当前模型和 Key 状态，并保存模型与新 Key', async () => {
    const onClose = vi.fn()
    const { container } = render(<SettingsPanel onClose={onClose} />)

    const panel = container.firstElementChild as HTMLElement
    fireEvent.pointerEnter(panel)
    expect(window.petApi.setHover).toHaveBeenCalledWith(true)
    fireEvent.pointerLeave(panel)
    expect(window.petApi.setHover).toHaveBeenCalledWith(false)

    const modelInput = await screen.findByDisplayValue('claude-test')
    expect(screen.getByText('（已配置）')).toBeTruthy()

    fireEvent.change(modelInput, { target: { value: 'claude-next' } })
    fireEvent.change(screen.getByPlaceholderText('留空则不修改'), { target: { value: 'sk-ant-test' } })
    fireEvent.click(screen.getByText('保存'))

    await waitFor(() => {
      expect(window.petApi.saveSettings).toHaveBeenCalledWith({ model: 'claude-next', apiKey: 'sk-ant-test' })
      expect(onClose).toHaveBeenCalled()
    })
  })
})
