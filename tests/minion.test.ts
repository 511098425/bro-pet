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
    // 所有部件都挂在 root 下（递归计数 Mesh）
    let count = 0
    parts.root.traverse((o) => {
      if (o instanceof THREE.Mesh) count++
    })
    expect(count).toBeGreaterThanOrEqual(7)
  })
})
