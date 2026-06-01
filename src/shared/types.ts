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

export type AnimationClip = 'idle' | 'walk' | 'happy' | 'talking' | 'petted' | 'sleepy'

export interface PublicSettings {
  model: string
  hasKey: boolean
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
  petHover: 'pet:hover'
} as const

// 渲染层经 preload 暴露的 API 形状
export interface PetApi {
  getState(): Promise<PetState>
  sendEvent(event: PetEvent): Promise<PetState>
  onState(cb: (s: PetState) => void): () => void
  getSettings(): Promise<PublicSettings>
  saveSettings(input: { model: string; apiKey?: string }): Promise<PublicSettings>
  startChat(messages: ChatMessage[]): Promise<{ id: string }>
  onChatDelta(cb: (p: { id: string; text: string }) => void): () => void
  onChatDone(cb: (p: { id: string; full: string; error?: string }) => void): () => void
  setHover(over: boolean): void
}

declare global {
  interface Window {
    petApi: PetApi
  }
}
