import { MathUtils, Vector3 } from 'three'
import { seed } from '../loop/Particles'
import { light } from './Lanes'

const { smoothstep, euclideanModulo: mod } = MathUtils
const tau = Math.PI * 2
// Parallel to the kerb, between the lamp posts and the street trees.
// Each trip crosses exactly one road, using the painted stripes.
const walks = [
  // crossing centre X, Z, walking east/west (1) or north/south (0), initial offset
  [-18.06, -26, 0, 16],
  [18.06, -26, 0, -19],
  [-26, -18.06, 1, 12],
  [26, -18.06, 1, -15],
  [-26, -33.94, 1, 12],
  [26, -33.94, 1, -17],
  [78, -18.06, 1, 15],
  [-78, -18.06, 1, -18],
  [78, -85.94, 1, -16],
  [-78, -85.94, 1, 15],
  [26, 18.06, 1, 22],
  [-26, 18.06, 1, -11],
  [70.06, 78, 0, 15],
  [-70.06, 78, 0, -22],
  [130, 85.94, 1, -19],
  [-130, 85.94, 1, -22],
  [18.06, 26, 0, -16],
  [-18.06, 26, 0, 14],
  [-70.06, -26, 0, 18],
  [70.06, -26, 0, -14],
  [-78, 33.94, 1, -15],
  [78, 33.94, 1, 21],
  [26, -70.06, 1, 17],
  [-26, -70.06, 1, -11],
  [85.94, 130, 0, -15],
  [-85.94, 130, 0, -11],
  [78, 122.06, 1, 18],
  [-78, 122.06, 1, -20],
]

