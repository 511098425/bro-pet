import { describe, expect, it, vi } from 'vitest'
import type { BrowserWindow } from 'electron'

const template: Array<Record<string, unknown>> = []
const showOpenDialog = vi.fn()

vi.mock('electron', () => ({
  Tray: vi.fn(function Tray() {
    return {
      setToolTip: vi.fn(),
      setContextMenu: vi.fn()
    }
  }),
  Menu: {
    buildFromTemplate: vi.fn((items: Array<Record<string, unknown>>) => {
      template.splice(0, template.length, ...items)
      return items
    })
  },
  app: { quit: vi.fn() },
  dialog: { showOpenDialog }
}))

vi.mock('../src/main/shell/trayIcon', () => ({
  trayImage: () => 'icon'
}))

describe('createTray', () => {
  it('opens settings from the tray and disables click-through for input', async () => {
    const { createTray } = await import('../src/main/shell/tray')
    const win = {
      show: vi.fn(),
      focus: vi.fn(),
      isVisible: vi.fn(() => false),
      setAlwaysOnTop: vi.fn(),
      setIgnoreMouseEvents: vi.fn(),
      moveTop: vi.fn(),
      webContents: { send: vi.fn() }
    } as unknown as BrowserWindow

    createTray(() => win)
    const settings = template.find((item) => item.label === '设置')
    expect(settings).toBeDefined()

    ;(settings?.click as () => void)()

    expect(win.show).toHaveBeenCalled()
    expect(win.setAlwaysOnTop).toHaveBeenCalledWith(true, 'screen-saver')
    expect(win.moveTop).toHaveBeenCalled()
    expect(win.setIgnoreMouseEvents).toHaveBeenCalledWith(false)
    expect(win.webContents.send).toHaveBeenCalledWith('settings:open')
  })

  it('opens a file picker from the tray and sends file prompt payloads', async () => {
    const { createTray } = await import('../src/main/shell/tray')
    const win = {
      show: vi.fn(),
      focus: vi.fn(),
      isVisible: vi.fn(() => true),
      setAlwaysOnTop: vi.fn(),
      setIgnoreMouseEvents: vi.fn(),
      moveTop: vi.fn(),
      webContents: { send: vi.fn() }
    } as unknown as BrowserWindow
    showOpenDialog.mockResolvedValue({ canceled: false, filePaths: ['/tmp/notes.md'] })

    createTray(() => win)
    const feedFile = template.find((item) => item.label === '喂文件...')
    expect(feedFile).toBeDefined()

    await (feedFile?.click as () => Promise<void>)()

    expect(showOpenDialog).toHaveBeenCalledWith(win, expect.objectContaining({ properties: ['openFile'] }))
    expect(win.webContents.send).toHaveBeenCalledWith('file:prompt', { path: '/tmp/notes.md' })
  })
})
