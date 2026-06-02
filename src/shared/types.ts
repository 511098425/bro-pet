export interface PetState {
  mood: number // 心情 0..100
  energy: number // 精力 0..100
  satiety: number // 饱足 0..100
  activity: number // 活跃度 0..100
  updatedAt: number // epoch ms
}

export type PetEventType = 'pet' | 'feed' | 'chat' | 'drag'
export interface PetEvent {
  type: PetEventType
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export type AnimationClip = 'idle' | 'walk' | 'happy' | 'talking' | 'petted' | 'sleepy' | 'curious' | 'excited'

export interface PublicSettings {
  provider: 'anthropic' | 'openai-compatible'
  model: string
  baseUrl: string
  hasKey: boolean
}

export interface FilePromptPayload {
  path: string
}

export interface FileSensedPayload {
  name: string
  path: string
  distance: number
}

export type FileConsumeResult =
  | { ok: true; name: string; preview: string }
  | { ok: false; name: string; reason: 'too-large' | 'unsupported' | 'unreadable' }

export interface IngestedFile {
  name: string
  path: string
  preview: string
  ingestedAt: number
}

export interface ConversationMessage extends ChatMessage {
  createdAt: number
}

export interface RelationshipState {
  intimacy: number
  xp: number
  level: number
  updatedAt: number
}

export interface PersonalityState {
  playful: number
  clingy: number
  curious: number
  updatedAt: number
}

export interface MemoryFact {
  content: string
  source: string
  createdAt: number
}

export interface BoundsRect {
  x: number
  y: number
  width: number
  height: number
}

// IPC 频道名（契约单一来源）
export const IPC = {
  stateGet: 'state:get',
  stateEvent: 'state:event',
  statePush: 'state:push',
  settingsGet: 'settings:get',
  settingsSave: 'settings:save',
  chatStart: 'chat:start',
  chatDelta: 'chat:delta',
  chatDone: 'chat:done',
  petHover: 'pet:hover',
  petBoundsUpdate: 'pet:bounds-update',
  settingsOpen: 'settings:open',
  settingsActive: 'settings:active',
  filePrompt: 'file:prompt',
  fileSensed: 'file:sensed',
  fileConsume: 'file:consume'
} as const

// 渲染层经 preload 暴露的 API 形状
export interface PetApi {
  getState(): Promise<PetState>
  sendEvent(event: PetEvent): Promise<PetState>
  onState(cb: (s: PetState) => void): () => void
  getSettings(): Promise<PublicSettings>
  saveSettings(input: { provider?: PublicSettings['provider']; model: string; baseUrl?: string; apiKey?: string }): Promise<PublicSettings>
  startChat(messages: ChatMessage[]): Promise<{ id: string }>
  onChatDelta(cb: (p: { id: string; text: string }) => void): () => void
  onChatDone(cb: (p: { id: string; full: string; error?: string }) => void): () => void
  onSettingsOpen(cb: () => void): () => void
  onFilePrompt(cb: (p: FilePromptPayload) => void): () => void
  onFileSensed(cb: (p: FileSensedPayload) => void): () => void
  consumeFile(path: string): Promise<FileConsumeResult>
  setSettingsActive(open: boolean): void
  setPetBounds(bounds: BoundsRect): void
  setHover(over: boolean): void
}

declare global {
  interface Window {
    petApi: PetApi
  }
}
