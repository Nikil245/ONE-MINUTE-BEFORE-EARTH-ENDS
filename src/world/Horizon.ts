import * as T from 'three'
import { Water } from 'three/addons/objects/Water.js'
import { Kit, V, tau } from './Kit'
import { bench } from './Park'
import { streetLamp } from './Roads'
import { Planting } from './Planting'
import type { Surfaces } from './Surfaces'
import sky from '../shaders/sky.glsl?raw'

export const sunDirection = V(0.272, 0.485, -1).normalize()
export function atmosphere(k: Kit) {
  const field = new T.DataTexture(
    Uint8Array.from({ length: 256 * 256 }, () => k.rand() * 256),
    256,
    256,
    T.RedFormat,
  )
  field.minFilter = field.magFilter = T.LinearFilter
  field.wrapS = field.wrapT = T.RepeatWrapping
  field.needsUpdate = true
  const alarm = { value: 0 },
    burst = { value: 0 }
  const dome = new T.Mesh(
    new T.SphereGeometry(1020, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        clock: k.time,
        field: { value: field },
        alarm,
        burst,
        sun: { value: V(0.248, 0.285, -1).normalize() },
      },
      vertexShader: `varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
      fragmentShader: sky,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = 4
  k.scene.add(dome)
  const skyCanvas = document.createElement('canvas')
  skyCanvas.width = 512
  skyCanvas.height = 256
  const g = skyCanvas.getContext('2d')!,
    gradient = g.createLinearGradient(0, 0, 0, 256)
  for (const [i, c] of ['#7bade3', '#c3d5ef', '#ffe3b3', '#796054', '#5c4e46'].entries())
    gradient.addColorStop(i / 4, c)
  g.fillStyle = gradient
  g.fillRect(0, 0, 512, 256)
  for (let x = 0; x < 512; x += 6) {
    g.fillStyle = k.pick(['#35364a', '#55494b', '#404852', '#302f33'])
    g.fillRect(x, 105 + k.rand() * 29, 6, 42)
  }
  g.fillStyle = '#fff3d6'
  g.fillRect(0, 93, 512, 8)
  g.fillStyle = '#fff'
  g.fillRect(46, 38, 34, 61)
  g.fillRect(277, 41, 23, 57)
  const env = new T.CanvasTexture(skyCanvas)
  env.colorSpace = T.SRGBColorSpace
  env.mapping = T.EquirectangularReflectionMapping
  k.scene.environment = env
  k.scene.environmentIntensity = 0.473
  k.scene.fog = new T.FogExp2(0xeec390, 0.00339)
  k.scene.add(new T.HemisphereLight(0xd2e3ff, 0xe3b699, 1.038))
  // Low and high ridges use their own aerial perspective beyond the city fog.
  for (let layer = 0; layer < 3; layer++) {
    const points: number[] = [],
      indices: number[] = []
    const n = 404,
      steps = 10
    for (let i = 0; i <= n; i++) {
      const a = (tau * i) / n,
        phi = a + layer * 2.3
      const peak =
        64 +
        34 * layer +
        28 * Math.sin(phi * 7) +
        33 * Math.cos(phi * 11) +
        12 * Math.sin(phi * 31) +
        k.rand() * 9
      for (let j = 0; j <= steps; j++) {
        const f = j / steps,
          r = 328 + layer * 85 + f * 104 + Math.cos(41 * phi) * 13 + Math.sin(phi * 17) * 26 + 6 * k.rand()
        points.push(Math.sin(a) * r, -10 + f * peak + 5 * k.rand(), -Math.cos(a) * r)
        if (i * j) {
          const l = i * (steps + 1) + j
          indices.push(l - steps - 2, l - 1, l, l - steps - 2, l, l - steps - 1)
        }
      }
    }
    // Weld the randomised final meridian without advancing the city seed.
    points.copyWithin(n * (steps + 1) * 3, 0, (steps + 1) * 3)
    const geo = new T.BufferGeometry()
    geo.setIndex(indices)
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.computeVertexNormals()
    const m = new T.MeshStandardMaterial({
      color: [0x554e52, 0x68575c, 0x756763][layer],
      emissive: [0x423238, 0x69534a, 0x866044][layer],
      flatShading: true,
      fog: false,
      side: T.DoubleSide,
    })
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying float altitude;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n altitude=position.y;',
        )
      shader.fragmentShader =
        'varying float altitude;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        outgoingLight=mix(outgoingLight,vec3(.864,.558,.328),.38+.616*(1.-smoothstep(0.,131.,altitude)));
        #include <opaque_fragment>
      `,
        )
    }
    k.scene.add(new T.Mesh(geo, m))
  }
  for (let j = 0; j < 190; j++) {
    const a = j * 2.402,
      r = 298 + k.rand() * 45,
      h = 6 + Math.pow(k.rand(), 3) * 56
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r
    k.box(x, -2.4, z, 42, 5, 45, 0x6b5c50, a, k.matte, false)
    k.box(x, h / 2 - 1, z, 12, h, 15, 0x675c51, a, k.matte, false)
    k.box(x, h, z, 6, 3, 6, 0x756651, a, k.matte, false)
    if (h > 22) {
      for (let band = 1; band < h - 1; band += 4)
        k.box(x, band, z, 12.15, 1.77, 15.13, 0x263948, a, k.matte, false)
    }
  }
  const particles = new T.BufferGeometry()
  const dust = Array.from({ length: 550 * 3 }, () => k.rand() * 46 - 23)
  particles.setAttribute('position', new T.Float32BufferAttribute(dust, 3))
  const motes = new T.Points(
    particles,
    new T.PointsMaterial({
      size: 0.036,
      color: 0xffdb8c,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  )
  k.scene.add(motes)
  return {
    alarm,
    burst,
    update() {
      motes.rotation.y = k.time.value * 0.019
      motes.position.y = 2 + Math.sin(k.time.value * 0.62)
    },
  }
}

function bridge(k: Kit) {
  const steel = 0x69514c,
    accent = 0x91644b
  k.box(0, -0.623, -246, 17.817, 1.219, 194, 0x594f47)
  k.obstacle(0, -0.51, -243, 17.8, 1, 188)
  for (const side of [-1, 1]) {
    k.box(side * 8.66, 0.55, -246, 0.322, 1.138, 194, 0xb9a795)
    k.barrier(side * 8.66, 0.85, -246, 0.322, 1.7, 194, 3)
    k.box(side * 0.113, 0.006, -246, 0.101, 0.01, 194, 0xf5b644)
    for (let i = 0; i < 31; i++) k.box(side * 3.61, 0.005, -153 - i * 6.06, 0.111, 0.01, 2.827, 0xeee2cc)
    for (let i = 0; i < 9; i++) streetLamp(k, side * 8.402, -152 - i * 20, (-side * Math.PI) / 2)
    for (const z of [-177, -282]) {
      const x = side * 11.552
      k.box(x, 23.09, z, 3.378, 53.98, 6.695, steel)
      for (const dx of [-1, 1]) k.box(x + dx * 1.403, 23.5, z + 0.03, 0.686, 54.39, 7.183, accent)
      k.box(x, -0.687, z, 5.76, 4.614, 8.566, 0x90887a)
      k.post(x, 51, z, 0.124, 2.369, steel)
      for (const h of [16.4, 44.83, 49.27]) k.box(side * 5.12, h, z, 10.286, 2.193, 3.327, accent)
      k.line([x, 17.27, z], [-x, 44.16, z], 1.11, steel)
    }
    for (const [start, end, first, last, sag] of [
      [-148, -177, 1, 49, 11],
      [-177, -282, 49, 49, 42],
      [-282, -327, 49, 1, 12],
    ]) {
      const steps = Math.ceil((start - end) / 3.1)
      const at = (i: number): [number, number, number] => {
        const t = i / steps
        return [side * 10.731, first + (last - first) * t - 4 * t * (1 - t) * sag, start + (end - start) * t]
      }
      for (let i = 0; i < steps; i++) {
        k.line(at(i), at(i + 1), 0.278, steel)
        const [x, h, z] = at(i)
        if (h > 1.4) k.line([side * 8.64, 0.43, z], [x, h, z], 0.079, steel)
      }
    }
  }
  k.obstacle(0, 2, -305, 18, 6, 0.27)
  for (const x of [-6, -3, 0, 3, 6]) {
    k.box(x, 0.584, -305, 2.92, 1.11, 0.573, 0x918d80)
    k.sign(x, 0.743, -304.696, 2.754, 0.61, 'ROAD CLOSED', '#97311d')
  }
}
export function waterfront(k: Kit, s: Surfaces, plants: Planting) {
  const size = 256
  const buffer = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const a = (tau * (i % size)) / size,
      b = (tau * Math.floor(i / size)) / size
    const wave = (t: number) => Math.sin(t + 3 * Math.cos(a + b * 2) + Math.sin(a * 11 - b * 5))
    buffer.set(
      [
        127 + 47 * wave(11 * a + 5 * b) + 29 * wave(23 * b + 31 * a),
        127 + 59 * wave(13 * b - a * 4) + 27 * wave(19 * a + 29 * b),
        225,
        255,
      ],
      4 * i,
    )
  }
  const normals = new T.DataTexture(buffer, size, size)
  normals.wrapS = normals.wrapT = T.RepeatWrapping
  normals.magFilter = T.LinearFilter
  normals.minFilter = T.LinearMipMapLinearFilter
  normals.generateMipmaps = true
  normals.needsUpdate = true
  const ocean = new Water(new T.PlaneGeometry(1420, 1420), {
    textureWidth: 768,
    textureHeight: 512,
    waterNormals: normals,
    sunDirection,
    sunColor: 0xffdb91,
    waterColor: 0x246677,
    distortionScale: 2.15,
    fog: true,
  })
  ocean.material.uniforms.size.value = 4.38
  ocean.rotation.x = -Math.PI / 2
  ocean.position.y = -1.462
  k.scene.add(ocean)
  const reflect = ocean.onBeforeRender
  let refresh = 0,
    last = -1
  let cheap = false
  // The default sphere of this 1.42 km plane intersects even upward shots.
  // Cull against the actual finite surface before submitting a mirror view.
  const surface = new T.Box3(V(-710, -1.47, -710), V(710, -1.45, 710))
  ocean.onBeforeRender = function (...args) {
    const eye = args[2].position
    if (
      last === -1 ||
      ((eye.y > 10 || Math.max(Math.abs(eye.x), Math.abs(eye.z)) > 103) &&
        ++refresh % (cheap ? 5 : 2) === 0 &&
        k.time.value !== last)
    ) {
      reflect.call(ocean, ...args)
      last = k.time.value
    }
  }
  for (let i = 0; i < 4; i++)
    k.local(0, 0, (i * Math.PI) / 2, () => {
      for (const side of [-1, 1]) {
        const gap = i === 2 ? 9 : 0,
          len = 150 - gap,
          mid = side * (150 - len / 2)
        k.box(mid, -1, 143, len, 2.32, 14, new T.Color(1.78, 1.68, 1.37), 0, s.paving)
        k.obstacle(mid, 0.077, 143, len, 0.158, 14)
        // Overlap the split spans and meet the bridge rails at the north opening.
        k.barrier(mid, 0.67, 149, len + 0.4, 1.35, 0.443, 3)
        for (let j = gap + 0.26; j < 150; j += 4.52) {
          k.box(side * j, 0.75, 149, 0.51, 1.196, 0.492, 0xbaae98)
          k.box(side * j, 1.369, 149, 0.639, 0.113, 0.638, 0xcfbda6)
        }
        for (let j = 0; j < 3; j++) k.box(mid, 0.486 + j * 0.353, 149, len, 0.066, 0.066, 0x3e4343)
        for (let j = 18; j < 135; j += 26) {
          streetLamp(k, side * j, 137.32, Math.PI)
          bench(k, side * j, 144.92, 0)
          plants.palm(side * (j - 5.8), 139.22, 6 + (j % 3))
        }
        // Parallel parking along the sea wall leaves the travel lanes clear.
        for (const x of [46.48, 52.84]) {
          k.trim(side * x, 0.014, 134.719, 0.086, 0.021, 2.359, 0xf8e6c4)
        }
        k.trim(side * 49.66, 0.014, 133.54, 6.35, 0.021, 0.088, 0xf8e6c4)
      }
      if (i !== 2) {
        for (let j = -2; j <= 2; j++) {
          k.box(j * 2.29, 0.55, 136.232, 1.69, 0.801, 0.336, 0xb9b2a5)
          k.obstacle(j * 2.29, 0.55, 136.232, 1.69, 0.801, 0.336)
          for (const dx of [-0.51, 0.51]) k.trim(j * 2.29 + dx, 0.656, 136.057, 0.321, 0.242, 0.021, 0xeb7424)
        }
      }
      if (i === 1 || i === 0) {
        for (const x of [-38, 38, 66]) {
          k.box(x, -0.573, 163, 4.991, 0.452, 26.3, 0x865d40)
          for (let j = 0; j < 6; j++)
            for (const side of [-1, 1]) k.post(x + side * 2.28, -1.197, 151 + j * 4.81, 0.232, 3.04, 0x433329)
        }
      }
    })
  bridge(k)
  return (low: boolean, view: T.Frustum) => {
    ocean.visible = view.intersectsBox(surface)
    cheap = low
    ocean.material.uniforms.time.value = k.time.value * 0.32
  }
}
