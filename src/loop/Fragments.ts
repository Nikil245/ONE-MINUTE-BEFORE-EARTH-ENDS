import * as T from 'three'
import { seed } from './Particles'
import shader from '../shaders/asteroid.glsl?raw'
import vertex from '../shaders/fragments.vert.glsl?raw'
import trails from '../shaders/cinders.vert.glsl?raw'
import { splitTime } from './Interception'

// Partition the deformed source triangles into contiguous angular cells. Shared
// boundary edges get matching inward faces down to a rough basalt core. All
// vertices of a cell share a pivot, rotation and velocity in the vertex shader.
function fracture(source: T.BufferGeometry) {
  const p = source.getAttribute('position')
  const cells = Array.from({ length: 68 }, (_, i) => {
    const y = ((i + 0.18 + 0.64 * seed(i)) * 2) / 68 - 1
    const a = i * 2.39996 + 0.21 * (seed(i + 50) - 0.5),
      r = Math.sqrt(1 - y * y)
    return new T.Vector3(r * Math.cos(a), y, r * Math.sin(a))
  })
  const labels = new Uint8Array(p.count / 3)
  const edges = new Map<number, number>()
  const ids = new Map<string, number>()
  const index = new Uint16Array(p.count)
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone()
  const edge = (i: number, j: number) => index[i] * 65536 + index[j]
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i)
    const key = Math.round(a.x * 1e5) + '/' + Math.round(a.y * 1e5) + '/' + Math.round(a.z * 1e5)
    if (!ids.has(key)) ids.set(key, ids.size)
    index[i] = ids.get(key)!
  }
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i)
      .add(b.fromBufferAttribute(p, i + 1))
      .add(c.fromBufferAttribute(p, i + 2))
    let best = -Infinity
    for (let k = 0; k < cells.length; k++) {
      const d = a.dot(cells[k])
      if (d > best) {
        best = d
        labels[i / 3] = k
      }
    }
    for (let j = 0; j < 3; j++) edges.set(edge(i + j, i + ((j + 1) % 3)), labels[i / 3])
  }
  // Reserve the precise number of cut vertices as well as both shells.
  let count = 2 * p.count
  for (let i = 0; i < p.count; i += 3)
    for (let j = 0; j < 3; j++) if (edges.get(edge(i + ((j + 1) % 3), i + j)) !== labels[i / 3]) count += 6
  const coords = new Float32Array(count * 3),
    motion = new Float32Array(count * 4),
    interior = new Uint8Array(count)
  const spins = cells.map((_, i) => seed(106 + i))
  let cursor = 0
  function point(i: number, k: number, inner: boolean, cut: boolean) {
    const r = inner ? 0.54 + 0.19 * seed(index[i]) : 1
    coords[3 * cursor] = p.getX(i) * r
    coords[3 * cursor + 1] = p.getY(i) * r
    coords[3 * cursor + 2] = p.getZ(i) * r
    const v = cells[k]
    v.toArray(motion, cursor * 4)
    motion[cursor * 4 + 3] = spins[k]
    interior[cursor++] = Number(cut)
  }
  for (let i = 0; i < p.count; i += 3) {
    const k = labels[i / 3]
    for (let j = 0; j < 3; j++) point(i + j, k, false, false)
    for (let j = 2; j >= 0; j--) point(i + j, k, true, true)
    for (let j = 0; j < 3; j++) {
      const u = i + j,
        v = i + ((j + 1) % 3)
      if (edges.get(edge(v, u)) === k) continue
      point(v, k, false, true)
      point(u, k, false, true)
      point(u, k, true, true)
      point(u, k, true, true)
      point(v, k, true, true)
      point(v, k, false, true)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(coords, 3))
  geo.setAttribute('motion', new T.BufferAttribute(motion, 4))
  geo.setAttribute('cut', new T.BufferAttribute(interior, 1))
  geo.computeVertexNormals()
  return geo
}

function sparks() {
  const geo = new T.InstancedBufferGeometry()
  const plane = new T.PlaneGeometry()
  geo.index = plane.index
  geo.setAttribute('position', plane.attributes.position)
  const data = new Float32Array(4096 * 4)
  for (let i = 0; i < data.length; i++) data[i] = seed(i + 713)
  geo.setAttribute('path', new T.InstancedBufferAttribute(data, 4))
  return new T.Mesh(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { elapsed: { value: 0 }, gain: { value: 1 }, source: { value: new T.Vector3() } },
      vertexShader: trails,
      fragmentShader: `
      varying vec2 uvTrail;
      varying vec3 flux;
      void main(){
        float shape=1.-smoothstep(.0,1.,abs(uvTrail.y));
        float tip=1.-smoothstep(.86,1.,uvTrail.x);
        float glow=pow(uvTrail.x,1.7)+3.1*exp(-abs(uvTrail.x-.88)*25.);
        gl_FragColor=vec4(flux*glow,tip*shape*shape);
      }`,
    }),
  )
}

export class Fragments {
  private chunks: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  private sparks = sparks()
  constructor(scene: T.Group, rock: T.Mesh<T.BufferGeometry, T.ShaderMaterial>) {
    this.chunks = new T.Mesh(
      fracture(rock.geometry),
      new T.ShaderMaterial({
        uniforms: { ...rock.material.uniforms, elapsed: { value: 0 } },
        defines: { SHARDS: 1 },
        vertexShader: vertex,
        fragmentShader: shader,
      }),
    )
    this.sparks.renderOrder = 10
    for (const obj of [this.chunks, this.sparks]) {
      obj.visible = false
      obj.frustumCulled = false
      scene.add(obj)
    }
  }
  sample(body: T.Mesh, strike: T.Vector3, t: number, level: number, gain: number) {
    const age = t - splitTime
    this.chunks.visible = age >= 0 && age < 3.7
    this.sparks.visible = age >= -0.76 && age < 4.32
    if (this.chunks.visible) {
      this.chunks.position.copy(body.position)
      this.chunks.quaternion.copy(body.quaternion)
      this.chunks.scale.copy(body.scale)
      this.chunks.material.uniforms.elapsed.value = age
    }
    if (this.sparks.visible) {
      this.sparks.position.copy(body.position)
      this.sparks.material.uniforms.source.value.subVectors(strike, body.position)
      this.sparks.geometry.instanceCount = level === 3 ? 4096 : level === 2 ? 2304 : 1024
      this.sparks.material.uniforms.elapsed.value = age
      this.sparks.material.uniforms.gain.value = gain
    }
  }
}
