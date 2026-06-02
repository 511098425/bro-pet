import * as THREE from 'three'

export interface MinionParts {
  root: THREE.Group
  body: THREE.Mesh
  leftEye: THREE.Mesh
  rightEye: THREE.Mesh
  leftPupil: THREE.Mesh
  rightPupil: THREE.Mesh
  leftBrow: THREE.Mesh
  rightBrow: THREE.Mesh
  hairGroup: THREE.Group
  goggleBridge: THREE.Mesh
  bib: THREE.Mesh
  mouth: THREE.Mesh
  leftArm: THREE.Mesh
  rightArm: THREE.Mesh
  leftGlove: THREE.Mesh
  rightGlove: THREE.Mesh
  leftLeg: THREE.Mesh
  rightLeg: THREE.Mesh
  leftShoe: THREE.Mesh
  rightShoe: THREE.Mesh
}

const YELLOW = 0xf6d743
const BLUE = 0x2456a6
const GOGGLE = 0xb9c0c7
const DARK = 0x222222
const WHITE = 0xffffff
const SILVER_DARK = 0x6f7780
const STITCH = 0xffd35a

const mat = (color: number): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.05 })

export function buildMinion(): MinionParts {
  const root = new THREE.Group()

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 1.15, 12, 36), mat(YELLOW))
  body.scale.y = 1.05
  root.add(body)

  const overalls = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.62, 0.56, 32), mat(BLUE))
  overalls.position.y = -0.66
  root.add(overalls)

  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.08), mat(BLUE))
  bib.position.set(0, -0.45, 0.58)
  root.add(bib)

  const makeStrap = (x: number, zRot: number): THREE.Mesh => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 0.07), mat(BLUE))
    strap.position.set(x, -0.2, 0.57)
    strap.rotation.z = zRot
    return strap
  }
  root.add(makeStrap(-0.28, -0.38), makeStrap(0.28, 0.38))

  const makeButton = (x: number): THREE.Mesh => {
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 16), mat(STITCH))
    button.position.set(x, -0.34, 0.64)
    button.rotation.x = Math.PI / 2
    return button
  }
  root.add(makeButton(-0.18), makeButton(0.18))

  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.09), mat(0x1f4b93))
  pocket.position.set(0, -0.53, 0.65)
  root.add(pocket)

  const goggleBand = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 12, 48), mat(DARK))
  goggleBand.position.set(0, 0.33, 0.08)
  goggleBand.rotation.x = Math.PI / 2
  root.add(goggleBand)

  const makeEye = (x: number): { goggle: THREE.Mesh; eye: THREE.Mesh; pupil: THREE.Mesh; brow: THREE.Mesh } => {
    const goggle = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.065, 16, 32), mat(GOGGLE))
    goggle.position.set(x, 0.35, 0.58)
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.035, 32), mat(SILVER_DARK))
    lens.position.set(x, 0.35, 0.555)
    lens.rotation.x = Math.PI / 2
    root.add(lens)
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 24), mat(WHITE))
    eye.position.set(x, 0.35, 0.64)
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 18), mat(DARK))
    pupil.position.set(0, 0, 0.15)
    eye.add(pupil)
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.035), mat(DARK))
    brow.position.set(x, 0.62, 0.69)
    return { goggle, eye, pupil, brow }
  }

  const left = makeEye(-0.22)
  const right = makeEye(0.22)
  const goggleBridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.08), mat(GOGGLE))
  goggleBridge.position.set(0, 0.35, 0.58)
  root.add(left.goggle, left.eye, left.brow, right.goggle, right.eye, right.brow, goggleBridge)

  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.08, 6, 16), mat(DARK))
  mouth.position.set(0, -0.05, 0.66)
  mouth.scale.set(1.15, 0.28, 0.32)
  root.add(mouth)

  const hairGroup = new THREE.Group()
  for (let i = -2; i <= 2; i++) {
    const hair = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.18, 4, 8), mat(DARK))
    hair.position.set(i * 0.07, 1.08, 0.02)
    hair.rotation.z = i * -0.16
    hair.rotation.x = 0.25
    hairGroup.add(hair)
  }
  root.add(hairGroup)

  const makeArm = (x: number): { arm: THREE.Mesh; glove: THREE.Mesh } => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.35, 6, 12), mat(YELLOW))
    arm.position.set(x, -0.2, 0.08)
    arm.rotation.z = x < 0 ? 0.5 : -0.5
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), mat(DARK))
    glove.position.set(x < 0 ? -0.15 : 0.15, -0.27, 0.02)
    arm.add(glove)
    return { arm, glove }
  }
  const leftArmParts = makeArm(-0.62)
  const rightArmParts = makeArm(0.62)
  root.add(leftArmParts.arm, rightArmParts.arm)

  const makeLeg = (x: number): { leg: THREE.Mesh; shoe: THREE.Mesh } => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.2, 6, 12), mat(DARK))
    leg.position.set(x, -1, 0)
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.22), mat(DARK))
    shoe.position.set(x < 0 ? -0.03 : 0.03, -0.16, 0.08)
    leg.add(shoe)
    return { leg, shoe }
  }
  const leftLegParts = makeLeg(-0.25)
  const rightLegParts = makeLeg(0.25)
  root.add(leftLegParts.leg, rightLegParts.leg)

  return {
    root,
    body,
    leftEye: left.eye,
    rightEye: right.eye,
    leftPupil: left.pupil,
    rightPupil: right.pupil,
    leftBrow: left.brow,
    rightBrow: right.brow,
    hairGroup,
    goggleBridge,
    bib,
    mouth,
    leftArm: leftArmParts.arm,
    rightArm: rightArmParts.arm,
    leftGlove: leftArmParts.glove,
    rightGlove: rightArmParts.glove,
    leftLeg: leftLegParts.leg,
    rightLeg: rightLegParts.leg,
    leftShoe: leftLegParts.shoe,
    rightShoe: rightLegParts.shoe
  }
}
