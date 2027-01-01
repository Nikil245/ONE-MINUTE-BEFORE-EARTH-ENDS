import { MathUtils, type Vector3 } from 'three'
import type { Car } from './Simulation'
import type { Walker } from './Walks'

const { clamp, lerp } = MathUtils
// Additional world-space motion, independent of path progress. The compact
// history also preserves the stagger and spring envelope through a reversal.
export class Contact {
  x = 0
  z = 0
  hit = 0
  yaw = 0
  stumble = false
  blocked = 0
  passing = 0
  private history = new Float32Array(1801 * 6)
  reset() {
    this.history.fill(0)
    this.read(0)
    this.stumble = false
  }
  write(i: number) {
    const j = 6 * i
    this.history[j] = this.x
    this.history[j + 1] = this.z
    this.history[j + 2] = this.hit
    this.history[j + 3] = this.blocked
    this.history[j + 4] = this.passing
    this.history[j + 5] = this.yaw
  }
  read(tick: number) {
    const i = Math.min(1799, Math.floor(Math.max(0, tick)))
    const a = Math.max(0, tick) - i
    const h = this.history,
      j = 6 * i
    this.x = lerp(h[j], h[j + 6], a)
    this.z = lerp(h[j + 1], h[j + 7], a)
    this.hit = lerp(h[j + 2], h[j + 8], a)
    this.blocked = lerp(h[j + 3], h[j + 9], a)
    this.yaw = lerp(h[j + 5], h[j + 11], a)
    this.passing = h[j + (a === 1 ? 10 : 4)]
  }
  relax(limit: number) {
    const n = Math.hypot(this.x, this.z)
    const amount = Math.min(n * 0.12, limit / 30)
    if (n > 0) {
      this.x -= (this.x * amount) / n
      this.z -= (this.z * amount) / n
    }
    this.hit = this.stumble && this.hit < 0.2 ? 1 : Math.max(0, this.hit - 1 / 30)
    this.stumble = false
  }
  // Resolve a point against an expanded, oriented footprint. Anticipation
  // steers across the direction of travel before the leading edge arrives.
  avoid(
    x: number,
    z: number,
    dx: number,
    dz: number,
    length: number,
    width: number,
    speed: number,
    margin: number,
  ) {
    const forward = x * dx + z * dz,
      side = z * dx - x * dz
    const a = length - Math.abs(forward),
      b = width - Math.abs(side)
    if (b < -margin || a < -margin - Math.abs(speed) * 0.52) return
    const closing = forward * speed > 0
    const touch = a > 0 && b > 0
    if (touch) this.hit = this.hit <= 0 ? 1 : Math.max(0.08, this.hit)
    const lateral = (closing && Math.abs(speed) > 1.5) || b < a
    const depth = lateral ? b : a
    const range = clamp((a + margin + (closing ? Math.abs(speed) * 0.52 : 0)) / margin, 0, 1)
    const correction = touch ? depth + 0.01 : Math.min(0.115, Math.max(0, depth + margin) * 0.14) * range
    if (lateral) {
      const offset = correction * (side >= 0 ? 1 : -1)
      this.x -= offset * dz
      this.z += offset * dx
    } else {
      const offset = correction * (forward >= 0 ? 1 : -1)
      this.x += offset * dx
      this.z += offset * dz
    }
  }
}

