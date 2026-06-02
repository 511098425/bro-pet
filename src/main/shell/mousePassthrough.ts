import type { BrowserWindow } from 'electron'
import { hitInteractiveRegion, type BoundsRect, type Point } from '../../shared/hitRegions'

export function syncMousePassthrough(
  win: BrowserWindow,
  cursor: Point,
  opts: { settingsOpen: boolean; petBounds: BoundsRect | null }
): void {
  const bounds = win.getBounds()
  const localPoint = { x: cursor.x - bounds.x, y: cursor.y - bounds.y }
  const hit = hitInteractiveRegion(localPoint, { width: bounds.width, height: bounds.height }, opts)
  if (hit) win.setIgnoreMouseEvents(false)
  else win.setIgnoreMouseEvents(true, { forward: true })
}
