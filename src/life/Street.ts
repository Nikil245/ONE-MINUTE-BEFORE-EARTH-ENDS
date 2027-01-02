import type { Vector3 } from 'three'
import type { Physics } from '../core/Physics'
import type { Comet } from '../vehicle/Comet'
import type { Simulation, Car } from './Simulation'
import type { Parked } from './Parking'
import { box, depth, overlap, type Box, type Impulse } from './Footprint'

// One collision policy for the 60 Hz controller and the 30 Hz street.
// Walkers never apply an impulse. No collision can change a static prop.
export class Street {
  private landing?: Vector3
  private actual?: Box
  private vx = 0
  private vz = 0
  constructor(
    private life: Simulation,
    private physics: Physics,
    private comet: Comet,
    readonly parking: Parked[],
    private refresh: () => void,
  ) {}
  reset() {
    this.landing = this.actual = undefined
    this.vx = this.vz = 0
    for (const w of this.life.people) w.contact.stumble = false
    for (const c of this.life.cars) c.motion.clear()
    for (const p of this.parking) if (p.reset()) this.refresh()
  }
  reserve(point?: Vector3) {
    this.landing = point?.clone()
  }
  private parkedPlayer = box(0, 0, 0)
  private playerCar() {
    const r = this.comet.root
    if (!this.life.onFoot && this.actual) return this.actual
    const b = this.parkedPlayer
    b.x = r.position.x
    b.z = r.position.z
    b.dx = Math.cos(r.rotation.y)
    b.dz = -Math.sin(r.rotation.y)
    return b
  }
  door(p: Vector3, yaw: number, side: number) {
    const area = box(p.x - 0.23 * side * Math.sin(yaw), p.z - 0.23 * side * Math.cos(yaw), yaw)
    for (let i = 0; i < this.life.carCount; i++)
      if (overlap(area, this.life.cars[i], 1.02, 0.83) > 0) return false
    return !this.human(area, 1.37, 1.22)
  }
  walk(p: Vector3, move: { x: number; z: number }, slide = false) {
    for (let i = 0; i < this.life.carCount; i++) {
      const b = this.life.cars[i]
      const x = p.x + move.x,
        z = p.z + move.z
      const d = depth(b, x, z, 2.66, 1.415)
      if (d <= 0 || d <= depth(b, p.x, p.z, 2.66, 1.415)) continue
      const forward = (p.x - b.x) * b.dx + (p.z - b.z) * b.dz
      const side = (p.z - b.z) * b.dx - (p.x - b.x) * b.dz
      const end = 2.66 - Math.abs(forward) < 1.415 - Math.abs(side)
      const nx = end ? b.dx : -b.dz,
        nz = end ? b.dz : b.dx
      const dot = move.x * nx + move.z * nz
      if (dot * (end ? forward : side) >= 0) continue
      move.x -= nx * dot
      move.z -= nz * dot
      // At the nose, redirect a sprint toward the nearer corner. Do this
      // before the character sweep so the sidestep also respects walls.
      if (slide && end && Math.abs(side) > 0.16) {
        const shift = Math.sign(side) * Math.abs(dot) * 0.72
        move.x -= b.dz * shift
        move.z += b.dx * shift
      } else if (
        slide &&
        !end &&
        Math.abs(forward) > 0.15 &&
        Math.abs(dot) > 0.8 * Math.hypot(move.x, move.z)
      ) {
        const shift = Math.sign(forward) * Math.abs(dot) * 0.55
        move.x += b.dx * shift
        move.z += b.dz * shift
      }
    }
  }
  private human(b: Box, l: number, w: number, react = false) {
    const sim = this.life
    for (let i = 0; i < sim.count + 3; i++) {
      const actor = i < sim.count ? sim.people[i] : sim.family?.group[i - sim.count]
      if (!actor || actor.p.y < -1 || depth(b, actor.p.x, actor.p.z, l, w) <= 0) continue
      if (react) actor.contact.stumble = true
      return true
    }
    return false
  }
  // Sample the leading corners at most 5 cm apart, including angular travel.
  // Rapier CCD handles the buildings, gates, kerbs and waterfront independently.
  sweep(p: Vector3, yaw: number, v: Vector3, rate: number, dt: number) {
    const old = box(p.x, p.z, yaw)
    const speed = Math.hypot(v.x, v.z)
    const n = Math.max(1, Math.ceil(((speed + 2.6 * Math.abs(rate)) * dt) / 0.05))
    for (let i = 1; i <= n; i++) {
      const t = (i * dt) / n
      const b = box(p.x + v.x * t, p.z + v.z * t, yaw + rate * t)
      let stop = false
      for (const a of this.parking) {
        const d = overlap(b, a.body, 2.35, 1.035, 2.24, 0.92)
        if (d > 0 && d > overlap(old, a.body, 2.35, 1.035, 2.24, 0.92)) {
          a.motion.strike(a.body, b, v.x, v.z)
          stop = true
          break
        }
      }
      for (let j = 0; j < this.life.carCount && !stop; j++) {
        const car = this.life.cars[j]
        const d = overlap(b, car, 2.36, 1.04)
        if (d > 0 && d > overlap(old, car, 2.36, 1.04)) {
          car.motion.strike(car, b, v.x - car.dx * car.track.speed, v.z - car.dz * car.track.speed)
          stop = true
        }
      }
      if (!stop) {
        // Always allow moving away from a close contact.
        for (let j = 0; j < this.life.count + 3; j++) {
          const w = j < this.life.count ? this.life.people[j] : this.life.family?.group[j - this.life.count]
          if (!w || w.p.y < -1) continue
          const d = depth(b, w.p.x, w.p.z, 2.76, 1.45)
          if (d > 0 && d > depth(old, w.p.x, w.p.z, 2.76, 1.45)) {
            if (speed > 0.65) w.contact.stumble = true
            stop = true
          }
        }
      }
      if (stop) return (i - 1) / n
    }
    return 1
  }
  sync(p: Vector3, yaw: number, speed = 0) {
    this.actual = box(p.x, p.z, yaw)
    this.vx = -speed * this.actual.dx
    this.vz = -speed * this.actual.dz
  }
  // Stop advancing the walk cycle toward the projected tyre path while
  // the sidestep is active. Otherwise a crossing gait can cancel the dodge.
  approaching(p: Vector3) {
    const b = this.actual
    if (!b || this.life.onFoot) return false
    const speed = Math.hypot(this.vx, this.vz)
    if (speed < 2) return false
    const x = p.x - b.x,
      z = p.z - b.z
    const ahead = (x * this.vx + z * this.vz) / speed
    return ahead > -2.5 && ahead < 3 + speed * 0.76 && Math.abs(x * this.vz - z * this.vx) < 2.35 * speed
  }
  // Look down the Comet's projected path before entering a junction.
  // Cars already in the swept corridor finish clearing the crossing.
  crossingGap(car: Car) {
    const p = this.actual
    const v = Math.hypot(this.vx, this.vz)
    if (!p || this.life.onFoot || v < 5) return Infinity
    const u = this.vx / v,
      w = this.vz / v,
      x = car.x - p.x,
      z = car.z - p.z
    const ahead = x * u + z * w
    const side = z * u - x * w
    const closing = car.dx * w - car.dz * u
    if (
      ahead < 0 ||
      ahead > v * (2.35 + Math.min(1.25, car.track.speed / 5)) + 4 ||
      side * closing <= 0 ||
      Math.abs(closing) < 0.52 ||
      Math.abs(side) < 3.4
    )
      return Infinity
    const gap = (Math.abs(side) - 4.34) / Math.abs(closing)
    return gap < car.track.speed * 2.45 + 5 ? gap : Infinity
  }
  tick(i: number) {
    for (const p of this.parking) if (p.step(this, i)) this.refresh()
  }
  rewind(t: number) {
    for (const p of this.parking) if (p.rewind(t)) this.refresh()
  }
  // A candidate is rejected as a whole, including yaw. Adjacent cars
  // receive a damped impulse only after checking their own next step.
  clear(old: Box, b: Box, self: Parked | Car, m: Impulse) {
    const parked = 'collider' in self
    const l = parked ? 2.24 : 2.285,
      w = parked ? 0.92 : 1.055
    const player = this.playerCar()
    const blocked = (other: Box, bl: number, bw: number) => {
      const d = overlap(b, other, l, w, bl, bw)
      return d > 0 && d >= overlap(old, other, l, w, bl, bw) - 1e-6
    }
    if (blocked(player, 2.35, 1.035)) return false
    const foot = this.physics.feet
    if (
      this.life.onFoot &&
      foot.y > -0.5 &&
      foot.y < 1.5 &&
      depth(b, foot.x, foot.z, l + 0.36, w + 0.36) > 0
    )
      return false
    if (this.landing && depth(b, this.landing.x, this.landing.z, l + 0.75, w + 0.75) > 0) return false
    if (this.human(b, l + 0.37, w + 0.365, true)) return false
    // For a large correction, also test intermediate footprints. Use
    // bounded arc samples so a rotating corner cannot cut across a person.
    const travel = Math.hypot(b.x - old.x, b.z - old.z)
    const turn = Math.atan2(old.dz * b.dx - old.dx * b.dz, old.dx * b.dx + old.dz * b.dz)
    const count = Math.ceil((travel + 2.5 * Math.abs(turn)) / 0.32)
    for (let i = 1; i < count; i++) {
      const u = i / count
      const mid = box(
        old.x + (b.x - old.x) * u,
        old.z + (b.z - old.z) * u,
        Math.atan2(-old.dz, old.dx) + turn * u,
      )
      if (this.human(mid, l + 0.37, w + 0.365)) return false
      if (
        this.life.onFoot &&
        foot.y > -0.5 &&
        foot.y < 1.5 &&
        depth(mid, foot.x, foot.z, l + 0.36, w + 0.36) > 0
      )
        return false
      if (this.landing && depth(mid, this.landing.x, this.landing.z, l + 0.75, w + 0.75) > 0) return false
    }
    for (const p of this.parking)
      if (self !== p && blocked(p.body, 2.24, 0.92)) {
        p.motion.strike(p.body, b, m.vx, m.vz, 1520)
        return false
      }
    for (let i = 0; i < this.life.carCount; i++) {
      const c = this.life.cars[i]
      if (c !== self && blocked(c, 2.285, 1.055)) {
        c.motion.strike(c, b, m.vx, m.vz, 1520)
        return false
      }
    }
    return this.physics.streetClear(old.x, old.z, b.x, b.z, Math.atan2(-b.dz, b.dx))
  }
  safePoint(x: number, z: number, fromX: number, fromZ: number) {
    if (this.landing && (x - this.landing.x) ** 2 + (z - this.landing.z) ** 2 < 0.69 ** 2) return false
    if (depth(this.playerCar(), x, z, 2.735, 1.425) > 0) return false
    for (let i = 0; i < this.life.carCount; i++)
      if (depth(this.life.cars[i], x, z, 2.63, 1.39) > 0) return false
    for (const p of this.parking) if (depth(p.body, x, z, 2.57, 1.26) > 0) return false
    return this.physics.streetClear(fromX, fromZ, x, z)
  }
}