type Root = { position: Vector3; rotation: { y: number } }
export class Obstacles {
  private lastX = 0
  private lastZ = 0
  private lastPX = 0
  private lastPZ = 0
  private dx = 1
  private dz = 0
  private speed = 0
  private px = 0
  private pz = 0
  private pace = 0
  constructor(
    private root: Root,
    private feet: Vector3,
  ) {}
  sample(first: boolean) {
    const { position: p, rotation: r } = this.root
    this.dx = Math.cos(r.y)
    this.dz = -Math.sin(r.y)
    this.speed = first
      ? 0
      : clamp(30 * ((p.x - this.lastX) * this.dx + (p.z - this.lastZ) * this.dz), -24, 24)
    this.lastX = p.x
    this.lastZ = p.z
    const x = this.feet.x - this.lastPX,
      z = this.feet.z - this.lastPZ
    const d = Math.hypot(x, z)
    this.pace = first || d > 1 ? 0 : d * 30
    if (d > 0) {
      this.px = x / d
      this.pz = z / d
    }
    this.lastPX = this.feet.x
    this.lastPZ = this.feet.z
  }
  person(
    w: Pick<Walker, 'p' | 'yaw'> & { sit?: number; track: { speed: number } },
    c: Contact,
    cars: Car[],
    onFoot: boolean,
    count = cars.length,
  ) {
    const { p } = w
    if ((w.sit ?? 0) > 0.5) return
    const x = p.x,
      z = p.z
    if (onFoot && Math.abs(p.y - this.feet.y) < 1.15) {
      const rx = x - this.feet.x,
        rz = z - this.feet.z
      const d = Math.hypot(rx, rz)
      if (d < 2.7 && w.track.speed > 0.3) {
        const dx = Math.sin(w.yaw),
          dz = Math.cos(w.yaw)
        const along = -rx * dx - rz * dz,
          side = rz * dx - rx * dz
        if (along > 0 && Math.abs(side) < 0.89) {
          const step = (side < 0 ? -1 : 1) * Math.min(0.135, (0.89 - Math.abs(side)) * 0.26)
          c.x -= dz * step
          c.z += dx * step
        }
      }
      if (d < 0.63 && c.hit <= 0) c.hit = 1
      if (d < 0.99) {
        const force = Math.max(0.645 - d, (0.99 - d) * 0.15)
        c.x += d ? (rx / d) * force : force
        if (d) c.z += (rz / d) * force
      } else if (this.pace > 1 && d < 4) {
        c.avoid(rx, rz, this.px, this.pz, 0.46, 0.63, this.pace, 0.31)
      }
    }
    const root = this.root.position
    c.avoid(x - root.x, z - root.z, this.dx, this.dz, 2.78, 1.47, this.speed, 0.46)
    for (let i = 0; i < count; i++) {
      const car = cars[i]
      const rx = x - car.x,
        rz = z - car.z
      if (Math.abs(rx) > 11 || Math.abs(rz) > 11) continue
      c.avoid(rx, rz, car.dx, car.dz, 2.68, 1.45, car.track.speed, 0.26)
    }
  }
  // Separating axes of the two cars. A glancing hit moves the sedan
  // sideways. A rear impact pushes it forward and briefly applies brakes.
  vehicle(car: Car) {
    const c = car.contact
    const x = car.x - this.lastX,
      z = car.z - this.lastZ
    if (Math.abs(x) > 6 || Math.abs(z) > 6) return
    let depth = Infinity,
      nx = 0,
      nz = 0
    for (let i = 0; i < 4; i++) {
      const a = i < 2 ? car.dx : this.dx,
        b = i < 2 ? car.dz : this.dz
      const u = i % 2 ? -b : a,
        v = i % 2 ? a : b
      const d = x * u + z * v
      const overlap =
        2.3 * (Math.abs(car.dx * u + car.dz * v) + Math.abs(this.dx * u + this.dz * v)) +
        1.04 * (Math.abs(car.dx * v - car.dz * u) + Math.abs(this.dx * v - this.dz * u)) -
        Math.abs(d)
      if (overlap <= 0) return
      if (overlap < depth) {
        depth = overlap
        nx = d < 0 ? -u : u
        nz = d < 0 ? -v : v
      }
    }
    c.hit = c.hit <= 0 ? 1 : Math.max(0.08, c.hit)
    // A sustained push must not tow a stopped car down the entire
    // road. Once compressed, divert longitudinal contact to the flank.
    if (Math.hypot(c.x, c.z) > 1.15 && Math.abs(nx * this.dx + nz * this.dz) > 0.8) {
      const side = z * this.dx - x * this.dz
      const offset = (side < 0 ? -1 : 1) * 0.165
      c.x -= this.dz * offset
      c.z += this.dx * offset
    }
    c.x += nx * (depth + 0.04)
    c.z += nz * (depth + 0.04)
  }
}
