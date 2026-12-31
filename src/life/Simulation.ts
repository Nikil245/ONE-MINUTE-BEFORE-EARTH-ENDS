import { MathUtils, type Vector3 } from 'three'
import { fleet, Lane, light, population } from './Lanes'
import { Walker } from './Walks'
import type { Timeline } from '../loop/Timeline'
import type { Preset } from '../config'
import type { Comet } from '../vehicle/Comet'

const hz = 30
const lead = 8 * hz
const { lerp, clamp, smoothstep } = MathUtils

// Record only scalar path coordinates. A rewind does no pathfinding and
// reproduces the actual stops made for this player, including wheel phase.
class Track {
  private samples = new Float32Array(3 * (lead + 60 * hz + 1))
  distance = 0
  speed = 0
  protected phase = 0
  write(i: number) {
    i += lead
    this.samples[3 * i] = this.distance
    this.samples[3 * i + 1] = this.speed
    this.samples[3 * i + 2] = this.phase
  }
  read(tick: number) {
    tick += lead
    const i = Math.min(lead + 60 * hz - 1, Math.floor(tick))
    const a = tick - i
    this.distance = lerp(this.samples[3 * i], this.samples[3 * i + 3], a)
    this.speed = lerp(this.samples[3 * i + 1], this.samples[3 * i + 4], a)
    this.phase = lerp(this.samples[3 * i + 2], this.samples[3 * i + 5], a)
  }
  move(target: number, accel: number, brake: number) {
    this.speed += clamp(target - this.speed, -brake / hz, accel / hz)
    this.distance += this.speed / hz
  }
}
// The third sample channel carries metres of lateral motion for cars
// or the running stride count for pedestrians.
class Gait extends Track {
  get stride() {
    return this.phase
  }
  set stride(value: number) {
    this.phase = value
  }
}
class DrivePath extends Track {
  get clearance() {
    return this.phase
  }
  set clearance(value: number) {
    this.phase = value
  }
}
export class Car extends Lane {
  readonly track = new DrivePath()
  readonly origin: number
  readonly cruise: number
  readonly abandon: boolean
  parked = false
  brake = false
  constructor(
    readonly id: number,
    [road, dir, side, start]: number[],
  ) {
    super(road, dir)
    this.origin = side * this.side + start
    this.cruise = 7.8 + ((id * 7) % 11) * 0.29
    this.abandon = road === 130 && dir === 1
  }
  crossingDistance(w: Walker) {
    const d = w.crossings.get(this.road * this.direction)
    if (d === undefined) return Infinity
    return MathUtils.euclideanModulo(d - this.origin - this.track.distance + 4, 4 * this.side) - 4
  }
  place(t: number) {
    this.sample(this.origin + this.track.distance)
    this.x += this.dz * this.track.clearance
    this.z -= this.dx * this.track.clearance
    this.parked = this.abandon && t >= 40 && this.track.speed < 0.08 && !this.bend && this.stop > 2
    this.brake = this.track.speed < this.cruise - 0.4
  }
}

