import * as THREE from 'three'

export interface MinionParts {
  root: THREE.Group
  body: THREE.Mesh
  leftEye: THREE.Mesh
  rightEye: THREE.Mesh
  mouth: THREE.Mesh
  leftArm: THREE.Mesh
  rightArm: THREE.Mesh
  leftLeg: THREE.Mesh
  rightLeg: THREE.Mesh
}

const YELLOW = 0xf6d743
const BLUE = 0x2b5aa0
const GOGGLE = 0x9aa0a6
const DARK = 0x222222
const WHITE = 0xffffff

const mat = (color: number): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.05 })

export function buildMinion(): MinionParts {
  const root = new THREE.Group()

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 0.9, 8, 24), mat(YELLOW))
  root.add(body)

  const overalls = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 24), mat(BLUE))
  overalls.position.y = -0.55
  root.add(overalls)

  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 12, 32), mat(DARK))
  strap.position.y = 0.35
  strap.rotation.x = Math.PI / 2
  root.add(strap)

  const makeEye = (x: number): { goggle: THREE.Mesh; eye: THREE.Mesh } => {
    const goggle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 12, 24), mat(GOGGLE))
    goggle.position.set(x, 0.35, 0.55)
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 20), mat(WHITE))
    eye.position.set(x, 0.35, 0.6)
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 16), mat(DARK))
    pupil.position.set(x, 0.35, 0.74)
    eye.add(pupil)
    return { goggle, eye }
  }

  const left = makeEye(-0.22)
  const right = makeEye(0.22)
  root.add(left.goggle, left.eye, right.goggle, right.eye)

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.05), mat(DARK))
  mouth.position.set(0, 0.08, 0.6)
  root.add(mouth)

  const makeArm = (x: number): THREE.Mesh => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.35, 6, 12), mat(YELLOW))
    arm.position.set(x, -0.2, 0)
    arm.rotation.z = x < 0 ? 0.5 : -0.5
    return arm
  }
  const leftArm = makeArm(-0.62)
  const rightArm = makeArm(0.62)
  root.add(leftArm, rightArm)

  const makeLeg = (x: number): THREE.Mesh => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.2, 6, 12), mat(DARK))
    leg.position.set(x, -1, 0)
    return leg
  }
  const leftLeg = makeLeg(-0.25)
  const rightLeg = makeLeg(0.25)
  root.add(leftLeg, rightLeg)

  return { root, body, leftEye: left.eye, rightEye: right.eye, mouth, leftArm, rightArm, leftLeg, rightLeg }
}
