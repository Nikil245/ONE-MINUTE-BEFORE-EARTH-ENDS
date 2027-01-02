import { Parked } from '../life/Parking'
import * as T from 'three'
import { Assets } from '../core/Assets'
import type { Physics } from '../core/Physics'

export const vehicleBodies = {
  sedan: { length: 4.48, height: 1.482, width: 1.84 },
} as const

export const tau = 2 * Math.PI
export const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
type Tint = T.ColorRepresentation
type P = [number, number, number]
const up = V(0, 1, 0)
const frame = new T.Object3D()
const roundShape = (n: number) => new T.CylinderGeometry(1, 1, 1, n)
const makeTexture = (size: number, paint: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas')
  c.width = c.height = size
  paint(c.getContext('2d')!)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export const standard = (p: T.MeshStandardMaterialParameters = {}) =>
  new T.MeshStandardMaterial({ roughness: 0.8, ...p })
interface Batch {
  geometry: T.BufferGeometry
  material: T.Material
  shadow: boolean
  detail: boolean
  matrices: T.Matrix4[]
  colors: T.Color[]
}

// A local frame keeps facades and street furniture independent of road orientation.
// Store placements while laying out the city, then upload contiguous instance buffers.
export interface Tower {
  center: T.Vector3
  parts: { mesh: T.InstancedMesh; index: number; original: T.Matrix4; glass: boolean }[]
}

export class Kit {
  readonly parking: Parked[] = []
  readonly towers: Tower[] = []
  tracking?: Tower
  private owners = new WeakMap<T.Matrix4, Tower>()
  private seed = 7060
  rand = () => {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  pick = <T>(list: T[]) => list[Math.floor(this.rand() * list.length)]
  private origin = new T.Matrix4()
  private angle = 0
  private batches = new Map<string, Batch>()
  private detailMeshes: T.InstancedMesh[] = []
  private cube = new T.BoxGeometry()
  private tube = roundShape(10)
  private orb = new T.IcosahedronGeometry(1, 1)
  private plane = new T.PlaneGeometry()
  private cone = new T.CylinderGeometry(0.68, 1, 1, 9)
  private atlas: CanvasRenderingContext2D
  private boards = new Map<string, number>()
  private cells: number[] = []
  private ink: T.MeshStandardMaterial
  readonly contact: T.MeshBasicMaterial
  private planeAO = new T.PlaneGeometry().rotateX(-Math.PI / 2)
  matte = standard()
  metal = standard({ roughness: 0.37, metalness: 0.56 })
  glass: T.MeshStandardMaterial
  light = new T.MeshBasicMaterial({ color: new T.Color(3.8, 3.45, 2.5) })
  broadcast = { value: 0 }
  time = { value: 0 }
  constructor(
    public scene: T.Scene,
    public assets: Assets,
    public physics: Physics,
  ) {
    const atlas = makeTexture(2048, (g) => (this.atlas = g))
    this.atlas = (atlas.image as HTMLCanvasElement).getContext('2d')!
    this.ink = standard({ map: atlas, emissiveMap: atlas, emissive: 0x999999, roughness: 0.66 })
    // The signs all share one atlas. Use the original two-pixel inset on
    // both maps without allocating a geometry and draw for each label.
    this.ink.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'attribute vec2 cell;\n' +
        shader.vertexShader.replace(
          '#include <uv_vertex>',
          `
        #include <uv_vertex>
        vMapUv = cell + uv * vec2(508.,124.) / 2048.;
        vEmissiveMapUv = vMapUv;`,
        )
    }
    const windows = makeTexture(256, (g) => {
      const gradient = g.createLinearGradient(0, 0, 0, 256)
      gradient.addColorStop(0, '#68777e')
      gradient.addColorStop(0.09, '#a4bcce')
      gradient.addColorStop(0.56, '#e6e2d6')
      gradient.addColorStop(1, '#71848a')
      g.fillStyle = gradient
      g.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 12; i++) {
        const h = 30 + this.rand() * 90
        g.fillStyle = 'rgba(24,30,39,.43)'
        g.fillRect(i * 23, 256 - h, 24, h)
      }
      g.fillStyle = 'rgba(255,207,150,.19)'
      for (let i = 0; i < 12; i++) g.fillRect(i * 21 + 7, 202 - (i % 3) * 16, 9, 8)
      g.fillStyle = 'rgba(7,12,23,.28)'
      g.fillRect(0, 0, 256, 13)
      g.fillRect(0, 0, 9, 256)
      g.fillStyle = 'rgba(255,232,205,.16)'
      for (let i = 0; i < 6; i++) g.fillRect(0, 18 + i * 7, 256, 4)
    })
    this.glass = standard({ map: windows, metalness: 0.6, roughness: 0.184, envMapIntensity: 1.26 })
    this.contact = new T.MeshBasicMaterial({
      map: makeTexture(128, (g) => {
        const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
        fade.addColorStop(0, 'rgba(18,9,21,.78)')
        fade.addColorStop(0.55, 'rgba(21,14,26,.48)')
        fade.addColorStop(1, 'rgba(19,8,14,0)')
        g.fillStyle = fade
        g.fillRect(0, 0, 128, 128)
      }),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  }
  local(x: number, z: number, angle: number, build: () => void) {
    const prev = this.origin
    this.origin = prev.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x, 0, z))
    this.angle += angle
    build()
    this.angle -= angle
    this.origin = prev
  }
  at(x: number, y: number, z: number) {
    return V(x, y, z).applyMatrix4(this.origin)
  }
  readonly footprints: { x: number; z: number; w: number; d: number; a: number }[] = []
  obstacle(x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
    const p = this.at(x, y, z)
    if (h > 2.5 && w > 3 && d > 3 && p.y > 0)
      this.footprints.push({ x: p.x, z: p.z, w, d, a: a + this.angle })
    this.physics.box(p.x, p.y, p.z, w, h, d, a + this.angle)
  }
  barrier(x: number, y: number, z: number, w: number, h: number, d: number, top: number, yaw = 0) {
    const p = this.at(x, y, z)
    return this.physics.barrier(p.x, p.y, p.z, w, h, d, top, this.angle + yaw)
  }
  place(
    geometry: T.BufferGeometry,
    material: T.Material,
    color: Tint,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    a: number | T.Quaternion = 0,
    shadow = true,
    detail = false,
  ) {
    frame.position.set(x, y, z)
    if (typeof a === 'number') frame.rotation.set(0, a, 0)
    else frame.quaternion.copy(a)
    frame.scale.set(w, h, d)
    frame.updateMatrix()
    const matrix = frame.matrix.clone().premultiply(this.origin)
    // Constrain the bounding volumes of the most numerous families.
    const tile =
      material.name === 'details'
        ? 34
        : detail
          ? 55
          : geometry === this.cube || geometry === this.tube
            ? 98
            : material.vertexColors
              ? 112
              : 360
    const key = [
      geometry.id,
      material.uuid,
      +shadow,
      +detail,
      material === this.ink ? 0 : Math.round(matrix.elements[12] / tile),
      material === this.ink ? 0 : Math.round(matrix.elements[14] / tile),
    ].join('/')
    let b = this.batches.get(key)
    if (!b) {
      b = { geometry, material, shadow, detail, matrices: [], colors: [] }
      this.batches.set(key, b)
    }
    if (this.tracking) this.owners.set(matrix, this.tracking)
    b.matrices.push(matrix)
    b.colors.push(new T.Color(color))
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: Tint,
    a = 0,
    m: T.Material = this.matte,
    shadow = true,
    detail = false,
  ) {
    this.place(this.cube, m, c, x, y, z, w, h, d, a, shadow, detail)
  }
  trim(x: number, y: number, z: number, w: number, h: number, d: number, c: Tint, a = 0) {
    this.box(x, y, z, w, h, d, c, a, this.matte, false, true)
  }
  post(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    c: Tint,
    taper = false,
    m: T.Material = this.matte,
  ) {
    this.place(taper ? this.cone : this.tube, m, c, x, y, z, r, h, r)
  }
  sphere(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: Tint,
    m: T.Material = this.matte,
  ) {
    this.place(this.orb, m, c, x, y, z, w, h, d)
  }
  line(a: P, b: P, r: number, c: Tint, taper = false, detail = false) {
    const p = V(...a),
      dir = V(...b).sub(p),
      mid = p.addScaledVector(dir, 0.5)
    this.place(
      taper ? this.cone : this.tube,
      this.matte,
      c,
      mid.x,
      mid.y,
      mid.z,
      r,
      dir.length(),
      r,
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
      !detail,
      detail,
    )
  }
  shade(x: number, z: number, w: number, d: number, y = 0.158) {
    this.place(this.planeAO, this.contact, 0xffffff, x, y, z, w, 1, d, 0, false)
  }
  sign(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    text: string,
    bg: string,
    fg = '#fff5d5',
    yaw = 0,
  ) {
    const key = [text, bg, fg].join('')
    let index = this.boards.get(key)
    if (index === undefined) {
      index = this.boards.size
      const u = (index % 4) * 512,
        v = Math.floor(index / 4) * 128
      if (v >= 2048) throw Error('Sign atlas exhausted')
      const g = this.atlas
      g.fillStyle = bg
      g.fillRect(u, v, 512, 128)
      g.fillStyle = fg
      g.font = '800 82px "Barlow Condensed"'
      g.textAlign = 'center'
      if (text.length === 1) {
        g.save()
        g.translate(u + 256, v + 92)
        g.scale(3.65, 1)
        g.fillText(text, 0, 0)
        g.restore()
      } else g.fillText(text, u + 256, v + 92, 460)
      this.boards.set(key, index)
    }
    this.cells.push(((index % 4) * 512 + 2) / 2048, 1 - (Math.floor(index / 4) * 128 + 126) / 2048)
    this.place(this.plane, this.ink, 0xffffff, x, y, z, w, h, 1, yaw, false)
  }
  car(x: number, z: number, yaw: number, color: Tint) {
    // Body footprint excludes mirrors and projecting trim. Roof height is measured from the GLB.
    const shape = vehicleBodies.sedan
    this.local(x, z, yaw, () => {
      const center = this.at(0, 0, 0)
      const previous = this.tracking
      const model: Tower = { center, parts: [] }
      this.tracking = model
      this.assets.cars.sedan.traverse((o) => {
        if (o instanceof T.Mesh)
          this.place(
            o.geometry,
            o.material,
            o.name === 'paint' ? color : 0xffffff,
            0,
            0,
            0,
            1,
            1,
            1,
            0,
            o.name !== 'details',
            o.name === 'details',
          )
      })
      this.shade(0, 0, 6.6, 3.35, 0.013)
      this.tracking = previous
      const collider = this.physics.vehicle(center.x, center.z, this.angle, shape)
      this.parking.push(new Parked(model, collider, this.angle))
    })
  }
  seal() {
    for (const b of this.batches.values()) {
      if (b.material === this.ink) {
        b.geometry = this.plane.clone()
        b.geometry.setAttribute('cell', new T.InstancedBufferAttribute(new Float32Array(this.cells), 2))
      }
      const mesh = new T.InstancedMesh(b.geometry, b.material, b.matrices.length)
      b.matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m)
        this.owners.get(m)?.parts.push({ mesh, index: i, original: m, glass: b.material === this.glass })
        mesh.setColorAt(i, b.colors[i])
      })
      // Placement lives in instance matrices, including damage and parking.
      // The batch itself has a permanent identity transform.
      mesh.matrixAutoUpdate = false
      mesh.matrixWorldAutoUpdate = false
      mesh.castShadow = b.shadow
      mesh.receiveShadow = b.material !== this.contact
      mesh.computeBoundingSphere()
      // The collider limits the travel of parked cars to five metres.
      if (b.material.name && !b.detail && b.material.vertexColors) mesh.boundingSphere!.radius += 5
      if (b.detail) this.detailMeshes.push(mesh)
      this.scene.add(mesh)
    }
    this.batches.clear()
  }
  lod(eye: T.Vector3, distance: number) {
    for (const m of this.detailMeshes) {
      const bounds = m.boundingSphere!
      const wheelTrim = (m.material as T.Material).name === 'details'
      m.visible =
        bounds.center.distanceToSquared(eye) < (bounds.radius + distance * (wheelTrim ? 0.26 : 0.59)) ** 2
    }
  }
}
