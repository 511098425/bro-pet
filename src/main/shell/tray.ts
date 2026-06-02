import { Tray, Menu, app, dialog, type BrowserWindow } from 'electron'
import { IPC } from '../../shared/types'
import { trayImage } from './trayIcon'

export function createTray(getWin: () => BrowserWindow | null, opts: { onSettingsOpen?: () => void } = {}): Tray {
  const tray = new Tray(trayImage())
  tray.setToolTip('bro-pet')
  const showWindow = (): BrowserWindow | null => {
    const w = getWin()
    if (!w) return null
    w.setAlwaysOnTop(true, 'screen-saver')
    w.show()
    w.focus()
    w.moveTop()
    return w
  }
  const menu = Menu.buildFromTemplate([
    {
      label: '设置',
      click: () => {
        const w = showWindow()
        if (!w) return
        opts.onSettingsOpen?.()
        w.setIgnoreMouseEvents(false)
        w.webContents.send(IPC.settingsOpen)
      }
    },
    {
      label: '喂文件...',
      click: async () => {
        const w = showWindow()
        if (!w) return
        const res = await dialog.showOpenDialog(w, {
          properties: ['openFile'],
          title: '选择一个文件给 Bro 看'
        })
        if (res.canceled || !res.filePaths[0]) return
        w.webContents.send(IPC.filePrompt, { path: res.filePaths[0] })
      }
    },
    { type: 'separator' },
    {
      label: '显示 / 隐藏',
      click: () => {
        const w = getWin()
        if (!w) return
        if (w.isVisible()) w.hide()
        else w.show()
      }
    },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ])
  tray.setContextMenu(menu)
  return tray
}
