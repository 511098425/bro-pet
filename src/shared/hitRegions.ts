const CHAT_WIDTH = 340
const CHAT_HEIGHT = 260
const CHAT_MARGIN = 16
const SETTINGS_LEFT = 16
const SETTINGS_TOP = 52
const SETTINGS_WIDTH = 348
const SETTINGS_HEIGHT = 250

export interface Point {
  x: number
  y: number
}

export interface ScreenSize {
  width: number
  height: number
}

export interface BoundsRect {
  x: number
  y: number
  width: number
  height: number
}

export function hitInteractiveRegion(
  point: Point,
  screen: ScreenSize,
  opts: { settingsOpen: boolean; petBounds: BoundsRect | null }
): boolean {
  const pet = opts.petBounds
  const inPet = Boolean(
    pet && point.x >= pet.x && point.x <= pet.x + pet.width && point.y >= pet.y && point.y <= pet.y + pet.height
  )
  if (inPet) return true

  const inChat =
    point.x >= screen.width - CHAT_WIDTH - CHAT_MARGIN &&
    point.x <= screen.width - CHAT_MARGIN &&
    point.y >= screen.height - CHAT_HEIGHT - CHAT_MARGIN &&
    point.y <= screen.height - CHAT_MARGIN
  if (inChat) return true

  if (!opts.settingsOpen) return false
  return (
    point.x >= SETTINGS_LEFT &&
    point.x <= SETTINGS_LEFT + SETTINGS_WIDTH &&
    point.y >= SETTINGS_TOP &&
    point.y <= SETTINGS_TOP + SETTINGS_HEIGHT
  )
}
