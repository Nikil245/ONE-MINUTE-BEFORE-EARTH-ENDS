import * as T from 'three'
import { Particles, seed } from '../loop/Particles'
import type { Timeline } from '../loop/Timeline'
import type { Drive } from './Drive'

const capacity = 256
// One ring for both tyres. Mark segments store their endpoints so that
// adjacent strips meet even when the rendering cadence changes.
export class TyreTrail {
  private ring = Array.from({ length: capacity }, () => ({
    time: -100,
    from: new T.Vector3(),
    to: new T.Vector3(),
  }))
  private last = [new T.Vector3(), new T.Vector3()]
  private point = new T.Vector3()
  private cursor = 0
  private drawing = false
  private previous = -1
  private loop = 0
  private smoke: Particles
  private marks: T.InstancedMesh
  private frame = new T.Object3D()
  private tint = new T.Color()
  constructor(scene: T.Scene) {
    this.smoke = new Particles(scene, 96)
    const mat = new T.MeshBasicMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      blending: T.MultiplyBlending,
      toneMapped: false,
    })
    this.marks = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI / 2), mat, capacity)
    this.marks.frustumCulled = false
    this.marks.count = 0
    this.marks.setColorAt(0, this.tint)
    scene.add(this.marks)
  }
  sample(clock: Timeline, drive: Drive, driving: boolean) {
    const t = clock.elapsed
    if (clock.number !== this.loop || clock.phase !== 'playing' || t < this.previous) {
      if (this.previous >= 0) for (const item of this.ring) item.time = -100
      this.loop = clock.number
      this.cursor = 0
      this.drawing = false
      this.previous = -1
      return
    }
    if (t === this.previous) return
    const active = driving && ((drive.braking && Math.abs(drive.speed) > 4.5) || Math.abs(drive.slip) > 2)
    if (active) {
      const root = drive.car.root
      for (let i = 0; i < 2; i++) {
        const p = this.point
          .set(1.48, 0.031, i ? 0.918 : -0.918)
          .applyQuaternion(root.quaternion)
          .add(root.position)
        const last = this.last[i],
          d = p.distanceTo(last)
        if (this.drawing && t - this.previous < 0.15 && d < 3) {
          if (d < 0.14) continue
          const mark = this.ring[this.cursor++ % capacity]
          mark.from.copy(last)
          mark.to.copy(p)
          mark.time = t
        }
        last.copy(p)
      }
    }
    this.drawing = active
    this.previous = t
  }
  draw(t: number) {
    const m = this.marks,
      f = this.frame
    m.count = 0
    for (let i = 0; i < capacity; i++) {
      const { time, from, to } = this.ring[i],
        age = t - time
      if (age < 0 || age >= 5.5) continue
      const strength = 1 - T.MathUtils.smoothstep(age, 2.5, 5.5)
      f.position.lerpVectors(from, to, 0.5)
      f.rotation.y = Math.atan2(to.x - from.x, to.z - from.z)
      f.scale.set(0.205, 1, from.distanceTo(to) + 0.023)
      f.updateMatrix()
      m.setColorAt(m.count, this.tint.setScalar(1 - 0.52 * strength))
      m.setMatrixAt(m.count++, f.matrix)
      if (age < 1.15 && i % 4 < 2) {
        const u = age / 1.15
        this.smoke.add(
          to.x + age * 0.88,
          to.y + 0.12 + age * (0.57 + 0.44 * seed(i)),
          to.z + 0.33 * age,
          0.57 + 1.9 * u,
          0.52,
          0.51,
          0.48,
          0.42 * (1 - u) ** 2,
          i + age,
        )
      }
    }
    if (m.count) {
      m.instanceMatrix.needsUpdate = true
      m.instanceColor!.needsUpdate = true
    }
    this.smoke.flush()
  }
}
