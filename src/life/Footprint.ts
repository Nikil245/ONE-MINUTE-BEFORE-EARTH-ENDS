// Horizontal separating axes. The direction of the long axis is unsigned.
export interface Box {
  x: number
  z: number
  dx: number
  dz: number
}

export function box(x: number, z: number, yaw: number): Box {
  return { x, z, dx: Math.cos(yaw), dz: -Math.sin(yaw) }
}

export function depth(a: Box, x: number, z: number, length: number, width: number) {
  const u = x - a.x,
    v = z - a.z
  return Math.min(length - Math.abs(u * a.dx + v * a.dz), width - Math.abs(v * a.dx - u * a.dz))
}

export function overlap(a: Box, b: Box, al = 2.28, aw = 1.05, bl = 2.28, bw = 1.05) {
  const x = b.x - a.x,
    z = b.z - a.z
  if (Math.abs(x) > 6 || Math.abs(z) > 6) return -Infinity
  const c = Math.abs(a.dx * b.dx + a.dz * b.dz)
  const s = Math.abs(a.dx * b.dz - a.dz * b.dx)
  return Math.min(
    al + bl * c + bw * s - Math.abs(x * a.dx + z * a.dz),
    aw + bw * c + bl * s - Math.abs(z * a.dx - x * a.dz),
    bl + al * c + aw * s - Math.abs(x * b.dx + z * b.dz),
    bw + aw * c + al * s - Math.abs(z * b.dx - x * b.dz),
  )
}

// A parked or braking sedan receives the normal component of a planar
// collision. Lever arm and yaw inertia limit the impulse on glancing blows.
export class Impulse {
  vx = 0
  vz = 0
  spin = 0
  strength = 0
  clear() {
    this.vx = this.vz = this.spin = this.strength = 0
  }
  strike(target: Box, source: Box, vx: number, vz: number, sourceMass = 1350) {
    const x = target.x - source.x,
      z = target.z - source.z
    const end = Math.abs(x * target.dx + z * target.dz) - 2.24
    const flank = Math.abs(z * target.dx - x * target.dz) - 0.92
    let nx = end > flank ? target.dx : -target.dz,
      nz = end > flank ? target.dz : target.dx
    if (nx * x + nz * z < 0) {
      nx = -nx
      nz = -nz
    }
    const closing = (vx - this.vx) * nx + (vz - this.vz) * nz
    if (closing < 1.4) return
    const mass = 1520,
      inertia = (mass * (4.48 ** 2 + 1.84 ** 2)) / 12
    const arm = Math.max(-1.65, Math.min(1.65, (x * nz - z * nx) * 0.5))
    const impulse = (0.84 * closing) / (1 / sourceMass + 1 / mass + (arm * arm) / inertia)
    this.vx += (nx * impulse) / mass
    this.vz += (nz * impulse) / mass
    const scale = Math.max(1, Math.hypot(this.vx, this.vz) / 7.8)
    this.vx /= scale
    this.vz /= scale
    this.spin = Math.max(-0.78, Math.min(0.78, this.spin + (arm * impulse) / inertia))
    this.strength = 1
  }
  damp() {
    const speed = Math.hypot(this.vx, this.vz)
    const factor = speed > 0 ? Math.max(0, 1 - (5.6 + 0.48 * speed) / (30 * speed)) : 0
    this.vx *= factor
    this.vz *= factor
    this.spin = Math.abs(this.spin) < 0.012 ? 0 : this.spin * 0.84
    this.strength = Math.max(0, this.strength - 1 / 30)
  }
}
