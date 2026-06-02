import { PET_SIZE, type Bounds } from './locomotion'

const FILE_APPROACH_OFFSET_X = 140
const FILE_APPROACH_OFFSET_Y = 80
const FILE_TEASE_DISTANCE = 190

const clamp = (v: number, max: number): number => Math.max(0, Math.min(max, v))

export function fileDragTarget(pointer: { x: number; y: number }, bounds: Bounds): { x: number; y: number } {
  return {
    x: clamp(pointer.x - FILE_APPROACH_OFFSET_X, bounds.width - PET_SIZE),
    y: clamp(pointer.y - FILE_APPROACH_OFFSET_Y, bounds.height - PET_SIZE)
  }
}

export function shouldTeaseFile(pet: { x: number; y: number }, pointer: { x: number; y: number }): boolean {
  const centerX = pet.x + PET_SIZE / 2
  const centerY = pet.y + PET_SIZE / 2
  return Math.hypot(centerX - pointer.x, centerY - pointer.y) <= FILE_TEASE_DISTANCE
}
