import { app, BrowserWindow, type Tray } from 'electron'
import { join } from 'node:path'
import { createOverlayWindow } from './shell/window'
import { createTray } from './shell/tray'
import { Store } from './persistence/store'
import { registerHandlers } from './ipc/handlers'

let win: BrowserWindow | null = null
let tray: Tray | null = null

function createWindow(): void {
  win = createOverlayWindow()
}

app.whenReady().then(() => {
  const userDataDir = app.getPath('userData')
  const store = new Store(join(userDataDir, 'bro-pet.db'))
  registerHandlers({ store, getWin: () => win, userDataDir, now: () => Date.now() })

  createWindow()
  tray = createTray(() => win)
  console.log('[main] bro-pet ready: window + tray + ipc')

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => {
  tray?.destroy()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
