import * as T from 'three'
import { contactTime } from './Interception'
import { intercept, type Asteroid } from './Asteroid'
import { detonate } from './Detonation'
import { seed, type Particles } from './Particles'
const { smoothstep: s } = T.MathUtils
const up = new T.Vector3(0, 1, 0)
export class Interceptor {
  private doors: T.Mesh[] = []
  private hull = new T.Group()
  private direction = new T.Vector3()
  private origin = new T.Vector3(-99.06, 0, -47.717)
  private track = new T.QuadraticBezierCurve3(
    this.origin,
    new T.Vector3(-99.06, 165, -47.717),
    new T.Vector3(-19, 146, -235),
  )
  private point = new T.Vector3()
  readonly nose = new T.Vector3()
  readonly exhaust = new T.Vector3()
  private target = new T.Vector3()
  constructor(scene: T.Scene) {
    for (const side of [-1, 1]) {
      const shape = new T.Shape()
      shape.absarc(0, 0, 3.55, -Math.PI / 2, Math.PI / 2, false)
      shape.closePath()
      const slab = new T.ExtrudeGeometry(shape, { depth: 0.18, bevelSize: 0.035, bevelThickness: 0.025 })
      const door = new T.Mesh(
        slab,
        new T.MeshStandardMaterial({ color: 0x848673, metalness: 0.61, roughness: 0.44 }),
      )
      door.rotation.set(-Math.PI / 2, 0, side < 0 ? Math.PI : 0)
      for (let i = -2; i <= 2; i++) {
        const rail = new T.Mesh(
          new T.BoxGeometry(2.28, 0.11, 0.07),
          new T.MeshStandardMaterial({ color: 0x454842 }),
        )
        rail.position.set(1.39, i * 0.95, 0.22)
        door.add(rail)
      }
      this.doors.push(door)
      door.position.set(this.origin.x + side * 0.025, 0.64, this.origin.z)
      scene.add(door)
    }
    const cylinder = (top: number, bottom: number, y: number, height: number, color: number) => {
      const m = new T.Mesh(
        new T.CylinderGeometry(top, bottom, height, 24),
        new T.MeshStandardMaterial({ color, metalness: 0.36, roughness: 0.34 }),
      )
      m.position.y = y
      this.hull.add(m)
    }
    cylinder(0.53, 0.53, 0, 6.5, 0xebe6d7)
    for (const y of [-2.4, -1.92, 1.78, 2.58]) cylinder(0.545, 0.545, y, 0.065, 0x4e5456)
    cylinder(0.04, 0.53, 4.18, 1.9, 0x953320)
    cylinder(0.57, 0.57, -2.8, 0.61, 0x342f36)
    cylinder(0.54, 0.54, 2.13, 0.45, 0xe84320)
    cylinder(0.33, 0.47, -3.56, 0.68, 0x4b4748)
    for (let j = 0; j < 4; j++) {
      const fin = new T.Mesh(
        new T.BoxGeometry(0.085, 1.78, 0.92),
        new T.MeshStandardMaterial({ color: 0x973327 }),
      )
      const a = (j * Math.PI) / 2
      fin.position.set(0.73 * Math.sin(a), -2.46, 0.73 * Math.cos(a))
      fin.rotation.set(-0.39, a, 0, 'YXZ')
      this.hull.add(fin)
    }
    this.hull.visible = false
    scene.add(this.hull)
  }
  aim(rock: Asteroid, launch: number) {
    this.track.v2.copy(rock.target(launch, this.track.v1))
  }
  sample(
    t: number,
    c: T.PerspectiveCamera,
    level: number,
    smoke: Particles,
    fire: Particles,
    gain: number,
  ) {
    const slide = 0.025 + 3.55 * s(t, 0, 0.51)
    this.doors.forEach((door, i) => (door.position.x = this.origin.x + (i ? slide : -slide)))
    this.hull.visible = t >= 0.42 && t <= contactTime + 0.04
    if (t < 0) return
    const hit = this.track.v2
    // Ease into slow motion over the last 0.8 seconds. The curve tracks the
    // actual tip, not the centre of the interceptor.
    const remaining = Math.max(0, contactTime - t)
    const slowed = remaining < 0.8 ? 0.16 * remaining + 0.525 * remaining * remaining : remaining - 0.336
    const u = Math.max(0, 1 - slowed / (contactTime - 0.336 - 0.42)) ** 2
    const nose = this.track.getPoint(u, this.nose)
    const dir = this.direction
      .copy(this.track.v1)
      .sub(this.origin)
      .lerp(this.point.subVectors(hit, this.track.v1), u)
      .normalize()
    this.hull.position.copy(nose).addScaledVector(dir, -5.13)
    this.hull.quaternion.setFromUnitVectors(up, dir)
    this.exhaust.copy(nose).addScaledVector(dir, -9.04)
    const fade = 1 - s(t, contactTime, 7.1)
    if (fade && t > 0.36) {
      for (let i = 0; i < level * 32; i++) {
        const a = i * 2.4,
          f = seed(i),
          age = Math.max(0, t - 0.39 - f * 0.41)
        const r = (1.6 + f * 9) * s(age, 0, 0.72)
        smoke.add(
          this.origin.x + Math.cos(a) * r,
          0.94 + age * (1 + seed(i + 33) * 3),
          this.origin.z + Math.sin(a) * r,
          (3 + f * 8) * s(age, 0, 0.4),
          0.83 + gain * (1 - s(age, 0.1, 0.75)),
          0.71,
          0.58,
          0.79 * (1 - s(age, 0.53, 3.8)),
          a + age * 0.68,
        )
      }
      for (let i = 0; i < level * 70; i++) {
        const f = i / (level * 70)
        const v = this.track.getPoint(Math.max(0, u - 0.03) * f, this.point)
        const a = i * 2.4,
          d = (1 - f) * 2.1
        smoke.add(
          v.x + d * Math.sin(a),
          v.y - 3.5 * (1 - f),
          v.z + d * Math.cos(a),
          2.2 + 10 * (1 - f),
          0.79,
          0.65,
          0.53,
          0.48 * fade * s(t, 0.68, 1.23),
          a + t * 0.15,
        )
      }
      if (t < contactTime + 0.04) {
        const intensity = s(t, 0.7, 1.1) * gain
        for (let j = 0; j < 23; j++) {
          const v = this.point.copy(this.exhaust).addScaledVector(dir, -j * 0.55)
          const h = 1 - j / 23
          fire.add(
            v.x,
            v.y,
            v.z,
            1.5 + j * 0.18,
            10,
            1.24 + 4 * h * h,
            0.28 + 2 * h ** 4,
            h * intensity * s(v.y, 0.95, 2.5),
          )
        }
        const p = this.exhaust
        fire.add(p.x, p.y, p.z, 9, 5, 1.6, 0.26, 0.42 * intensity * s(p.y, 1.4, 4))
        // Keep the ignition glow above the pad. A single large upright
        // sprite would intersect the concrete and cut a line through the flame.
        const ignition = gain * s(t, 0.38, 0.57) * (1 - s(t, 0.9, 1.68))
        for (let i = 0; i < 15; i++) {
          const a = i * 2.4,
            d = 0.36 + 0.16 * i
          fire.add(
            this.origin.x + d * Math.cos(a),
            1.64 + 0.5 * seed(i),
            this.origin.z + d * Math.sin(a),
            3.3,
            8,
            2.6,
            0.42,
            ignition * (0.72 + 0.28 * Math.sin(i + t * 24)),
          )
        }
      }
    }
    detonate(t, hit, level, smoke, fire, gain)
    const camera = c.position
    if (t < 2) {
      c.fov = 64
      camera.set(-93.5 - t, 11.5 + t * 1.2, -43.65 + 4.5 * s(t, 0, 1.55))
      this.target.copy(this.hull.position)
      this.target.y = Math.max(2.3, this.target.y + 0.55)
    } else if (t < 4.59) {
      const w = s(t, 2, 4.59)
      c.fov = 60 - 6 * w
      camera.copy(nose).addScaledVector(dir, -20 - 7 * w)
      camera.x -= 7 + 10 * w
      camera.y += 5 + 4 * w
      this.target.copy(nose).lerp(intercept, 0.075 + 0.28 * w)
    } else if (t < 8) {
      const slow = s(t, 4.59, 5.9),
        open = s(t, 5.92, 8.12)
      camera.set(-102 + slow * 8 - open * 70, 161 - 18 * slow + 35 * open, -162 - 14 * slow + 131 * open)
      this.target.copy(intercept).lerp(hit, 0.72 - 0.39 * slow - 0.33 * open)
      c.fov = 49 - 10 * slow + 24 * open
    } else {
      const w = s(t, 7.69, 10.7)
      camera.set(41 - 21 * w, 57 - 23 * w, 17 + 21 * w)
      this.target.set(-10, 123 - 77 * w, -184)
      c.fov = 59
    }
    c.lookAt(this.target)
    c.updateProjectionMatrix()
  }
}
