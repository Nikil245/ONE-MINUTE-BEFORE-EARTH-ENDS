import * as T from 'three'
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
  sample(t: number, c: T.PerspectiveCamera, level: number, smoke: Particles, fire: Particles) {
    const slide = 0.025 + 2.27 * s(t, 0, 0.4)
    this.doors.forEach((door, i) =>
      door.position.set(this.origin.x + (i ? slide : -slide), 0.64, this.origin.z),
    )
    this.hull.visible = t >= 0.4 && t < 4.3
    if (t < 0) return
    c.fov = 56
    c.updateProjectionMatrix()
    const dt = t - 4.3
    const u = Math.min(1, (Math.max(0, t - 0.4) / 3.9) ** 2.12)
    const p = this.track.getPoint(u, this.hull.position)
    p.y -= 5.1 * (1 - s(t, 0.4, 1.05))
    const dir = this.direction
      .copy(this.track.v1)
      .sub(this.origin)
      .lerp(this.point.subVectors(this.track.v2, this.track.v1), u)
      .normalize()
    this.hull.quaternion.setFromUnitVectors(up, dir)
    for (let i = 0; i < 48 * level; i++) {
      const f = i / (48 * level)
      const pos = this.track.getPoint(u * f, this.point)
      const a = seed(i) * 6.28
      const d = (1 - f) * 2.2
      smoke.add(
        pos.x + d * Math.sin(a),
        pos.y - 4,
        pos.z + d * Math.cos(a),
        3 + 9 * (1 - f),
        0.8,
        0.69,
        0.59,
        0.6 * s(t, 0.4, 0.82) * (1 - s(dt, 0, 1.48)),
        a + t * 0.2,
      )
    }
    if (dt < 0) {
      if (t >= 0.4)
        for (let j = 0; j < 12; j++) {
          const v = this.point.copy(p).addScaledVector(dir, -4 - j * 0.52)
          fire.add(v.x, v.y, v.z, 4 + j * 0.18, 8, 3.7 - j * 0.25, 1.2 - j * 0.1, 1 - j / 12)
        }
    } else {
      fire.add(p.x, p.y, p.z, 133 + dt * 68, 12, 4, 1.12, 1 - s(dt, 0.06, 0.83))
      for (let j = 0; j < 85 * level; j++) {
        const a = j * 2.4,
          rad = dt * (17 + seed(j) * 60)
        const x = p.x + Math.sin(a) * rad,
          y = p.y + Math.cos(a) * rad - 12 * dt * dt,
          z = p.z + (seed(j + 8) - 0.5) * rad
        const fade = 1 - s(dt, 0.3, 1.31 + seed(j + 5) * 1.21)
        fire.add(x, y, z, 3 + seed(j + 2) * 10, 8, 2.9, 0.36, fade)
        smoke.add(x, y, z, 3 + dt * 5, 2.1, 0.41, 0.03, 0.45 * fade, a + dt)
        if (j % 3 === 0)
          for (let i = 1; i <= 6; i++) {
            const length = i * dt * 1.54
            fire.add(
              x - length * Math.sin(a),
              y - length * Math.cos(a),
              z,
              6 - i * 0.78,
              6,
              1.21,
              0.042,
              fade,
            )
          }
      }
    }
    // Launch close-up, then follow the arc from over the bay.
    if (t < 2) {
      c.position.set(-94, 7 + t * 6, -39)
      this.target.copy(p)
      this.target.y = Math.max(4, p.y)
    } else if (t < 6.45) {
      const open = s(t, 2.28, 4.16)
      c.position.set(p.x - 42 - 124 * open, p.y + 7 - 19 * open, p.z + 15 + 74 * open)
      this.target.copy(p).lerp(this.track.v2, 0.35 * open)
    } else {
      c.position.set(0.6, 35 - (t - 6.45) * 6, 57)
      this.target.set(0, 13, -60)
    }
    c.lookAt(this.target)
  }
}
