import { describe, expect, it } from 'vitest'
import { hitInteractiveRegion } from '../src/shared/hitRegions'

describe('hitInteractiveRegion', () => {
  it('hits the chat panel before renderer hover events can fire', () => {
    expect(hitInteractiveRegion({ x: 920, y: 760 }, { width: 1000, height: 800 }, { settingsOpen: false, petBounds: null })).toBe(
      true
    )
  })

  it('hits the current pet bounds after the pet moves', () => {
    expect(
      hitInteractiveRegion(
        { x: 460, y: 330 },
        { width: 1000, height: 800 },
        { settingsOpen: false, petBounds: { x: 400, y: 260, width: 160, height: 160 } }
      )
    ).toBe(true)
  })

  it('hits settings panel only while settings is open', () => {
    const screen = { width: 1000, height: 800 }

    expect(hitInteractiveRegion({ x: 200, y: 100 }, screen, { settingsOpen: false, petBounds: null })).toBe(false)
    expect(hitInteractiveRegion({ x: 200, y: 100 }, screen, { settingsOpen: true, petBounds: null })).toBe(true)
  })

  it('keeps blank desktop areas click-through', () => {
    expect(hitInteractiveRegion({ x: 500, y: 300 }, { width: 1000, height: 800 }, { settingsOpen: true, petBounds: null })).toBe(false)
  })
})
