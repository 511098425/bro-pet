import { describe, expect, it, vi } from 'vitest'
import type { BrowserWindow } from 'electron'
import { syncMousePassthrough } from '../src/main/shell/mousePassthrough'

describe('syncMousePassthrough', () => {
  it('accepts mouse events over the chat panel so the first input click is not sent to the desktop', () => {
    const win = {
      getBounds: () => ({ x: 0, y: 0, width: 1000, height: 800 }),
      setIgnoreMouseEvents: vi.fn()
    } as unknown as BrowserWindow

    syncMousePassthrough(win, { x: 920, y: 760 }, { settingsOpen: false, petBounds: null })

    expect(win.setIgnoreMouseEvents).toHaveBeenCalledWith(false)
  })

  it('accepts mouse events over the pet so dragging remains possible', () => {
    const win = {
      getBounds: () => ({ x: 0, y: 0, width: 1000, height: 800 }),
      setIgnoreMouseEvents: vi.fn()
    } as unknown as BrowserWindow

    syncMousePassthrough(win, { x: 96, y: 96 }, { settingsOpen: false, petBounds: { x: 0, y: 0, width: 160, height: 160 } })

    expect(win.setIgnoreMouseEvents).toHaveBeenCalledWith(false)
  })

  it('accepts mouse events over moved pet bounds', () => {
    const win = {
      getBounds: () => ({ x: 0, y: 0, width: 1000, height: 800 }),
      setIgnoreMouseEvents: vi.fn()
    } as unknown as BrowserWindow

    syncMousePassthrough(win, { x: 460, y: 330 }, { settingsOpen: false, petBounds: { x: 400, y: 260, width: 160, height: 160 } })

    expect(win.setIgnoreMouseEvents).toHaveBeenCalledWith(false)
  })

  it('keeps blank desktop areas click-through', () => {
    const win = {
      getBounds: () => ({ x: 0, y: 0, width: 1000, height: 800 }),
      setIgnoreMouseEvents: vi.fn()
    } as unknown as BrowserWindow

    syncMousePassthrough(win, { x: 500, y: 300 }, { settingsOpen: false, petBounds: null })

    expect(win.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true })
  })
})
