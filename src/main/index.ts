import { app, BrowserWindow, type Tray } from 'electron'
import { join } from 'node:path'
import { createOverlayWindow } from './shell/window'
import { createTray } from './shell/tray'
import { Store } from './persistence/store'
import { registerHandlers } from './ipc/handlers'
import { initialState, tick } from './brain/state-engine'
import { IPC } from '../shared/types'

let win: BrowserWindow | null = null
let tray: Tray | null = null
let tickTimer: ReturnType<typeof setInterval> | null = null
let store: Store | null = null

const TICK_MS = 60_000

function createWindow(): void {
  win = createOverlayWindow()
}

app.whenReady().then(() => {
  const userDataDir = app.getPath('userData')
  store = new Store(join(userDataDir, 'bro-pet.db'))
  const activeStore = store
  registerHandlers({ store: activeStore, getWin: () => win, userDataDir, now: () => Date.now() })

  createWindow()
  tray = createTray(() => win)
  tickTimer = setInterval(() => {
    const now = Date.now()
    const cur = activeStore.loadState() ?? initialState(now)
    const next = tick(cur, now)
    activeStore.saveState(next)
    win?.webContents.send(IPC.statePush, next)
  }, TICK_MS)
  console.log('[main] bro-pet ready: window + tray + ipc')

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => {
  if (tickTimer) {
    clearInterval(tickTimer)
    tickTimer = null
  }
  const cur = store?.loadState()
  if (cur) store?.saveState(tick(cur, Date.now()))
  tray?.destroy()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
