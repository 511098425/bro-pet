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
    on: vi.fn((channel: string, handler: (...args: unknown[]) => unknown) => {
      handlers.set(channel, handler)
    })
  }
}))

vi.mock('../src/main/settings/secrets', () => ({
  hasApiKey: vi.fn(() => false),
  loadApiKey: vi.fn(() => null),
  saveApiKey: vi.fn()
}))

vi.mock('../src/main/ai/prompt', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/main/ai/prompt')>()
  return {
    ...actual,
    buildMessages: vi.fn(actual.buildMessages),
    buildSystemPrompt: vi.fn(actual.buildSystemPrompt)
  }
})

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
      setSetting: vi.fn(),
      loadRelationship: vi.fn(() => null),
      saveRelationship: vi.fn(),
      loadPersonality: vi.fn(() => null),
      savePersonality: vi.fn(),
      listRecentIngestedFiles: vi.fn(() => []),
      listRecentConversationMessages: vi.fn(() => []),
      appendConversationMessage: vi.fn(),
      searchMemories: vi.fn(() => []),
      saveMemory: vi.fn()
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

  it('saves and returns model plus third-party API base URL', async () => {
    const { IPC } = await import('../src/shared/types')
    const { registerHandlers } = await import('../src/main/ipc/handlers')
    const settings = new Map<string, string>()
    const store = {
      loadState: vi.fn(() => null),
      saveState: vi.fn(),
      getSetting: vi.fn((key: string) => settings.get(key) ?? null),
      setSetting: vi.fn((key: string, value: string) => settings.set(key, value)),
      loadRelationship: vi.fn(() => null),
      loadPersonality: vi.fn(() => null),
      listRecentIngestedFiles: vi.fn(() => []),
      listRecentConversationMessages: vi.fn(() => []),
      searchMemories: vi.fn(() => [])
    } as unknown as Store

    registerHandlers({
      store,
      getWin: () => null,
      userDataDir: '/tmp/bro-pet-test',
      now: () => 0
    })

    const settingsSave = handlers.get(IPC.settingsSave)
    const settingsGet = handlers.get(IPC.settingsGet)
    expect(settingsSave).toBeDefined()
    expect(settingsGet).toBeDefined()

    const saved = await settingsSave?.(
      {},
      { provider: 'openai-compatible', model: 'claude-test', baseUrl: ' https://proxy.example/v1 ', apiKey: '' }
    )
    const loaded = await settingsGet?.({})

    expect(store.setSetting).toHaveBeenCalledWith('provider', 'openai-compatible')
    expect(store.setSetting).toHaveBeenCalledWith('model', 'claude-test')
    expect(store.setSetting).toHaveBeenCalledWith('baseUrl', 'https://proxy.example/v1')
    expect(saved).toEqual({
      provider: 'openai-compatible',
      model: 'claude-test',
      baseUrl: 'https://proxy.example/v1',
      hasKey: false
    })
    expect(loaded).toEqual({
      provider: 'openai-compatible',
      model: 'claude-test',
      baseUrl: 'https://proxy.example/v1',
      hasKey: false
    })
  })

  it('does not let hover leave re-enable click-through while settings is open', async () => {
    const { IPC } = await import('../src/shared/types')
    const { registerHandlers } = await import('../src/main/ipc/handlers')
    const win = { setIgnoreMouseEvents: vi.fn() } as unknown as BrowserWindow
    const store = {
      loadState: vi.fn(() => null),
      saveState: vi.fn(),
      getSetting: vi.fn(() => null),
      setSetting: vi.fn(),
      loadRelationship: vi.fn(() => null),
      loadPersonality: vi.fn(() => null),
      listRecentIngestedFiles: vi.fn(() => []),
      listRecentConversationMessages: vi.fn(() => []),
      searchMemories: vi.fn(() => [])
    } as unknown as Store

    registerHandlers({
      store,
      getWin: () => win,
      userDataDir: '/tmp/bro-pet-test',
      now: () => 0
    })

    handlers.get(IPC.settingsActive)?.({}, true)
    handlers.get(IPC.petHover)?.({}, false)

    expect(win.setIgnoreMouseEvents).not.toHaveBeenCalledWith(true, { forward: true })
  })

  it('consumes a sensed text file through IPC', async () => {
    const { mkdtempSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const { IPC } = await import('../src/shared/types')
    const { registerHandlers } = await import('../src/main/ipc/handlers')
    const dir = mkdtempSync(join(tmpdir(), 'bro-pet-'))
    const path = join(dir, 'nearby.md')
    writeFileSync(path, '靠近文件后的内容')
    const store = {
      loadState: vi.fn(() => null),
      saveState: vi.fn(),
      getSetting: vi.fn(() => null),
      setSetting: vi.fn(),
      loadRelationship: vi.fn(() => null),
      saveRelationship: vi.fn(),
      loadPersonality: vi.fn(() => null),
      savePersonality: vi.fn(),
      saveIngestedFile: vi.fn(),
      listRecentIngestedFiles: vi.fn(() => []),
      listRecentConversationMessages: vi.fn(() => []),
      searchMemories: vi.fn(() => []),
      saveMemory: vi.fn()
    } as unknown as Store

    registerHandlers({
      store,
      getWin: () => null,
      userDataDir: '/tmp/bro-pet-test',
      now: () => 0
    })

    const result = await handlers.get(IPC.fileConsume)?.({}, { path })

    expect(result).toEqual({ ok: true, name: 'nearby.md', preview: '靠近文件后的内容' })
  })

  it('records successfully consumed files for later chat context', async () => {
    const { mkdtempSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const { IPC } = await import('../src/shared/types')
    const { registerHandlers } = await import('../src/main/ipc/handlers')
    const dir = mkdtempSync(join(tmpdir(), 'bro-pet-'))
    const path = join(dir, 'memory.md')
    writeFileSync(path, '这份文件会进入聊天上下文')
    const store = {
      loadState: vi.fn(() => null),
      saveState: vi.fn(),
      getSetting: vi.fn(() => null),
      setSetting: vi.fn(),
      loadRelationship: vi.fn(() => null),
      saveRelationship: vi.fn(),
      loadPersonality: vi.fn(() => null),
      savePersonality: vi.fn(),
      saveIngestedFile: vi.fn(),
      listRecentIngestedFiles: vi.fn(() => []),
      listRecentConversationMessages: vi.fn(() => []),
      searchMemories: vi.fn(() => []),
      saveMemory: vi.fn()
    } as unknown as Store

    registerHandlers({
      store,
      getWin: () => null,
      userDataDir: '/tmp/bro-pet-test',
      now: () => 1234
    })

    await handlers.get(IPC.fileConsume)?.({}, { path })

    expect(store.saveIngestedFile).toHaveBeenCalledWith({
      name: 'memory.md',
      path,
      preview: '这份文件会进入聊天上下文',
      ingestedAt: 1234
    })
  })

  it('passes recently ingested files into the chat system prompt', async () => {
    const { IPC } = await import('../src/shared/types')
    const { buildSystemPrompt } = await import('../src/main/ai/prompt')
    const { registerHandlers } = await import('../src/main/ipc/handlers')
    const state: PetState = { mood: 70, energy: 80, satiety: 70, activity: 50, updatedAt: 0 }
    const recentFiles = [{ name: 'context.md', path: '/tmp/context.md', preview: '聊天应该知道这个内容', ingestedAt: 10 }]
    const store = {
      loadState: vi.fn(() => state),
      saveState: vi.fn(),
      getSetting: vi.fn(() => null),
      setSetting: vi.fn(),
      loadRelationship: vi.fn(() => ({ intimacy: 20, xp: 30, level: 1, updatedAt: 0 })),
      saveRelationship: vi.fn(),
      loadPersonality: vi.fn(() => ({ playful: 80, clingy: 30, curious: 75, updatedAt: 0 })),
      savePersonality: vi.fn(),
      listRecentIngestedFiles: vi.fn(() => recentFiles),
      listRecentConversationMessages: vi.fn(() => []),
      appendConversationMessage: vi.fn(),
      searchMemories: vi.fn(() => [{ content: '用户问过文件上下文', source: 'chat', createdAt: 1 }]),
      saveMemory: vi.fn()
    } as unknown as Store

    registerHandlers({
      store,
      getWin: () => null,
      userDataDir: '/tmp/bro-pet-test',
      now: () => 0
    })

    await handlers.get(IPC.chatStart)?.({}, [{ role: 'user', content: '刚才文件里说了什么？' } satisfies ChatMessage])

    expect(store.listRecentIngestedFiles).toHaveBeenCalledWith(5)
    expect(buildSystemPrompt).toHaveBeenLastCalledWith(
      state,
      recentFiles,
      { intimacy: 20, xp: 30, level: 1, updatedAt: 0 },
      { playful: 80, clingy: 30, curious: 75, updatedAt: 0 },
      [{ content: '用户问过文件上下文', source: 'chat', createdAt: 1 }]
    )
    expect(store.searchMemories).toHaveBeenCalledWith('刚才文件里说了什么？', 5)
  })

  it('builds chat context from persisted conversation history', async () => {
    const { IPC } = await import('../src/shared/types')
    const { buildMessages } = await import('../src/main/ai/prompt')
    const { registerHandlers } = await import('../src/main/ipc/handlers')
    const history = [
      { role: 'user' as const, content: '之前的问题', createdAt: 100 },
      { role: 'assistant' as const, content: '之前的回答', createdAt: 101 }
    ]
    const store = {
      loadState: vi.fn(() => ({ mood: 70, energy: 80, satiety: 70, activity: 50, updatedAt: 0 })),
      saveState: vi.fn(),
      getSetting: vi.fn(() => null),
      setSetting: vi.fn(),
      loadRelationship: vi.fn(() => null),
      saveRelationship: vi.fn(),
      loadPersonality: vi.fn(() => null),
      savePersonality: vi.fn(),
      listRecentIngestedFiles: vi.fn(() => []),
      listRecentConversationMessages: vi.fn(() => history),
      appendConversationMessage: vi.fn(),
      searchMemories: vi.fn(() => []),
      saveMemory: vi.fn()
    } as unknown as Store

    registerHandlers({
      store,
      getWin: () => null,
      userDataDir: '/tmp/bro-pet-test',
      now: () => 0
    })

    await handlers.get(IPC.chatStart)?.({}, [{ role: 'user', content: '继续说' } satisfies ChatMessage])

    expect(store.listRecentConversationMessages).toHaveBeenCalledWith(20)
    expect(buildMessages).toHaveBeenCalledWith(
      [
        { role: 'user', content: '之前的问题' },
        { role: 'assistant', content: '之前的回答' }
      ],
      '继续说'
    )
  })

  it('persists user and assistant messages when streaming finishes', async () => {
    const { IPC } = await import('../src/shared/types')
    const { registerHandlers } = await import('../src/main/ipc/handlers')
    const sent: Array<{ channel: string; payload: unknown }> = []
    const store = {
      loadState: vi.fn(() => ({ mood: 70, energy: 80, satiety: 70, activity: 50, updatedAt: 0 })),
      saveState: vi.fn(),
      getSetting: vi.fn(() => null),
      setSetting: vi.fn(),
      loadRelationship: vi.fn(() => null),
      saveRelationship: vi.fn(),
      loadPersonality: vi.fn(() => null),
      savePersonality: vi.fn(),
      listRecentIngestedFiles: vi.fn(() => []),
      listRecentConversationMessages: vi.fn(() => []),
      appendConversationMessage: vi.fn(),
      searchMemories: vi.fn(() => []),
      saveMemory: vi.fn()
    } as unknown as Store
    const win = {
      webContents: {
        send: (channel: string, payload: unknown) => sent.push({ channel, payload })
      }
    } as unknown as BrowserWindow

    registerHandlers({
      store,
      getWin: () => win,
      userDataDir: '/tmp/bro-pet-test',
      now: () => 500
    })

    await handlers.get(IPC.chatStart)?.({}, [{ role: 'user', content: 'hi' } satisfies ChatMessage])
    await vi.waitFor(() => {
      expect(sent.some((item) => item.channel === IPC.chatDone)).toBe(true)
    })

    expect(store.appendConversationMessage).toHaveBeenCalledWith({ role: 'user', content: 'hi', createdAt: 500 })
    expect(store.appendConversationMessage).toHaveBeenCalledWith({
      role: 'assistant',
      content: '（还没配置 API Key 哦，去托盘设置里填一下我就能好好聊天啦～）',
      createdAt: 500
    })
    expect(store.saveMemory).toHaveBeenCalledWith({ content: '用户说：hi', source: 'chat', createdAt: 500 })
  })

  it('grows relationship on direct pet events', async () => {
    const { IPC } = await import('../src/shared/types')
    const { registerHandlers } = await import('../src/main/ipc/handlers')
    const store = {
      loadState: vi.fn(() => ({ mood: 70, energy: 80, satiety: 70, activity: 50, updatedAt: 0 })),
      saveState: vi.fn(),
      getSetting: vi.fn(() => null),
      setSetting: vi.fn(),
      loadRelationship: vi.fn(() => null),
      saveRelationship: vi.fn(),
      loadPersonality: vi.fn(() => null),
      savePersonality: vi.fn(),
      listRecentIngestedFiles: vi.fn(() => []),
      listRecentConversationMessages: vi.fn(() => []),
      searchMemories: vi.fn(() => [])
    } as unknown as Store

    registerHandlers({
      store,
      getWin: () => null,
      userDataDir: '/tmp/bro-pet-test',
      now: () => 100
    })

    await handlers.get(IPC.stateEvent)?.({}, { type: 'pet' })

    expect(store.saveRelationship).toHaveBeenCalledWith({ intimacy: 4, xp: 4, level: 1, updatedAt: 100 })
    expect(store.savePersonality).toHaveBeenCalledWith({ playful: 51, clingy: 51, curious: 50, updatedAt: 100 })
  })

  it('grows relationship when a file is consumed successfully', async () => {
    const { mkdtempSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const { IPC } = await import('../src/shared/types')
    const { registerHandlers } = await import('../src/main/ipc/handlers')
    const dir = mkdtempSync(join(tmpdir(), 'bro-pet-'))
    const path = join(dir, 'snack.md')
    writeFileSync(path, '文件投喂也会增加关系')
    const store = {
      loadState: vi.fn(() => null),
      saveState: vi.fn(),
      getSetting: vi.fn(() => null),
      setSetting: vi.fn(),
      loadRelationship: vi.fn(() => null),
      saveRelationship: vi.fn(),
      loadPersonality: vi.fn(() => null),
      savePersonality: vi.fn(),
      saveIngestedFile: vi.fn(),
      listRecentIngestedFiles: vi.fn(() => []),
      listRecentConversationMessages: vi.fn(() => []),
      searchMemories: vi.fn(() => []),
      saveMemory: vi.fn()
    } as unknown as Store

    registerHandlers({
      store,
      getWin: () => null,
      userDataDir: '/tmp/bro-pet-test',
      now: () => 200
    })

    await handlers.get(IPC.fileConsume)?.({}, { path })

    expect(store.saveRelationship).toHaveBeenCalledWith({ intimacy: 8, xp: 10, level: 1, updatedAt: 200 })
    expect(store.savePersonality).toHaveBeenCalledWith({ playful: 50, clingy: 50, curious: 53, updatedAt: 200 })
    expect(store.saveMemory).toHaveBeenCalledWith({
      content: '文件 snack.md：文件投喂也会增加关系',
      source: 'file:snack.md',
      createdAt: 200
    })
  })
})
