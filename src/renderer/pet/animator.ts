import type { AnimationClip, PetState } from '../../shared/types'
import type { MinionParts } from './minion'

export interface AnimInputs {
  state: PetState
  isWalking: boolean
  isTalking: boolean
  pettedUntil: number
  now: number
}

export function selectClip(i: AnimInputs): AnimationClip {
  if (i.now < i.pettedUntil) return 'petted'
  if (i.isTalking) return 'talking'
  if (i.isWalking) return 'walk'
  if (i.state.energy < 25) return 'sleepy'
  if (i.state.mood > 75) return 'happy'
  return 'idle'
}

export function applyClip(parts: MinionParts, clip: AnimationClip, t: number): void {
  const root = parts.root
  root.position.y = 0
  root.rotation.z = 0
  root.scale.set(1, 1, 1)
  parts.leftArm.rotation.z = 0.5
  parts.rightArm.rotation.z = -0.5
  parts.leftLeg.position.y = -1
  parts.rightLeg.position.y = -1
  parts.mouth.scale.y = 1

  switch (clip) {
    case 'idle':
      root.position.y = Math.sin(t * 2) * 0.04
      break
    case 'walk':
      root.position.y = Math.abs(Math.sin(t * 8)) * 0.08
      root.rotation.z = Math.sin(t * 8) * 0.06
      parts.leftLeg.position.y = -1 + Math.sin(t * 8) * 0.08
      parts.rightLeg.position.y = -1 - Math.sin(t * 8) * 0.08
      break
    case 'happy':
      root.position.y = Math.abs(Math.sin(t * 6)) * 0.2
      parts.leftArm.rotation.z = 1.2
      parts.rightArm.rotation.z = -1.2
      break
    case 'talking':
      parts.mouth.scale.y = 1 + Math.abs(Math.sin(t * 18)) * 3
      root.position.y = Math.sin(t * 3) * 0.02
      break
    case 'petted': {
      const squash = 1 + Math.sin(t * 20) * 0.08
      root.scale.set(squash, 2 - squash, squash)
      break
    }
    case 'sleepy':
      root.rotation.z = 0.25
      root.position.y = -0.05 + Math.sin(t) * 0.02
      break
  }
}
