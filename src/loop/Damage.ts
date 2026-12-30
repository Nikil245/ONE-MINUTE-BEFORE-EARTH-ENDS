import * as T from 'three'
import type { Kit } from '../world/Kit'
import { seed, type Particles } from './Particles'
const { smoothstep: s } = T.MathUtils

// Only the selected instance slots move. Every sample is a function of the
// original placements and impact time, including when the playhead decreases.
export class Damage {
  private debris = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.43 }),
    1100,
  )
  private ring = new T.Mesh(
    new T.TorusGeometry(1, 0.031, 8, 128),
    new T.MeshBasicMaterial({ color: new T.Color(8, 3.1, 0.48), transparent: true, depthWrite: false }),
  )
  private frame = new T.Object3D()
  private pivot = new T.Matrix4()
  private transform = new T.Matrix4()
  private out = new T.Matrix4()
  private previous = 0
  private dirty = new Set<T.InstancedMesh>()
  constructor(private k: Kit) {
    this.ring.renderOrder = 10
    this.ring.rotation.x = Math.PI / 2
    this.ring.visible = this.debris.visible = false
    this.debris.frustumCulled = false
    for (let i = 0; i < 1100; i++)
      this.debris.setColorAt(i, new T.Color([0xb1efff, 0xffbb73, 0x645049, 0x382721, 0xfff2c7][i % 5]))
    this.debris.instanceMatrix.setUsage(T.DynamicDrawUsage)
    k.scene.add(this.ring, this.debris)
  }
  sample(t: number, level: number, smoke: Particles, fire: Particles) {
    if (!t && !this.previous) return
    this.previous = t
    this.ring.visible = this.debris.visible = t > 0
    const wave = 2 + 94 * t
    this.ring.position.set(0, 5 + 16 * t, -140)
    this.ring.scale.set(wave, wave, Math.min(wave, 50))
    this.ring.material.opacity = 1 - s(t, 1.5, 2.75)
    if (t > 0) {
      const size = 26 + 67 * (1 - Math.exp(-t * 4))
      fire.add(0, 16 + 26 * t, -140, size * 3, 15, 4.9, 0.76, 1 - s(t, 0.28, 2.5))
      for (let i = 0; i < 42 * level; i++) {
        const a = 2.4 * i,
          r = seed(i) * size * 0.51,
          heat = (1 - s(t, 0.65, 3.9)) * seed(i + 12)
        smoke.add(
          Math.cos(a) * r,
          8 + t * (21 + seed(i + 2) * 9) - r * 0.42,
          Math.sin(a) * r - 140,
          size * 0.82,
          0.07 + 5 * heat,
          0.044 + 1.1 * heat * heat,
          0.045 + 0.035 * heat,
          0.87,
          a + t * 0.42,
        )
      }
      for (let i = 0; i < 98 * level; i++) {
        const a = 2.4 * i,
          r = wave * (0.86 + 0.19 * seed(i))
        smoke.add(
          Math.cos(a) * r,
          4 + seed(i + 3) * 8,
          Math.sin(a) * r - 140,
          15 + 26 * t,
          0.75,
          0.36,
          0.18,
          0.6 * (1 - s(t, 1.15, 2.1)),
          a,
        )
      }
    }
    let n = 0
    this.dirty.clear()
    for (const tower of this.k.towers) {
      const { x, y, z } = tower.center
      const delay = Math.hypot(x, z + 140) / 94
      const u = Math.max(0, t - delay)
      const drop = s(u, 0.12, 1.89 + seed(x) * 0.6)
      const tilt = Math.sign(x) * (0.84 + seed(z) * 0.37) * drop
      const { frame } = this
      frame.rotation.set(drop * 0.28, drop * 0.23, tilt)
      frame.scale.set(1, 1 - drop * 0.71, 1)
      frame.position.set(x, -drop * 2, z)
      frame.updateMatrix()
      this.transform.multiplyMatrices(frame.matrix, this.pivot.makeTranslation(-x, 0, -z))
      for (const { mesh, index, original, glass } of tower.parts) {
        this.out.multiplyMatrices(this.transform, original)
        if (glass && u > 0.035) this.out.elements[13] = -100
        mesh.setMatrixAt(index, t ? this.out : original)
        this.dirty.add(mesh)
      }
      if (!u) continue
      for (let i = 0; i < 55 * level; i++) {
        const a = 2.4 * i + z
        const dt = Math.max(0, u - seed(i) * 0.34),
          h = y * (0.17 + 0.81 * seed(i + 13)),
          size = 0.27 + seed(i + 42) * 1.36
        const d = 6.8 + dt * (3 + seed(i + 4) * 14)
        frame.position.set(
          x + Math.sin(a) * d,
          Math.max(0.52, h + dt * (5 + 12 * seed(i + 3)) - 14 * dt * dt),
          z + Math.cos(a) * d + dt * 6,
        )
        frame.rotation.set(a + dt * 7, dt * 4, dt * 11)
        frame.scale.set(size * 1.45, size, i % 5 < 2 ? 0.034 : size * 0.78)
        frame.updateMatrix()
        this.debris.setMatrixAt(n++, frame.matrix)
      }
      for (let i = 0; i < 9 * level; i++) {
        const a = i * 2.4 + x,
          d = 4 + u * seed(i) * 9
        smoke.add(
          x + Math.sin(a) * d,
          u * (2 + seed(i + 4) * 6),
          z + Math.cos(a) * d,
          6 + u * (8 + 6 * seed(i)),
          0.29,
          0.17,
          0.105,
          0.89 * s(u, 0.1, 0.82),
          a + u * 0.4,
        )
      }
      fire.add(x, 5, z, 44, 7, 1.25, 0.06, s(u, 0.1, 0.36) * (1 - s(u, 0.4, 1.6)))
    }
    this.dirty.forEach((m) => (m.instanceMatrix.needsUpdate = true))
    this.debris.count = n
    this.debris.instanceMatrix.needsUpdate = true
  }
}
