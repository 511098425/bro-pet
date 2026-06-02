import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { BoundsRect } from '../../shared/types'
import type { VisibleFile } from './fileSensing'

const execFileAsync = promisify(execFile)

const FINDER_ICON_SCRIPT = `
set output to ""
tell application "Finder"
  try
    set desktopItems to every item of desktop
    repeat with anItem in desktopItems
      try
        set itemName to name of anItem
        set itemPath to POSIX path of (anItem as alias)
        set itemBounds to bounds of icon of anItem
        set output to output & itemName & tab & itemPath & tab & (item 1 of itemBounds) & tab & (item 2 of itemBounds) & tab & ((item 3 of itemBounds) - (item 1 of itemBounds)) & tab & ((item 4 of itemBounds) - (item 2 of itemBounds)) & linefeed
      end try
    end repeat
  end try
end tell
return output
`

export function parseFinderIconRows(raw: string): VisibleFile[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => {
      const [name, path, x, y, width, height] = line.split('\t')
      const bounds: BoundsRect = {
        x: Number(x),
        y: Number(y),
        width: Number(width),
        height: Number(height)
      }
      if (!name || !path || Object.values(bounds).some((v) => !Number.isFinite(v))) return []
      return [{ name, path, bounds }]
    })
}

export async function probeVisibleFiles(): Promise<VisibleFile[]> {
  if (process.platform !== 'darwin') return []
  try {
    const { stdout } = await execFileAsync('osascript', ['-e', FINDER_ICON_SCRIPT], { timeout: 1200 })
    return parseFinderIconRows(stdout)
  } catch {
    return []
  }
}
