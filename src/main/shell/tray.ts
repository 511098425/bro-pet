import { Tray, Menu, app, type BrowserWindow } from 'electron'
import { trayImage } from './trayIcon'

export function createTray(getWin: () => BrowserWindow | null): Tray {
  const tray = new Tray(trayImage())
  tray.setToolTip('bro-pet')
  const menu = Menu.buildFromTemplate([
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
