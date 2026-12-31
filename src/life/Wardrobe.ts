import * as T from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'

// Reuse the fitted CC0 garment, shoes, hands and face. Drop Meridian's
// rucksack, straps and hardware. Keep the original four skin weights.
export function wardrobe(model: GLTF) {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [],
    joints: number[] = [],
    weights: number[] = [],
    region: number[] = [],
    faces: number[] = []
  const tint = new T.Color()
  let head = 0
  model.scene.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return
    const m = o.material as T.MeshStandardMaterial
    const cloth = m.name.startsWith('Saffron'),
      face = m.name.startsWith('Chestnut')
    if (!cloth && !face && !m.name.startsWith('Canvas')) return
    head = o.skeleton.bones.findIndex((b) => b.name === 'Head')
    const a = o.geometry.attributes
    const indices = o.geometry.index!
    const map = m.map?.image as HTMLImageElement | undefined
    let texels: Uint8ClampedArray | undefined
    if (map) {
      const canvas = document.createElement('canvas')
      canvas.width = map.width
      canvas.height = map.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(map, 0, 0)
      texels = ctx.getImageData(0, 0, map.width, map.height).data
    }
    const remap = new Map<number, number>()
    for (let j = 0; j < indices.count; j++) {
      const i = indices.getX(j)
      const x = a.position.getX(i),
        y = a.position.getY(i),
        z = a.position.getZ(i)
      const pack = !cloth && !face && y > 0.15 && Math.abs(x) < 0.36
      let id = remap.get(i)
      if (id === undefined) {
        id = position.length / 3
        remap.set(i, id)
        // Tailor the shoulder panels down to the back seam.
        const back = pack && z < -0.124
        position.push(x, y, back ? -0.124 + (z + 0.124) * 0.09 : z)
        normal.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i))
        for (let c = 0; c < 4; c++) {
          joints.push(a.skinIndex.getComponent(i, c))
          weights.push(a.skinWeight.getComponent(i, c))
        }
        if (pack) {
          color.push(0.83, 0.83, 0.83)
          region.push(1)
        } else if (map && texels) {
          const tx = Math.floor(T.MathUtils.euclideanModulo(a.uv.getX(i), 1) * map.width)
          const ty = Math.floor(T.MathUtils.euclideanModulo(a.uv.getY(i), 1) * map.height)
          const k = 4 * (ty * map.width + tx)
          tint.setRGB(texels[k] / 255, texels[k + 1] / 255, texels[k + 2] / 255, T.SRGBColorSpace)
          color.push(tint.r, tint.g, tint.b)
          region.push(y < 0.15 ? 0 : face && y > 1.57 && tint.r < 0.16 ? 4 : 3)
        } else {
          const coat = a.color.getX(i) > a.color.getZ(i)
          const value = coat ? a.color.getX(i) * 1.5 : a.color.getZ(i) * 32
          color.push(value, value, value)
          region.push(coat ? 1 : 2)
        }
      }
      faces.push(id)
    }
  })
  // Cap crown, curved visor and tied hair, anchored to the head joint.
  for (const [part, geo] of [
    [
      5,
      new T.SphereGeometry(0.116, 16, 8, 0, Math.PI * 2, 0, 1.64)
        .scale(1, 1, 1.15)
        .translate(0, 1.695, 0.018),
    ],
    [5, new T.SphereGeometry(1, 12, 6).scale(0.098, 0.011, 0.085).translate(0, 1.695, 0.121)],
    [6, new T.SphereGeometry(1, 12, 8).scale(0.078, 0.086, 0.079).translate(0, 1.72, -0.094)],
    [6, new T.SphereGeometry(1, 14, 9).scale(0.103, 0.132, 0.097).translate(0, 1.659, -0.011)],
  ] as const) {
    const start = position.length / 3
    for (const i of geo.index!.array) faces.push(i + start)
    const { position: p, normal: n } = geo.attributes
    for (let i = 0; i < p.count; i++) {
      position.push(p.getX(i), p.getY(i), p.getZ(i))
      normal.push(n.getX(i), n.getY(i), n.getZ(i))
      color.push(1, 1, 1)
      joints.push(head, 0, 0, 0)
      weights.push(1, 0, 0, 0)
      region.push(part)
    }
    geo.dispose()
  }
  const full = new T.BufferGeometry()
  for (const [name, data, stride] of [
    ['position', position, 3],
    ['normal', normal, 3],
    ['color', color, 3],
    ['region', region, 1],
    ['joints', joints, 4],
    ['weights', weights, 4],
  ] as const)
    full.setAttribute(name, new T.Float32BufferAttribute(data, stride))
  full.setIndex(faces)
  // Cluster distant vertices within each fabric boundary. Keep a single
  // representative's bind position and weights so joints still articulate.
  const cells = new Map<number, number>()
  const remap = region.map((r, i) => {
    const [x, y, z] = [position[3 * i], position[3 * i + 1], position[3 * i + 2]]
    const key = ((r * 100 + Math.round(x * 21)) * 100 + Math.round(y * 21)) * 100 + Math.round(z * 21)
    if (!cells.has(key)) cells.set(key, i)
    return cells.get(key)!
  })
  const coarse: number[] = []
  for (let i = 0; i < faces.length; i += 3) {
    const a = remap[faces[i]],
      b = remap[faces[i + 1]],
      c = remap[faces[i + 2]]
    if (a !== b && b !== c && a !== c) coarse.push(a, b, c)
  }
  const far = new T.BufferGeometry()
  far.attributes = { ...full.attributes }
  far.setIndex(coarse)
  return [full, far]
}
