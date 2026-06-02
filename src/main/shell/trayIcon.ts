import { nativeImage, type NativeImage } from 'electron'

// 程序化托盘图标：macOS 用系统应用图标缩放（可见、无需外部资产）；
// 其它平台暂用空图（后续可替换为真实 16×16 PNG）。
export function trayImage(): NativeImage {
  if (process.platform === 'darwin') {
    const img = nativeImage.createFromNamedImage('NSApplicationIcon')
    return img.isEmpty() ? img : img.resize({ width: 18, height: 18 })
  }
  return nativeImage.createEmpty()
}
