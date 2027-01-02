// Original, metre-scale lofts. X runs from the nose to the tail.
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { writeFile } from 'node:fs/promises'

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const v = (...xyz) => new T.Vector3(...xyz)
const black = 0x151b22,
  chrome = 0xc7c6bf,
  glass = 0x263747
// Regenerating traffic must never overwrite a separately authored hero car.
const target = process.argv[2] ?? 'sedan'
if (!['sedan', 'interim-comet', 'both'].includes(target))
  throw new Error('Expected sedan, interim-comet or both')
// Share vertices only when all float bits match, including normal and colour.
// The original triangle order and hard seams survive the index conversion.
function indexSedan(geometry) {
  const attributes = Object.values(geometry.attributes)
  const bits = attributes.map((a) => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length))
  const ids = new Map()
  const indices = []
  for (let i = 0; i < attributes[0].count; i++) {
    const key = bits
      .map((b, j) => {
        const n = attributes[j].itemSize
        return b.subarray(i * n, (i + 1) * n).join(',')
      })
      .join('/')
    if (!ids.has(key)) {
      const id = ids.size
      ids.set(key, id)
      for (const a of attributes) a.array.copyWithin(id * a.itemSize, i * a.itemSize, (i + 1) * a.itemSize)
    }
    indices.push(ids.get(key))
  }
  for (const [name, a] of Object.entries(geometry.attributes))
    geometry.setAttribute(name, new T.BufferAttribute(a.array.slice(0, ids.size * a.itemSize), a.itemSize))
  geometry.setIndex(indices)
}

