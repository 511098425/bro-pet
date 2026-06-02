import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildMinion } from '../src/renderer/pet/minion'

describe('buildMinion', () => {
  it('返回带命名部件的 Group', () => {
    const parts = buildMinion()
    expect(parts.root).toBeInstanceOf(THREE.Group)
    expect(parts.body).toBeInstanceOf(THREE.Mesh)
    expect(parts.leftEye).toBeInstanceOf(THREE.Mesh)
    expect(parts.rightEye).toBeInstanceOf(THREE.Mesh)
    expect(parts.leftPupil).toBeInstanceOf(THREE.Mesh)
    expect(parts.rightPupil).toBeInstanceOf(THREE.Mesh)
    expect(parts.leftBrow).toBeInstanceOf(THREE.Mesh)
    expect(parts.rightBrow).toBeInstanceOf(THREE.Mesh)
    expect(parts.hairGroup).toBeInstanceOf(THREE.Group)
    expect(parts.goggleBridge).toBeInstanceOf(THREE.Mesh)
    expect(parts.bib).toBeInstanceOf(THREE.Mesh)
    expect(parts.leftGlove).toBeInstanceOf(THREE.Mesh)
    expect(parts.rightGlove).toBeInstanceOf(THREE.Mesh)
    expect(parts.leftShoe).toBeInstanceOf(THREE.Mesh)
    expect(parts.rightShoe).toBeInstanceOf(THREE.Mesh)
    // 所有部件都挂在 root 下（递归计数 Mesh）
    let count = 0
    parts.root.traverse((o) => {
      if (o instanceof THREE.Mesh) count++
    })
    expect(count).toBeGreaterThanOrEqual(22)
  })

  it('脸部布局不重叠：瞳孔在眼内，嘴在眼睛下方', () => {
    const parts = buildMinion()
    parts.root.updateMatrixWorld(true)
    const leftEye = new THREE.Vector3()
    const rightEye = new THREE.Vector3()
    const leftPupil = new THREE.Vector3()
    const rightPupil = new THREE.Vector3()
    parts.leftEye.getWorldPosition(leftEye)
    parts.rightEye.getWorldPosition(rightEye)
    parts.leftPupil.getWorldPosition(leftPupil)
    parts.rightPupil.getWorldPosition(rightPupil)

    expect(Math.abs(leftPupil.x - leftEye.x)).toBeLessThan(0.08)
    expect(Math.abs(rightPupil.x - rightEye.x)).toBeLessThan(0.08)
    expect(Math.abs(leftPupil.y - leftEye.y)).toBeLessThan(0.08)
    expect(Math.abs(rightPupil.y - rightEye.y)).toBeLessThan(0.08)
    expect(parts.mouth.position.y).toBeLessThan(parts.leftEye.position.y - 0.22)
    expect(parts.mouth.position.z).toBeGreaterThanOrEqual(parts.leftEye.position.z - 0.02)
  })
})
