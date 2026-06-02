import type { BoundsRect } from '../../shared/types'

export interface VisibleFile {
  name: string
  path: string
  bounds: BoundsRect
}

export interface SensedFile extends VisibleFile {
  distance: number
}

const SENSE_RADIUS = 190

const center = (r: BoundsRect): { x: number; y: number } => ({
  x: r.x + r.width / 2,
  y: r.y + r.height / 2
})

export function nearestSensedFile(petBounds: BoundsRect, files: VisibleFile[], radius = SENSE_RADIUS): SensedFile | null {
  const petCenter = center(petBounds)
  let nearest: SensedFile | null = null
  for (const file of files) {
    const fileCenter = center(file.bounds)
    const distance = Math.hypot(petCenter.x - fileCenter.x, petCenter.y - fileCenter.y)
    if (distance > radius) continue
    if (!nearest || distance < nearest.distance) nearest = { ...file, distance }
  }
  return nearest
}

export function shouldEmitSensedFile(lastPath: string | null, next: { path: string } | null): boolean {
  return Boolean(next && next.path !== lastPath)
}
