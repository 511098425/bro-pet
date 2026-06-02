import { ipcMain, type BrowserWindow } from 'electron'
import { IPC, type PetEvent, type PetState } from '../../shared/types'
import { Store } from '../persistence/store'
import { initialState, applyEvent, tick } from '../brain/state-engine'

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

  // settings / chat 的 handler 在 M5（Task 18/19）追加
}
