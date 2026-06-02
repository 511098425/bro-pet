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
  setHover: (over) => ipcRenderer.send(IPC.petHover, over)
}

contextBridge.exposeInMainWorld('petApi', api)