export class Simulation {
  readonly cars = fleet.map((row, id) => new Car(id, row))
  readonly people = Array.from({ length: 40 }, (_, i) => Object.assign(new Walker(i), { track: new Gait() }))
  carCount = 0
  count = 0
  time = 0
  private last = 0
  private loop = 0
  constructor(
    private feet: Vector3,
    private comet: Comet,
  ) {
    for (const car of this.cars) {
      car.track.speed = car.cruise
      car.place(0)
      if (car.horizontal && car.stop >= 0) car.track.speed = Math.min(car.cruise, Math.sqrt(car.stop * 10))
      car.track.write(-lead)
    }
    for (const person of this.people) {
      for (const car of this.cars) person.mapLane(car)
      person.sample(0, 0)
      person.track.speed = person.target(0)
      person.track.write(-lead)
    }
    // The descent and a skip land on the very same simulation frame.
    this.place(-lead)
    for (let i = 1 - lead; i <= 0; i++) this.step(i)
  }
  private place(tick: number) {
    const t = tick / hz
    for (const car of this.cars) {
      car.track.read(tick)
      car.place(t)
    }
    for (const person of this.people) {
      person.track.read(tick)
      person.sample(person.track.distance, t)
    }
  }
  private drive(car: Car, t: number) {
    const { x, z, dx, dz, stop, track } = car
    const rush = smoothstep(t, 40, 44)
    let target = car.bend ? 6.2 : car.cruise + 4.6 * rush
    const signal = light(t, car.horizontal)
    const limit = (gap: number) => Math.sqrt(2 * 6 * Math.max(0, gap - 0.03))
    if (!car.bend && stop >= -0.1 && signal !== 2 && (signal === 0 || track.speed <= limit(stop) + 0.6))
      target = Math.min(target, limit(stop))
    // The outside coastal ring is separate from both timed routes. Coast
    // to rest on its straight sections only, leaving the intersections open.
    if (car.abandon && t >= 40 && !car.bend && stop > 2 && stop < 28 && track.speed ** 2 / 12 < stop - 2)
      target = 0
    const yieldTo = (ox: number, oz: number, margin: number, width: number) => {
      const rx = ox - x,
        rz = oz - z
      if (Math.abs(rx) > 27 || Math.abs(rz) > 27) return
      const ahead = rx * dx + rz * dz
      if (ahead > 0 && Math.abs(rx * dz - rz * dx) < width) target = Math.min(target, limit(ahead - margin))
    }
    if (this.feet.y > -1) yieldTo(this.feet.x, this.feet.z, 3.6, 1.76)
    const root = this.comet.root
    const a = root.rotation.y
    const dot = Math.abs(dx * Math.cos(a) - dz * Math.sin(a))
    const across = Math.sqrt(Math.max(0, 1 - dot * dot))
    // Ease towards the left edge of the lane when the Comet is on
    // the centre line. Leave at least 2.35 m to the kerbside stalls.
    const rx = root.position.x - x,
      rz = root.position.z - z
    const lateral = rz * dx - rx * dz - track.clearance
    const separation = Math.abs(rx * dx + rz * dz)
    const space = smoothstep(lateral, 0.2, 1.1) * (1 - smoothstep(lateral, 2, 2.55))
    const shift = 0.65 * space * (1 - smoothstep(separation, 6, 24)) * (1 - smoothstep(across, 0.08, 0.6))
    const rate = Math.min(1.15, track.speed * 0.17) / hz
    track.clearance += clamp(shift - track.clearance, -rate, rate)
    yieldTo(root.position.x, root.position.z, 2.9 + 2.35 * dot + across, 1.21 + dot + 2.35 * across)
    for (const other of this.cars) {
      if (other === car || car.road !== other.road || car.direction !== other.direction) continue
      const gap = MathUtils.euclideanModulo(
        other.origin + other.track.distance - car.origin - track.distance,
        4 * car.side,
      )
      target = Math.min(target, limit(gap - 6.4))
    }
    for (const w of this.people)
      if (w.crossing) {
        const d = car.crossingDistance(w)
        if (d > 0) target = Math.min(target, limit(d - 3.5))
      }
    track.move(target, 3.5, 8)
    if (target === 0 && track.speed < 0.2) track.speed = 0
  }
  private step(i: number) {
    const t = (i - 1) / hz
    for (const car of this.cars) {
      this.drive(car, t)
      car.track.write(i)
    }
    for (const w of this.people) {
      const { track, p } = w
      let target = w.target(t)
      let hold = w.waiting
      if (target > 0) {
        const dx = Math.sin(w.yaw),
          dz = Math.cos(w.yaw)
        for (const other of this.people) {
          if (w === other) continue
          const x = other.p.x - p.x,
            z = other.p.z - p.z
          if (x * x + z * z > 4) continue
          const gap = dx * x + dz * z
          if (gap > 0 && Math.abs(dx * z - dz * x) < 0.61)
            target = Math.min(target, Math.max(0, (gap - 0.78) * 3))
        }
        if (w.approach >= -0.02 && w.approach < 2.5) {
          for (const car of this.cars) {
            const d = car.crossingDistance(w)
            if (d > -3.25 && d < 3.35 + car.track.speed ** 2 / 13) hold = true
          }
        }
      }
      const edge = track.distance + Math.max(0, w.approach)
      if (hold) target = Math.min(target, Math.sqrt(11 * Math.max(0, w.approach)))
      track.move(target, 5, 8)
      if (hold && track.distance >= edge) {
        track.distance = edge
        track.speed = 0
      }
      track.stride += track.speed / (hz * w.height * (t >= w.flee ? 2.565 : 1.602))
      track.write(i)
    }
    this.place(i)
  }
  advance(clock: Timeline, preset: Preset, intro: number) {
    ;[this.count, this.carCount] = population[preset]
    const time =
      clock.phase === 'intro' ? intro - 8 : clock.phase === 'victory' ? clock.launchTime : clock.approach
    const tick = Math.min(60 * hz, time * hz)
    if (clock.number !== this.loop || (time < this.time && clock.phase !== 'rewinding') || time === 0) {
      this.last = 0
      this.loop = clock.number
    }
    this.time = time
    if (this.last < Math.ceil(tick)) {
      this.place(this.last)
      while (this.last < Math.ceil(tick)) this.step(++this.last)
    }
    this.place(tick)
    // Side-step passing pedestrians where the promenade meets the kerb.
    // Presentation offsets never feed back into the recorded route.
    for (let i = 0; i < 12; i++) {
      const w = this.people[i]
      if (w.sit) continue
      for (let j = i + 1; j < this.count; j++) {
        const p = this.people[j].p
        const dx = w.p.x - p.x,
          dz = w.p.z - p.z
        const d2 = dx * dx + dz * dz
        if (d2 >= 0.49 || d2 < 1e-6) continue
        const offset = 0.7 / Math.sqrt(d2) - 1
        w.p.x += dx * offset
        w.p.z += dz * offset
      }
    }
  }
}
