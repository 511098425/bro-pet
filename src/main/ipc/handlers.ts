import { randomUUID } from 'node:crypto'
import { ipcMain, type BrowserWindow } from 'electron'
import { IPC, type BoundsRect, type ChatMessage, type PetEvent, type PetState, type PublicSettings } from '../../shared/types'
import { Store } from '../persistence/store'
import { initialState, applyEvent, tick } from '../brain/state-engine'
import { applyRelationshipEvent, initialRelationship } from '../brain/relationship'
import { applyPersonalityEvent, initialPersonality } from '../brain/personality'
import { AnthropicAdapter } from '../ai/anthropic-adapter'
import { OpenAICompatibleAdapter } from '../ai/openai-compatible-adapter'
import { MockProvider, type AIProvider } from '../ai/provider'
import { buildMessages, buildSystemPrompt } from '../ai/prompt'
import { consumeFile } from '../file-sensing/fileConsume'
import { extractMemoryCandidates } from '../memory/memory'
import { hasApiKey, loadApiKey, saveApiKey } from '../settings/secrets'

const FALLBACK_LINES = ['（网络好像打了个盹，我先用本地脑子陪你～）', '（连不上大脑 server，但我还在你身边！）']

export interface Wiring {
  store: Store
  getWin: () => BrowserWindow | null
  userDataDir: string
  now: () => number
  onSettingsOpenChange?: (open: boolean) => void
  onPetBoundsChange?: (bounds: BoundsRect) => void
}

export function registerHandlers(w: Wiring): void {
  const ensureState = (): PetState => w.store.loadState() ?? initialState(w.now())
  const applyRelationship = (event: PetEvent): void => {
    const now = w.now()
    const relationship = applyRelationshipEvent(w.store.loadRelationship() ?? initialRelationship(now), event, now)
    w.store.saveRelationship(relationship)
    const personality = applyPersonalityEvent(w.store.loadPersonality() ?? initialPersonality(now), event, now)
    w.store.savePersonality(personality)
  }
  let settingsActive = false

  ipcMain.handle(IPC.stateGet, () => {
    const s = tick(ensureState(), w.now())
    w.store.saveState(s)
    return s
  })

  ipcMain.handle(IPC.stateEvent, (_e, event: PetEvent) => {
    const s = applyEvent(ensureState(), event, w.now())
    w.store.saveState(s)
    applyRelationship(event)
    return s
  })

  ipcMain.handle(IPC.fileConsume, (_e, input: { path: string }) => {
    const result = consumeFile(input.path)
    if (result.ok) {
      const now = w.now()
      w.store.saveIngestedFile({ name: result.name, path: input.path, preview: result.preview, ingestedAt: now })
      for (const memory of extractMemoryCandidates(result.preview, now, `file:${result.name}`)) w.store.saveMemory(memory)
      applyRelationship({ type: 'feed' })
    }
    return result
  })

  ipcMain.on(IPC.petHover, (_e, over: boolean) => {
    const win = w.getWin()
    if (!win) return
    if (!over && settingsActive) return
    if (over) win.setIgnoreMouseEvents(false)
    else win.setIgnoreMouseEvents(true, { forward: true })
  })

  ipcMain.on(IPC.settingsActive, (_e, open: boolean) => {
    settingsActive = open
    w.onSettingsOpenChange?.(open)
  })

  ipcMain.on(IPC.petBoundsUpdate, (_e, bounds: BoundsRect) => {
    w.onPetBoundsChange?.(bounds)
  })

  ipcMain.handle(IPC.chatStart, async (_e, userMessages: ChatMessage[]) => {
    const id = randomUUID()
    const send = (channel: string, payload: unknown): void => {
      w.getWin()?.webContents.send(channel, payload)
    }

    const state = tick(ensureState(), w.now())
    const last = userMessages[userMessages.length - 1]?.content ?? ''
    const retrievedMemories = w.store.searchMemories(last, 5)
    const systemPrompt = buildSystemPrompt(
      state,
      w.store.listRecentIngestedFiles(5),
      w.store.loadRelationship(),
      w.store.loadPersonality(),
      retrievedMemories
    )
    const history = w.store.listRecentConversationMessages(20).map(({ role, content }) => ({ role, content }))
    const messages = buildMessages(history, last)

    const key = loadApiKey(w.userDataDir)
    const providerId = w.store.getSetting('provider') ?? 'anthropic'
    const model = w.store.getSetting('model') ?? 'claude-sonnet-4-6'
    const baseURL = w.store.getSetting('baseUrl') ?? ''
    const provider: AIProvider = key
      ? providerId === 'openai-compatible'
        ? new OpenAICompatibleAdapter(key, baseURL)
        : new AnthropicAdapter(key, { baseURL: baseURL || undefined })
      : new MockProvider('（还没配置 API Key 哦，去托盘设置里填一下我就能好好聊天啦～）')

    void (async () => {
      let full = ''
      try {
        for await (const chunk of provider.chat(messages, systemPrompt, { model })) {
          full += chunk
          send(IPC.chatDelta, { id, text: chunk })
        }
        w.store.saveState(applyEvent(ensureState(), { type: 'chat' }, w.now()))
        applyRelationship({ type: 'chat' })
        const createdAt = w.now()
        if (last) w.store.appendConversationMessage({ role: 'user', content: last, createdAt })
        for (const memory of extractMemoryCandidates(last, createdAt)) w.store.saveMemory(memory)
        w.store.appendConversationMessage({ role: 'assistant', content: full, createdAt })
        send(IPC.chatDone, { id, full })
      } catch (err) {
        const line = FALLBACK_LINES[0]
        applyRelationship({ type: 'chat' })
        const createdAt = w.now()
        if (last) w.store.appendConversationMessage({ role: 'user', content: last, createdAt })
        for (const memory of extractMemoryCandidates(last, createdAt)) w.store.saveMemory(memory)
        w.store.appendConversationMessage({ role: 'assistant', content: line, createdAt })
        send(IPC.chatDelta, { id, text: line })
        send(IPC.chatDone, { id, full: line, error: String(err) })
      }
    })()

    return { id }
  })

  ipcMain.handle(IPC.settingsGet, (): PublicSettings => {
    return {
      provider: (w.store.getSetting('provider') as PublicSettings['provider'] | null) ?? 'anthropic',
      model: w.store.getSetting('model') ?? 'claude-sonnet-4-6',
      baseUrl: w.store.getSetting('baseUrl') ?? '',
      hasKey: hasApiKey(w.userDataDir)
    }
  })

  ipcMain.handle(
    IPC.settingsSave,
    (_e, input: { provider?: PublicSettings['provider']; model: string; baseUrl?: string; apiKey?: string }): PublicSettings => {
      const provider = input.provider ?? 'anthropic'
      const model = input.model.trim()
      const baseUrl = (input.baseUrl ?? '').trim()
      w.store.setSetting('provider', provider)
      w.store.setSetting('model', model)
      w.store.setSetting('baseUrl', baseUrl)
      if (typeof input.apiKey === 'string') saveApiKey(w.userDataDir, input.apiKey)
      return { provider, model, baseUrl, hasKey: hasApiKey(w.userDataDir) }
    }
  )
}