export class Walker {
  readonly p = new Vector3()
  readonly height: number
  readonly width: number
  readonly chair: boolean
  readonly park: boolean
  readonly start: number
  readonly pace: number
  readonly flee: number
  readonly notice: number
  private readonly path: number[]
  readonly crossings = new Map<number, number>()
  private readonly sign: number
  private readonly angle: number
  private readonly radius: number
  private readonly length: number
  private readonly exit: number
  guide = 0
  crossing = false
  approach = Infinity
  waiting = false
  yaw = 0
  sit = 0
  look = 0
  constructor(readonly id: number) {
    this.park = id < 12
    this.chair = id < 4
    this.height = this.chair ? 1 : 0.895 + 0.18 * seed(id + 90)
    this.width = 0.82 + 0.41 * seed(id + 131)
    this.pace = 1.23 + seed(id + 10) * 0.52
    this.notice = 20 + seed(id + 5) * 2.6
    this.flee = 30 + seed(id + 3) * 6
    this.path = walks[Math.max(0, id - 12)]
    this.sign = this.park ? (id % 2 ? -1 : 1) : -Math.sign(this.path[3])
    this.angle = this.chair ? 0.568 + (id * Math.PI) / 2 : ((id - 4) * tau) / 8 + 0.28
    this.radius = this.sign === 1 ? 4.48 : 5.68
    // Leave the promenade via the first radial walk after breaking
    // into a run. A few stragglers stay by the fountain.
    const arc = (this.radius * Math.PI) / 2
    const toGate = mod(-this.angle * this.sign * this.radius, arc)
    this.exit = this.chair
      ? 1.6 + toGate
      : id % 3 === 0
        ? Infinity
        : toGate + arc * Math.ceil(((this.notice + 9) * this.pace - toGate) / arc)
    this.start = this.park ? 0 : this.path[3]
    const [x, z, ew] = this.path
    this.length = Math.abs(ew ? x : z) === 130 ? 16 : Math.abs(x) === 26 && z < -30 && ew ? 17 : 21
    this.start = MathUtils.clamp(this.start, -this.length + 0.6, this.length - 0.6)
  }
  // Project the zebra onto each lane once. A driver about to round
  // a corner must also see the crossing beyond that corner.
  mapLane(lane: import('./Lanes').Lane) {
    if (this.park) return
    const [x, z, ew] = this.path
    const key = lane.road * lane.direction
    if (this.crossings.has(key) || Math.abs(ew ? x : z) !== lane.road) return
    let best = Infinity,
      along = 0
    for (let d = 0; d < lane.side * 4; d += 0.25) {
      lane.sample(d)
      const delta = (x - lane.x) ** 2 + (z - lane.z) ** 2
      if (delta < best) {
        best = delta
        along = d
      }
    }
    if (best < 9) this.crossings.set(key, along)
  }
  sample(d: number, t: number) {
    const { p, sign, path } = this
    this.sit = this.chair ? 1 - smoothstep(t, this.flee - 0.8, this.flee) : 0
    this.look =
      smoothstep(t, this.notice, this.notice + 0.8) * (1 - smoothstep(t, this.flee - 0.9, this.flee))
    if (this.park) {
      const depart = this.chair ? smoothstep(d + 0.68 * (1 - this.sit), 0, 2.4) : 1
      const r = this.radius + (7.335 - this.radius) * (1 - depart) - 0.41 * (1 - this.sit) * (1 - depart)
      const a = this.angle + (sign * (this.chair ? Math.max(0, d - 1.6) : d)) / this.radius
      p.set(Math.sin(a) * r, 0.17, Math.cos(a) * r)
      this.yaw = a + Math.PI - (sign * depart * Math.PI) / 2
      if (d > this.exit - 1.1) {
        const gate = this.angle + (sign * (this.exit - (this.chair ? 1.6 : 0))) / this.radius
        const out = d - this.exit
        const edge = 18.04
        const along = out + this.radius - edge
        let side = Math.max(0, along)
        let angle = gate
        if (side > edge) {
          const n = Math.floor((side + edge) / (edge * 2))
          side -= n * edge * 2
          angle += (n * Math.PI) / 2
        }
        if (out >= 0) {
          // Keep the inner path clear of the signal posts. Step out
          // around the bins next to the four gates.
          const r =
            Math.min(edge, this.radius + out) + 0.84 * (1 - smoothstep(Math.abs(side - 2.96), 0.28, 1.4))
          p.set(
            Math.sin(angle) * r + Math.cos(angle) * side,
            0.17,
            Math.cos(angle) * r - Math.sin(angle) * side,
          )
        }
        this.yaw =
          angle + (Math.PI / 2) * (sign * (1 - smoothstep(out, -1.1, 0.94)) + smoothstep(along, -0.85, 0.85))
      }
    } else {
      const [x, z, ew] = path
      const l = this.length
      const u = mod(d + this.start * sign + l, 4 * l)
      const dir = (u < 2 * l ? 1 : -1) * sign
      const offset = (l - Math.abs(2 * l - u)) * sign
      // Bend out to the narrow clear strip as we leave the zebra.
      const curb = 0.63 * smoothstep(Math.abs(offset), 7.8, 10.6)
      const edge = (v: number) => v + Math.sign(v - Math.round(v / 52) * 52) * curb
      p.set(
        ew ? x + offset : edge(x),
        0.014 + 0.14 * smoothstep(Math.abs(offset), 5.77, 6.17),
        ew ? edge(z) : z + offset,
      )
      this.crossing = Math.abs(offset) < 6.68
      if (this.crossing) this.look = 0
      const stop = -offset * dir
      const green = light(t, !!ew) === 2
      this.approach = stop - 6.7
      this.waiting = this.approach >= -0.02 && this.approach < 2.5 && !green
      const turn = smoothstep(l - Math.abs(offset), 0, 0.82)
      this.yaw = (ew ? Math.PI / 2 : 0) + (dir < 0 ? Math.PI : 0) + ((dir * Math.PI) / 2) * (1 - turn)
    }
    // Turn to the northern sky by the shortest arc.
    const delta = Math.PI - this.yaw
    this.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * this.look * (this.chair ? 0.14 : 1)
  }
  target(t: number) {
    if (this.id === 7 && t >= 0.5 && t < 10.45) return 0
    if (this.chair && t < this.flee) return 0
    if (this.waiting)
      return Math.min(t >= this.flee ? 4 : this.pace, Math.sqrt(11 * Math.max(0, this.approach)))
    if (t >= this.flee) return (3.05 + 0.9 * seed(this.id)) * (1 + 0.28 * smoothstep(t, 40, 44))
    if (this.crossing) return this.pace
    if (t >= this.notice || (!this.park && mod(t + this.id * 2.47, 18) < 2.3)) return 0
    return this.pace
  }
}