const radius = 0.351
for (const sport of target === 'both' ? [true, false] : [target === 'interim-comet']) {
  const parts = { paint: [], trim: [], windows: [], lights: [], details: [] }
  const detail = 'details'
  function add(name, g, c = 0xffffff) {
    if (g.index) g = g.toNonIndexed()
    g.deleteAttribute('uv')
    const colors = [],
      col = new T.Color(c)
    for (let i = 0; i < g.attributes.position.count; i++) colors.push(...col)
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    parts[name].push(g)
  }
  function bar(name, a, b, r, c) {
    const d = v(...b).sub(v(...a))
    const g = new T.CylinderGeometry(r, r, d.length(), 6)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()))
    add(name, g.translate(...v(...a).lerp(v(...b), 0.5)), c)
  }
  function panel(name, a, b, c, d, color) {
    const g = new T.BufferGeometry().setFromPoints([a, b, c, a, c, d].map((p) => v(...p)))
    g.computeVertexNormals()
    add(name, g, color)
  }
  function loft(stations, fn, name, color) {
    const points = stations.flatMap(fn),
      n = points.length / stations.length,
      indices = []
    for (let i = 0; i < points.length - n; i++) {
      const j = i % n === n - 1 ? i - n + 1 : i + 1
      indices.push(i, j, i + n, j, j + n, i + n)
    }
    const g = new T.BufferGeometry().setFromPoints(points.map((p) => v(...p)))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(name, g, color)
    for (const row of [points.slice(0, n), points.slice(-n)]) {
      for (let i = 1; i < n - 1; i++) {
        const cap = new T.BufferGeometry().setFromPoints([row[0], row[i], row[i + 1]].map((p) => v(...p)))
        cap.computeVertexNormals()
        add(name, cap, color)
      }
    }
  }
  const body = sport
    ? [
        [-2.32, 0.71, 0.48],
        [-2.22, 0.9, 0.59],
        [-1.89, 0.973, 0.73],
        [-1.51, 0.985, 0.804],
        [-1.16, 0.964, 0.78],
        [-0.84, 0.94, 0.76],
        [0, 0.91, 0.735],
        [0.6, 0.935, 0.77],
        [1.17, 0.999, 0.867],
        [1.56, 1.01, 0.884],
        [2, 0.96, 0.848],
        [2.24, 0.913, 0.834],
        [2.31, 0.84, 0.75],
      ]
    : [
        [-2.25, 0.76, 0.71],
        [-2.17, 0.86, 0.79],
        [-1.87, 0.905, 0.86],
        [-1.1, 0.914, 0.89],
        [0.38, 0.92, 0.92],
        [1.6, 0.914, 0.93],
        [2.08, 0.89, 0.93],
        [2.23, 0.79, 0.86],
      ]
  loft(
    body,
    ([x, w, h]) => [
      [x, 0.17, -w * 0.87],
      [x, 0.162, w * 0.87],
      [x, 0.26, w * 0.99],
      [x, h - 0.13, w],
      [x, h - 0.028, w * 0.935],
      [x, h, w * 0.72],
      [x, h - 0.018, 0],
      [x, h, -w * 0.72],
      [x, h - 0.028, -w * 0.935],
      [x, h - 0.13, -w],
      [x, 0.26, -w * 0.99],
    ],
    'paint',
  )
  const cabin = sport
    ? [
        [-1.17, 0.777, 0.74],
        [-0.33, 0.63, 1.17],
        [-0.08, 0.595, 1.24],
        [0.54, 0.6, 1.238],
        [0.83, 0.64, 1.19],
        [1.67, 0.788, 0.84],
      ]
    : [
        [-1.23, 0.8, 0.857],
        [-0.55, 0.705, 1.39],
        [-0.29, 0.668, 1.467],
        [0.69, 0.675, 1.467],
        [0.97, 0.697, 1.39],
        [1.67, 0.782, 0.914],
      ]
  const sill = sport ? 0.714 : 0.851
  loft(
    cabin,
    ([x, w, h]) => [
      [x, sill, -0.801],
      [x, sill, 0.801],
      [x, h - 0.065, w],
      [x, h - 0.025, w * 0.91],
      [x, h, 0],
      [x, h - 0.025, -w * 0.91],
      [x, h - 0.065, -w],
    ],
    'windows',
    glass,
  )
  loft(
    cabin.slice(1, -1),
    ([x, w, h]) => [
      [x, h - 0.05, -w],
      [x, h - 0.05, w],
      [x, h - 0.012, w * 0.94],
      [x, h + 0.015, 0],
      [x, h - 0.012, -w * 0.94],
    ],
    'paint',
  )
  for (const s of [-1, 1]) {
    for (const j of [0, 4]) {
      const [x, w, h] = cabin[j],
        [x1, w1, h1] = cabin[j + 1]
      bar('paint', [x, h - 0.04, w * s], [x1, h1 - 0.04, w1 * s], j ? 0.083 : 0.04)
    }
    bar('trim', [0.38, sill, 0.808 * s], [0.32, cabin[2][2] - 0.04, cabin[2][1] * s], 0.049, black)
    bar('trim', [-1, sill + 0.055, 0.819 * s], [1.35, sill + 0.089, 0.808 * s], 0.017, chrome)
    bar('trim', [-1.2, 0.19, 0.91 * s], [1.17, 0.19, 0.91 * s], 0.029, black)
    bar('trim', [-0.675, sill + 0.08, 0.79 * s], [-0.6, sill + 0.15, 0.99 * s], 0.025, black)
    add(
      'paint',
      new T.SphereGeometry(1, 12, 6).scale(0.12, 0.065, 0.116).translate(-0.62, sill + 0.16, 1.005 * s),
    )
    bar('trim', [0.45, sill - 0.075, 0.94 * s], [0.62, sill - 0.075, 0.949 * s], 0.019, chrome)
    if (sport) {
      bar('trim', [-0.934, 0.729, 0.937 * s], [0.274, 0.751, 0.913 * s], 0.012, 0xa72119)
      bar('trim', [-0.873, 0.697, 0.949 * s], [-0.758, 0.256, 0.918 * s], 0.008, black)
      bar('trim', [0.608, 0.718, 0.961 * s], [0.437, 0.241, 0.927 * s], 0.008, black)
      bar('trim', [-0.757, 0.256, 0.917 * s], [0.437, 0.241, 0.927 * s], 0.009, black)
      bar('paint', [-0.311, 1.137, 0.647 * s], [-1.088, 0.775, 0.797 * s], 0.034)
    }
    if (sport)
      panel(
        'trim',
        [0.64, 0.26, 0.95 * s],
        [0.89, 0.7, 0.976 * s],
        [1.12, 0.715, 1.008 * s],
        [0.755, 0.27, 0.97 * s],
        black,
      )
    for (const x of [-1.5, 1.48]) {
      const z = sport ? 0.978 : 0.914
      const wheel = (r, b, l, c, seg = 22, target = detail, y = radius) =>
        add(target, new T.CylinderGeometry(r, r, b, seg).rotateX(Math.PI / 2).translate(x, y, l * s), c)
      wheel(radius, 0.018, z + 0.014, 0x161619)
      wheel(radius, 0.233, z - 0.06, 0x262528, 16, 'trim')
      wheel(0.26, 0.018, z + 0.06, 0x898c91, 14, 'trim')
      wheel(0.227, 0.018, z + 0.071, black)
      wheel(0.145, 0.018, z + 0.082, 0x4d5051)
      wheel(0.073, 0.024, z + 0.096, chrome, 10)
      wheel(0.046, 0.031, z + 0.111, black, 10)
      add(detail, new T.TorusGeometry(0.297, 0.011, 5, 24).translate(x, radius, (z + 0.057) * s), 0x404245)
      for (let a = 0; a < Math.PI * 2 - 0.01; a += Math.PI / (sport ? 5 : 3)) {
        add(
          detail,
          new T.BoxGeometry(0.037, 0.202, 0.022)
            .translate(0, 0.143, 0)
            .rotateZ(a)
            .translate(x, radius, (z + 0.091) * s),
          chrome,
        )
      }
    }
    if (sport) {
      panel(
        'lights',
        [-2.278, 0.54, 0.55 * s],
        [-2.16, 0.58, 0.866 * s],
        [-1.84, 0.733, 0.837 * s],
        [-2.013, 0.698, 0.68 * s],
        0xfff7dd,
      )
      bar('trim', [-2.27, 0.3, 0.63 * s], [-2.197, 0.325, 0.86 * s], 0.085, black)
      add(
        'trim',
        new T.CylinderGeometry(0.128, 0.128, 0.082, 20)
          .rotateZ(Math.PI / 2)
          .translate(2.294, 0.633, 0.69 * s),
        black,
      )
      add(
        'lights',
        new T.TorusGeometry(0.088, 0.023, 6, 20).rotateY(Math.PI / 2).translate(2.34, 0.633, 0.69 * s),
        0xff3212,
      )
    } else {
      for (const dx of [-1, 1])
        add(
          'lights',
          new T.BoxGeometry(0.1, 0.17, 0.44).translate(2.21 * dx, 0.635, s * 0.569),
          dx > 0 ? 0xd52516 : 0xfff9ed,
        )
    }
    add(
      'trim',
      new T.CylinderGeometry(0.069, 0.069, 0.14, 10)
        .rotateZ(Math.PI / 2)
        .translate(sport ? 2.303 : 2.22, 0.25, 0.43 * s),
      chrome,
    )
  }
  if (sport) {
    add(detail, new T.BoxGeometry(0.037, 0.199, 1.42).translate(2.307, 0.637, 0), 0x23191c)
    add('paint', new T.BoxGeometry(0.139, 0.044, 1.669).translate(2.199, 0.841, 0))
    for (let i = -4; i <= 4; i++)
      add('trim', new T.BoxGeometry(0.19, 0.151, 0.033).translate(2.272, 0.199, 0.088 * i), 0x111215)
    for (const dx of [-1, 1])
      add(
        'trim',
        new T.CylinderGeometry(0.052, 0.052, 0.02, 12).rotateZ(Math.PI / 2).translate(2.375, 0.25, dx * 0.43),
        black,
      )
  }
  for (const dx of [-1, 1]) {
    const x = dx * (sport ? 2.317 : 2.25)
    add('trim', new T.BoxGeometry(0.024, 0.162, 1.05).translate(x, 0.324, 0), black)
    add('trim', new T.BoxGeometry(0.024, 0.058, 1.63).translate(x, 0.191, 0), black)
    add('trim', new T.BoxGeometry(0.018, 0.122, 0.44).translate(x + 0.022 * dx, 0.409, 0), 0xe6dfc7)
  }
  const scene = new T.Scene()
  for (const [name, list] of Object.entries(parts)) {
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      metalness: name === 'paint' ? 0.42 : 0.18,
      roughness: name === 'trim' || name === detail ? 0.49 : 0.12,
    })
    mat.name = name
    const geometry = mergeGeometries(list)
    for (const [attribute, data] of Object.entries(geometry.attributes))
      if (!data.array.every(Number.isFinite)) throw new Error('Non-finite ' + name + '.' + attribute)
    if (!sport) indexSedan(geometry)
    const mesh = new T.Mesh(geometry, mat)
    mesh.name = name
    scene.add(mesh)
  }
  const buffer = await new GLTFExporter().parseAsync(scene, { binary: true })
  await writeFile('public/models/vehicles/' + (sport ? 'interim-comet' : 'sedan') + '.glb', new Uint8Array(buffer))
}
