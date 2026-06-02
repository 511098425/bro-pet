import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BrowserWindow } from 'electron'
import type { ChatMessage, PetState } from '../src/shared/types'
import type { Store } from '../src/main/persistence/store'

const handlers = new Map<string, (...args: unknown[]) => unknown>()

vi.mock('electron', () => ({
  ipcMain: {
    handle: vi.fn((channel: string, handler: (...args: unknown[]) => unknown) => {
      handlers.set(channel, handler)
    }),
    on: vi.fn()
  }
}))

vi.mock('../src/main/settings/secrets', () => ({
  hasApiKey: vi.fn(() => false),
  loadApiKey: vi.fn(() => null),
  saveApiKey: vi.fn()
}))

describe('registerHandlers chatStart', () => {
  beforeEach(() => {
    handlers.clear()
  })

  it('returns the chat id before streaming deltas to the window', async () => {
    const { IPC } = await import('../src/shared/types')
    const { registerHandlers } = await import('../src/main/ipc/handlers')
    const state: PetState = { mood: 70, energy: 80, satiety: 70, activity: 50, updatedAt: 0 }
    const sent: Array<{ channel: string; payload: unknown }> = []
    const store = {
      loadState: vi.fn(() => state),
      saveState: vi.fn(),
      getSetting: vi.fn(() => null),
      setSetting: vi.fn()
    } as unknown as Store
    const win = {
      webContents: {
        send: (channel: string, payload: unknown) => sent.push({ channel, payload })
      },
      setIgnoreMouseEvents: vi.fn()
    } as unknown as BrowserWindow

    registerHandlers({
      store,
      getWin: () => win,
      userDataDir: '/tmp/bro-pet-test',
      now: () => 0
    })

    const chatStart = handlers.get(IPC.chatStart)
    expect(chatStart).toBeDefined()

    const result = await chatStart?.({}, [{ role: 'user', content: 'hi' } satisfies ChatMessage])

    expect(result).toEqual({ id: expect.any(String) })
    expect(sent).toEqual([])
  })
})
