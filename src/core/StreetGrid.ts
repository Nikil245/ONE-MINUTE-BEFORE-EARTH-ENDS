// Conservative broad phase for the 0.8 m street sweeps. Disabled gates
// remain marked. Dynamic vehicle footprints are handled separately by Street.
// Outside the mapped city and near any solid, use the full Rapier query.
const half = 160,
  size = 2 * half
export class StreetGrid {
  private occupied = new Uint8Array(size * size)
  mark(x: number, y: number, z: number, w: number, h: number, d: number, yaw: number) {
    if (y + h / 2 < 0.26 || y - h / 2 > 1.34) return
    const c = Math.abs(Math.cos(yaw)),
      s = Math.abs(Math.sin(yaw))
    const dx = (w * c + d * s) / 2 + 0.02,
      dz = (w * s + d * c) / 2 + 0.02
    const left = Math.max(0, Math.floor(half + x - dx))
    const right = Math.min(size, Math.floor(half + x + dx) + 1)
    if (left >= right) return
    for (let j = Math.max(0, Math.floor(half + z - dz)); j < size && j <= half + z + dz; j++)
      this.occupied.fill(1, j * size + left, j * size + right)
  }
  empty(x: number, z: number, toX: number, toZ: number, angle?: number) {
    const c = angle === undefined ? 0 : Math.abs(Math.cos(angle)),
      s = angle === undefined ? 0 : Math.abs(Math.sin(angle))
    const dx = angle === undefined ? 0.28 : 2.24 * c + 0.92 * s + 0.01
    const dz = angle === undefined ? 0.28 : 2.24 * s + 0.92 * c + 0.01
    const left = Math.floor(half + Math.min(x, toX) - dx),
      right = Math.floor(half + Math.max(x, toX) + dx)
    const top = Math.floor(half + Math.min(z, toZ) - dz),
      bottom = Math.floor(half + Math.max(z, toZ) + dz)
    if (left < 0 || top < 0 || right >= size || bottom >= size) return false
    for (let j = top; j <= bottom; j++)
      for (let i = j * size + left; i <= j * size + right; i++) if (this.occupied[i]) return false
    return true
  }
}
