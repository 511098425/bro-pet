import { describe, expect, it } from 'vitest'
import { fileDragTarget, shouldTeaseFile } from '../src/renderer/pet/fileInteraction'
import { PET_SIZE, type Bounds } from '../src/renderer/pet/locomotion'

const bounds: Bounds = { width: 1000, height: 800 }

describe('fileInteraction', () => {
  it('places the pet beside a dragged file while staying in bounds', () => {
    expect(fileDragTarget({ x: 500, y: 300 }, bounds)).toEqual({ x: 360, y: 220 })
    expect(fileDragTarget({ x: 20, y: 20 }, bounds)).toEqual({ x: 0, y: 0 })
    expect(fileDragTarget({ x: 990, y: 790 }, bounds)).toEqual({
      x: bounds.width - PET_SIZE,
      y: bounds.height - PET_SIZE
    })
  })

  it('teases only after the pet gets close to the dragged file', () => {
    expect(shouldTeaseFile({ x: 360, y: 220 }, { x: 500, y: 300 })).toBe(true)
    expect(shouldTeaseFile({ x: 0, y: 0 }, { x: 500, y: 300 })).toBe(false)
  })
})
