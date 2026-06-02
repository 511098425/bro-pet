import { app, BrowserWindow, screen, type Tray } from 'electron'
import { join } from 'node:path'
import { createOverlayWindow } from './shell/window'
import { createTray } from './shell/tray'
import { Store } from './persistence/store'
import { registerHandlers } from './ipc/handlers'
import { probeVisibleFiles } from './file-sensing/fileProbe'
import { nearestSensedFile, shouldEmitSensedFile } from './file-sensing/fileSensing'
import { initialState, tick } from './brain/state-engine'
import { IPC } from '../shared/types'
import type { BoundsRect } from '../shared/types'
import { syncMousePassthrough } from './shell/mousePassthrough'

let win: BrowserWindow | null = null
let tray: Tray | null = null
let tickTimer: ReturnType<typeof setInterval> | null = null
let hitTimer: ReturnType<typeof setInterval> | null = null
let fileSenseTimer: ReturnType<typeof setInterval> | null = null
let store: Store | null = null
let settingsOpen = false
let petBounds: BoundsRect | null = null
let lastSensedFilePath: string | null = null

const TICK_MS = 60_000
const HIT_TEST_MS = 120
const FILE_SENSE_MS = 700

function createWindow(): void {
  win = createOverlayWindow()
}

app.whenReady().then(() => {
  const userDataDir = app.getPath('userData')
  store = new Store(join(userDataDir, 'bro-pet.db'))
  const activeStore = store
  registerHandlers({
    store: activeStore,
    getWin: () => win,
    userDataDir,
    now: () => Date.now(),
    onSettingsOpenChange: (open) => {
      settingsOpen = open
      if (open) win?.setIgnoreMouseEvents(false)
    },
    onPetBoundsChange: (bounds) => {
      petBounds = bounds
    }
  })

  createWindow()
  tray = createTray(() => win, { onSettingsOpen: () => (settingsOpen = true) })
  hitTimer = setInterval(() => {
    if (!win) return
    syncMousePassthrough(win, screen.getCursorScreenPoint(), { settingsOpen, petBounds })
  }, HIT_TEST_MS)
  fileSenseTimer = setInterval(() => {
    if (!win || !petBounds) return
    void (async () => {
      const files = await probeVisibleFiles()
      const sensed = nearestSensedFile(petBounds, files)
      if (!sensed) {
        lastSensedFilePath = null
        return
      }
      if (!shouldEmitSensedFile(lastSensedFilePath, sensed)) return
      lastSensedFilePath = sensed.path
      win?.webContents.send(IPC.fileSensed, {
        name: sensed.name,
        path: sensed.path,
        distance: sensed.distance
      })
    })()
  }, FILE_SENSE_MS)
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
  if (hitTimer) {
    clearInterval(hitTimer)
    hitTimer = null
  }
  if (fileSenseTimer) {
    clearInterval(fileSenseTimer)
    fileSenseTimer = null
  }
  const cur = store?.loadState()
  if (cur) store?.saveState(tick(cur, Date.now()))
  tray?.destroy()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
