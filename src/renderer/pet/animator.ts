import type { AnimationClip, PetState } from '../../shared/types'
import type { MinionParts } from './minion'

export interface AnimInputs {
  state: PetState
  isWalking: boolean
  isTalking: boolean
  hasSensedFile: boolean
  pettedUntil: number
  now: number
}

export function selectClip(i: AnimInputs): AnimationClip {
  if (i.now < i.pettedUntil) return 'petted'
  if (i.isTalking) return 'talking'
  if (i.hasSensedFile) return 'curious'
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
  parts.mouth.scale.set(1.25, 0.32, 0.35)
  parts.leftEye.scale.set(1, 1, 1)
  parts.rightEye.scale.set(1, 1, 1)
  parts.leftPupil.position.set(0, 0, 0.15)
  parts.rightPupil.position.set(0, 0, 0.15)
  parts.leftBrow.rotation.z = 0
  parts.rightBrow.rotation.z = 0
  parts.leftBrow.position.y = 0.62
  parts.rightBrow.position.y = 0.62
  parts.hairGroup.rotation.z = 0

  switch (clip) {
    case 'idle':
      root.position.y = Math.sin(t * 2) * 0.04
      parts.leftEye.scale.y = 1 - Math.max(0, Math.sin(t * 1.4) - 0.96) * 12
      parts.rightEye.scale.y = parts.leftEye.scale.y
      break
    case 'walk':
      root.position.y = Math.abs(Math.sin(t * 8)) * 0.08
      root.rotation.z = Math.sin(t * 8) * 0.06
      parts.leftLeg.position.y = -1 + Math.sin(t * 8) * 0.08
      parts.rightLeg.position.y = -1 - Math.sin(t * 8) * 0.08
      parts.leftArm.rotation.z = 0.45 + Math.sin(t * 8) * 0.18
      parts.rightArm.rotation.z = -0.45 + Math.sin(t * 8) * 0.18
      break
    case 'happy':
      root.position.y = Math.abs(Math.sin(t * 6)) * 0.2
      parts.leftArm.rotation.z = 1.2
      parts.rightArm.rotation.z = -1.2
      parts.leftBrow.rotation.z = 0.2
      parts.rightBrow.rotation.z = -0.2
      parts.mouth.scale.set(1.8, 0.75, 0.45)
      break
    case 'talking':
      parts.mouth.scale.y = 0.6 + Math.abs(Math.sin(t * 18)) * 2.4
      parts.mouth.scale.x = 1.25 + Math.sin(t * 11) * 0.18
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
      parts.leftEye.scale.y = 0.35
      parts.rightEye.scale.y = 0.35
      parts.leftBrow.rotation.z = -0.2
      parts.rightBrow.rotation.z = 0.2
      break
    case 'curious':
      root.position.y = Math.sin(t * 5) * 0.05
      root.rotation.z = 0.12 + Math.sin(t * 3) * 0.08
      parts.leftEye.scale.set(1.22, 1.22, 1.22)
      parts.rightEye.scale.set(1.22, 1.22, 1.22)
      parts.leftPupil.position.set(0.055, 0.035, 0.15)
      parts.rightPupil.position.set(0.055, 0.035, 0.15)
      parts.leftBrow.rotation.z = 0.34
      parts.rightBrow.rotation.z = -0.34
      parts.leftBrow.position.y = 0.7
      parts.rightBrow.position.y = 0.7
      parts.mouth.scale.set(1.05, 2.7, 0.58)
      parts.leftArm.rotation.z = 1.05 + Math.sin(t * 6) * 0.08
      parts.rightArm.rotation.z = -1.05 - Math.sin(t * 6) * 0.08
      parts.hairGroup.rotation.z = Math.sin(t * 10) * 0.08
      break
    case 'excited':
      root.position.y = Math.abs(Math.sin(t * 9)) * 0.18
      parts.leftEye.scale.set(1.3, 1.3, 1.3)
      parts.rightEye.scale.set(1.3, 1.3, 1.3)
      parts.mouth.scale.set(1.8, 2.1, 0.55)
      parts.leftBrow.rotation.z = 0.42
      parts.rightBrow.rotation.z = -0.42
      parts.leftArm.rotation.z = 1.55
      parts.rightArm.rotation.z = -1.55
      parts.hairGroup.rotation.z = Math.sin(t * 18) * 0.16
      break
  }
}
