import { MathUtils } from 'three'
import type { Preset } from '../config'

export const population: Record<Preset, [number, number]> = {
  Low: [25, 12],
  Medium: [32, 15],
  High: [40, 18],
}

// The city's left-hand stop markings are 9.26 m before each junction.
// Both directions get amber and a clearance interval before opposing green.
export function light(t: number, horizontal: boolean) {
  const local = (t + (horizontal ? 27 : 18)) % 18
  return local < 6 ? 2 : local < 7.5 ? 1 : 0
}

export class Lane {
  x = 0
  z = 0
  dx = 0
  dz = 0
  bend = 0
  horizontal = false
  stop = 0
  readonly radius: number
  readonly straight: number
  readonly side: number
  constructor(
    readonly road: number,
    readonly direction: number,
  ) {
    this.radius = 6 + direction * 1.66
    this.straight = 2 * (road - 6)
    this.side = this.straight + (this.radius * Math.PI) / 2
  }
  // All four corners share the same centre for opposing lanes. Distance
  // along the quarter circle is measured at the rear/front axle midpoint.
  sample(distance: number) {
    const d = MathUtils.euclideanModulo(distance, 4 * this.side)
    const face = Math.floor(d / this.side)
    const along = d - face * this.side
    let x = along - this.road + 6,
      z = -this.road - this.direction * 1.66
    let dx = 1,
      dz = 0
    this.bend = 0
    if (along > this.straight) {
      const a = (along - this.straight) / this.radius
      dx = Math.cos(a)
      dz = Math.sin(a)
      x = this.road - 6 + this.radius * dz
      z = 6 - this.road - this.radius * dx
      this.bend = this.direction / this.radius
    }
    for (let i = 0; i < face; i++) {
      const px = x,
        vx = dx
      x = -z
      z = px
      dx = -dz
      dz = vx
    }
    this.x = x * this.direction
    this.z = z
    this.dx = dx * this.direction
    this.dz = dz
    this.horizontal = face % 2 === 0
    // Bridge Avenue divides the northern block. There is no corresponding
    // junction on the south coast.
    let junction = 52 * Math.ceil((along + 6) / 52)
    if (face === 0 && along + 6 <= this.road) junction = Math.min(junction, this.road)
    this.stop = junction - along - 6 - 11.75
  }
}

export const fleet = [
  // Road, travel direction, side (N/E/S/W clockwise, mirrored for -1), distance from tangency
  [26, 1, 0, 21],
  [26, -1, 0, 3],
  [26, 1, 1, 18],
  [26, -1, 3, 22],
  [78, 1, 0, 58],
  [78, -1, 1, 87],
  [78, 1, 3, 29],
  [78, -1, 2, 78],
  [130, 1, 0, 107],
  [130, 1, 2, 190],
  [130, -1, 1, 108],
  [26, 1, 2, 24],
  [78, -1, 0, 114],
  [26, -1, 2, 14],
  [130, 1, 3, 40],
  [78, 1, 2, 81],
  [78, -1, 3, 38],
  [130, -1, 0, 195],
]
