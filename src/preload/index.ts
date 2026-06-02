import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type PetApi } from '../shared/types'

const api: PetApi = {
  getState: () => ipcRenderer.invoke(IPC.stateGet),
  sendEvent: (event) => ipcRenderer.invoke(IPC.stateEvent, event),
  onState: (cb) => {
    const h = (_e: unknown, s: Parameters<typeof cb>[0]): void => cb(s)
    ipcRenderer.on(IPC.statePush, h)
    return () => ipcRenderer.removeListener(IPC.statePush, h)
  },
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  saveSettings: (input) => ipcRenderer.invoke(IPC.settingsSave, input),
  startChat: (messages) => ipcRenderer.invoke(IPC.chatStart, messages),
  onChatDelta: (cb) => {
    const h = (_e: unknown, p: Parameters<typeof cb>[0]): void => cb(p)
    ipcRenderer.on(IPC.chatDelta, h)
    return () => ipcRenderer.removeListener(IPC.chatDelta, h)
  },
  onChatDone: (cb) => {
    const h = (_e: unknown, p: Parameters<typeof cb>[0]): void => cb(p)
    ipcRenderer.on(IPC.chatDone, h)
    return () => ipcRenderer.removeListener(IPC.chatDone, h)
  },
  onSettingsOpen: (cb) => {
    const h = (): void => cb()
    ipcRenderer.on(IPC.settingsOpen, h)
    return () => ipcRenderer.removeListener(IPC.settingsOpen, h)
  },
  onFilePrompt: (cb) => {
    const h = (_e: unknown, p: Parameters<typeof cb>[0]): void => cb(p)
    ipcRenderer.on(IPC.filePrompt, h)
    return () => ipcRenderer.removeListener(IPC.filePrompt, h)
  },
  onFileSensed: (cb) => {
    const h = (_e: unknown, p: Parameters<typeof cb>[0]): void => cb(p)
    ipcRenderer.on(IPC.fileSensed, h)
    return () => ipcRenderer.removeListener(IPC.fileSensed, h)
  },
  consumeFile: (path) => ipcRenderer.invoke(IPC.fileConsume, { path }),
  setSettingsActive: (open) => ipcRenderer.send(IPC.settingsActive, open),
  setPetBounds: (bounds) => ipcRenderer.send(IPC.petBoundsUpdate, bounds),
  setHover: (over) => ipcRenderer.send(IPC.petHover, over)
}

contextBridge.exposeInMainWorld('petApi', api)
