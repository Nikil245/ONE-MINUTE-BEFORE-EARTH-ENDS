import * as T from 'three'
import { V } from './Kit'

export const steel = 0x485361,
  ink = 0x151f2a,
  amber = 0xf6a541
const cube = new T.BoxGeometry(),
  tube = new T.CylinderGeometry(1, 1, 1, 24)
const alloy = new T.MeshStandardMaterial({ metalness: 0.36, roughness: 0.44 })
const diode = new T.MeshBasicMaterial({ color: new T.Color(3, 3, 3) })
type Paint = (g: CanvasRenderingContext2D) => void
export function display(paint: Paint) {
  const sheet = document.createElement('canvas')
  sheet.width = 768
  sheet.height = 384
  paint(sheet.getContext('2d')!)
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map })
}
export function readout(title: string, value: string, color = '#77f5ff') {
  return display((g) => {
    g.fillStyle = '#051822'
    g.fillRect(0, 0, 768, 384)
    g.strokeStyle = '#1a4654'
    for (let i = 0; i < 24; i++) g.strokeRect(i * 32, 0, 32, 384)
    g.fillStyle = color
    g.font = '800 49px "Barlow Condensed"'
    g.fillText(title, 30, 66, 700)
    g.beginPath()
    for (let i = 0; i < 700; i++) g.lineTo(30 + i, 175 + Math.sin(i * 0.042) * Math.cos(i * 0.074) * 71)
    g.strokeStyle = color
    g.lineWidth = 4
    g.stroke()
    g.font = '800 76px "Barlow Condensed"'
    g.fillText(value, 28, 344, 710)
  })
}

// One instance buffer per shape and finish. Doors can move as whole assemblies.
export class Assembly extends T.Group {
  private batches = new Map<
    string,
    { geometry: T.BufferGeometry; material: T.Material; parts: T.Object3D[]; colors: T.Color[] }
  >()
  constructor(parent: T.Object3D, x = 0, y = 0, z = 0) {
    super()
    parent.add(this)
    this.position.set(x, y, z)
  }
  part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    lit = false,
    round = false,
  ) {
    const geometry = round ? tube : cube,
      material = lit ? diode : alloy
    const key = geometry.id + '/' + material.uuid
    let batch = this.batches.get(key)
    if (!batch) this.batches.set(key, (batch = { geometry, material, parts: [], colors: [] }))
    const o = new T.Object3D()
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    batch.parts.push(o)
    batch.colors.push(new T.Color(color))
    return o
  }
  panel(x: number, y: number, z: number, w: number, h: number, m: T.Material) {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), m)
    mesh.position.set(x, y, z)
    this.add(mesh)
    return mesh
  }
  seal() {
    for (const b of this.batches.values()) {
      const mesh = new T.InstancedMesh(b.geometry, b.material, b.parts.length)
      b.parts.forEach((o, i) => {
        o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
        mesh.setColorAt(i, b.colors[i])
      })
      this.add(mesh)
    }
    this.batches.clear()
  }
}

export function leaves(parent: T.Group) {
  const doors = [-1, 1].map((side) => {
    const slab = new Assembly(parent)
    const b = slab.part.bind(slab)
    b(0, 1.48, 0, 1.56, 2.96, 0.24, steel)
    b(0, 1.48, 0.13, 1.29, 2.68, 0.06, ink)
    b(0, 1.48, 0.16, 1.21, 2.56, 0.05, 0x6a746f)
    for (const y of [0.36, 0.96, 2.02, 2.6]) {
      b(0, y, 0.22, 1.48, 0.11, 0.12, steel)
      for (const x of [-0.58, 0.58])
        b(x, y, 0.294, 0.044, 0.042, 0.044, 0xa6a58f, false, true).rotation.x = Math.PI / 2
    }
    b(-side * 0.69, 1.48, 0.27, 0.12, 2.93, 0.07, amber)
    for (let i = 0; i < 11; i++)
      b(-side * 0.69, 0.19 + i * 0.251, 0.31, 0.16, 0.083, 0.02, ink).rotation.z = side * 0.46
    b(0, 1.46, 0.21, 0.52, 0.52, 0.08, ink)
    b(0, 1.46, 0.29, 0.19, 0.1, 0.19, 0xa79872, false, true).rotation.x = Math.PI / 2
    slab.seal()
    return slab
  })
  return (open: number) => doors.forEach((slab, i) => (slab.position.x = (i ? 1 : -1) * (0.79 + open * 1.62)))
}

export class Sublevel extends Assembly {
  constructor(
    scene: T.Scene,
    x: number,
    z: number,
    public accent: number,
  ) {
    super(scene, x, -18, z)
    this.visible = false
    const b = this.part.bind(this)
    b(0, -0.16, 0, 10, 0.3, 12, ink)
    b(0, 4.95, 0, 10, 0.3, 12, ink)
    for (let i = -4; i <= 4; i++)
      for (let j = -5; j <= 5; j++) b(i, 0, j, 0.98, 0.035, 0.98, (i + j) % 2 ? 0x394450 : 0x323e48)
    for (const side of [-1, 1]) {
      b(0, 2.4, side * 5.65, 10, 5, 0.3, steel)
      b(side * 4.7, 2.4, 0, 0.3, 5, 12, steel)
      b(side * 2.2, 0.024, 0, 0.055, 0.01, 11, accent, true)
      for (let i = -5; i <= 5; i++) {
        b(side * 4.54, 2.46, i, 0.08, 4.54, 0.969, 0x273342)
        b(i, 2.4, side * 5.48, 0.95, 4.63, 0.1, 0x273342)
      }
      for (let j = 0; j < 3; j++) {
        const x = side * (2.8 + j * 0.45)
        b(x, 4.22, 0, 0.165, 11.1, 0.165, j === 1 ? accent : steel, false, true).rotation.x = Math.PI / 2
        for (let i = -4; i <= 4; i += 2)
          b(x, 4.22, i, 0.194, 0.115, 0.194, ink, false, true).rotation.x = Math.PI / 2
      }
      for (let i = -5; i <= 5; i += 2) {
        b(side * 4.32, 2.4, i, 0.33, 4.8, 0.32, ink)
        b(side * 3.91, 3.9, i, 0.3, 1.68, 0.32, steel).rotation.z = side * 0.71
        b(0, 4.59, i, 9, 0.28, 0.3, steel)
        b(side * 1.43, 4.43, i, 2.05, 0.04, 0.14, accent, true)
        b(side * 4.13, 2.6, i, 0.066, 1.4, 0.089, accent, true)
      }
    }
    // Contact pools under the overhead inspection lamps.
    for (const x of [-1, 1]) {
      const lamp = new T.PointLight(accent, 19, 8, 2)
      lamp.position.set(x * 2.4, 3.52, x * 2)
      this.add(lamp)
    }
  }
  aim(c: T.PerspectiveCamera, x: number, y: number, z: number, tx: number, ty: number, tz: number) {
    c.position.set(x, y, z).add(this.position)
    c.lookAt(V(tx, ty, tz).add(this.position))
    c.fov = 56
    c.updateProjectionMatrix()
  }
}
