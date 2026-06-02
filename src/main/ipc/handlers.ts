import { randomUUID } from 'node:crypto'
import { ipcMain, type BrowserWindow } from 'electron'
import { IPC, type ChatMessage, type PetEvent, type PetState, type PublicSettings } from '../../shared/types'
import { Store } from '../persistence/store'
import { initialState, applyEvent, tick } from '../brain/state-engine'
import { AnthropicAdapter } from '../ai/anthropic-adapter'
import { MockProvider, type AIProvider } from '../ai/provider'
import { buildMessages, buildSystemPrompt } from '../ai/prompt'
import { hasApiKey, loadApiKey, saveApiKey } from '../settings/secrets'

const FALLBACK_LINES = ['（网络好像打了个盹，我先用本地脑子陪你～）', '（连不上大脑 server，但我还在你身边！）']

export interface Wiring {
  store: Store
  getWin: () => BrowserWindow | null
  userDataDir: string
  now: () => number
}

export function registerHandlers(w: Wiring): void {
  const ensureState = (): PetState => w.store.loadState() ?? initialState(w.now())

  ipcMain.handle(IPC.stateGet, () => {
    const s = tick(ensureState(), w.now())
    w.store.saveState(s)
    return s
  })

  ipcMain.handle(IPC.stateEvent, (_e, event: PetEvent) => {
    const s = applyEvent(ensureState(), event, w.now())
    w.store.saveState(s)
    return s
  })

  ipcMain.on(IPC.petHover, (_e, over: boolean) => {
    const win = w.getWin()
    if (!win) return
    if (over) win.setIgnoreMouseEvents(false)
    else win.setIgnoreMouseEvents(true, { forward: true })
  })

  ipcMain.handle(IPC.chatStart, async (_e, userMessages: ChatMessage[]) => {
    const id = randomUUID()
    const send = (channel: string, payload: unknown): void => {
      w.getWin()?.webContents.send(channel, payload)
    }

    const state = tick(ensureState(), w.now())
    const systemPrompt = buildSystemPrompt(state)
    const last = userMessages[userMessages.length - 1]?.content ?? ''
    const messages = buildMessages(userMessages.slice(0, -1), last)

    const key = loadApiKey(w.userDataDir)
    const model = w.store.getSetting('model') ?? 'claude-sonnet-4-6'
    const provider: AIProvider = key
      ? new AnthropicAdapter(key)
      : new MockProvider('（还没配置 API Key 哦，去托盘设置里填一下我就能好好聊天啦～）')

    void (async () => {
      let full = ''
      try {
        for await (const chunk of provider.chat(messages, systemPrompt, { model })) {
          full += chunk
          send(IPC.chatDelta, { id, text: chunk })
        }
        w.store.saveState(applyEvent(ensureState(), { type: 'chat' }, w.now()))
        send(IPC.chatDone, { id, full })
      } catch (err) {
        const line = FALLBACK_LINES[0]
        send(IPC.chatDelta, { id, text: line })
        send(IPC.chatDone, { id, full: line, error: String(err) })
      }
    })()

    return { id }
  })

  ipcMain.handle(IPC.settingsGet, (): PublicSettings => {
    return {
      model: w.store.getSetting('model') ?? 'claude-sonnet-4-6',
      hasKey: hasApiKey(w.userDataDir)
    }
  })

  ipcMain.handle(IPC.settingsSave, (_e, input: { model: string; apiKey?: string }): PublicSettings => {
    w.store.setSetting('model', input.model)
    if (typeof input.apiKey === 'string') saveApiKey(w.userDataDir, input.apiKey)
    return { model: input.model, hasKey: hasApiKey(w.userDataDir) }
  })
}
