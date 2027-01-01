import * as T from 'three'
import type { Collider } from '@dimforge/rapier3d-compat'
import type { Tower } from '../world/Kit'
import { box, Impulse } from './Footprint'
import type { Street } from './Street'

const ground = new T.Matrix4(),
  pivot = new T.Matrix4(),
  transform = new T.Matrix4(),
  frame = new T.Object3D()

// Reuse the original fixed collider and instance slots. Only struck cars
// need a history. Slots sleep again once the tyres and suspension settle.
export class Parked {
  readonly motion = new Impulse()
  readonly body
  get displaced() {
    return this.last > 0
  }
  private samples?: Float32Array
  private yaw = 0
  private rock = 0
  private last = 0
  constructor(
    readonly model: Tower,
    readonly collider: Collider,
    readonly angle: number,
  ) {
    this.body = box(model.center.x, model.center.z, angle)
  }
  private pose(x: number, z: number, yaw: number, rock: number) {
    if (this.body.x === x && this.body.z === z && this.yaw === yaw && this.rock === rock) return
    Object.assign(this.body, box(x, z, this.angle + yaw))
    this.yaw = yaw
    this.rock = rock
    this.collider.setTranslation({ x, y: this.collider.translation().y, z })
    this.collider.setRotation({
      x: 0,
      y: Math.sin((this.angle + yaw) / 2),
      z: 0,
      w: Math.cos((this.angle + yaw) / 2),
    })
    frame.position.set(x, 0, z)
    frame.rotation.set(rock, yaw, rock * 0.65, 'YXZ')
    frame.updateMatrix()
    const p = this.model.center
    pivot.makeTranslation(-p.x, 0, -p.z).premultiply(frame.matrix)
    for (const part of this.model.parts) {
      // The ambient shadow moves on the ground, independent of chassis roll.
      if (!part.mesh.receiveShadow) {
        transform.makeRotationY(yaw).setPosition(x, 0, z)
        transform.multiply(ground.makeTranslation(-p.x, 0, -p.z)).multiply(part.original)
        part.mesh.setMatrixAt(part.index, transform)
        part.mesh.instanceMatrix.needsUpdate = true
        continue
      }
      transform.multiplyMatrices(pivot, part.original)
      part.mesh.setMatrixAt(part.index, transform)
      part.mesh.instanceMatrix.needsUpdate = true
    }
    return true
  }
  reset() {
    this.motion.clear()
    this.last = 0
    return this.pose(this.model.center.x, this.model.center.z, 0, 0)
  }
  rewind(tick: number) {
    const h = this.samples
    this.motion.clear()
    if (!h || !this.last) return
    const i = Math.min(this.last, Math.max(0, Math.floor(tick)))
    const j = i * 4
    return this.pose(this.model.center.x + h[j], this.model.center.z + h[j + 1], h[j + 2], h[j + 3])
  }
  step(street: Street, tick: number) {
    const m = this.motion
    if (!m.strength && !this.last) return
    const p = this.model.center,
      b = this.body
    let changed = false
    if (m.strength || this.rock) {
      const x = b.x + m.vx / 30,
        z = b.z + m.vz / 30
      const yaw = T.MathUtils.clamp(this.yaw + m.spin / 30, -0.45, 0.45)
      const next = box(x, z, this.angle + yaw)
      const safe = Math.hypot(x - p.x, z - p.z) < 5 && street.clear(b, next, this, m)
      if (!safe) m.vx = m.vz = m.spin = 0
      m.damp()
      const rock = 0.039 * Math.sin((1 - m.strength) * 22) * m.strength ** 3
      changed = !!this.pose(safe ? x : b.x, safe ? z : b.z, safe ? yaw : this.yaw, rock)
    }
    const h = (this.samples ??= new Float32Array(1801 * 4))
    if (!this.last) h.fill(0)
    this.last = tick
    h[tick * 4] = b.x - p.x
    h[tick * 4 + 1] = b.z - p.z
    h[tick * 4 + 2] = this.yaw
    h[tick * 4 + 3] = this.rock
    return changed
  }
}
