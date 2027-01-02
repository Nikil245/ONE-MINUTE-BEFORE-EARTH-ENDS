import * as T from 'three'
import { Fragments } from './Fragments'
import { contactTime, splitTime } from './Interception'
import shader from '../shaders/asteroid.glsl?raw'
import { noise, seed, type Particles } from './Particles'
const { smoothstep: s } = T.MathUtils
export const intercept = new T.Vector3(-19, 146, -235)
export class Asteroid {
  readonly body: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  private fragments: Fragments
  readonly strike = new T.Vector3()
  private launch = -1
  // Solve once for this launch against the rotated, displaced surface.
  // The control point and the nose stay collinear with the ray at impact.
  target(time: number, control: T.Vector3) {
    if (time === this.launch) return this.strike
    this.launch = time
    const age = time + contactTime
    const mesh = this.body
    mesh.position.copy(intercept)
    mesh.rotation.set(0.11 * age, 0.154 * age, 0.063 * age)
    mesh.scale.setScalar(26)
    mesh.visible = true
    mesh.updateMatrixWorld()
    const ray = new T.Raycaster(control, intercept.clone().sub(control).normalize())
    const hit = ray.intersectObject(mesh, false)[0]
    this.strike.copy(hit.point)
    mesh.worldToLocal(mesh.material.uniforms.strike.value.copy(this.strike))
    return this.strike
  }
  constructor(scene: T.Group) {
    const geo = new T.IcosahedronGeometry(1, 29)
    const points = geo.attributes.position
    // IcosahedronGeometry repeats shared corners. Sample the five noise
    // octaves once per distinct input, preserving the flat face normals.
    const displaced = new Map<string, number>()
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        y = points.getY(i),
        z = points.getZ(i)
      const key = x + '/' + y + '/' + z
      const previous = displaced.get(key)
      if (previous !== undefined) {
        points.setXYZ(i, points.getX(previous), points.getY(previous), points.getZ(previous))
        continue
      }
      displaced.set(key, i)
      const n = (f: number) => noise.noise3d(x * f, y * f, z * f)
      const r = 1 + 0.135 * n(1.7) + 0.09 * n(3) + 0.052 * n(7) + 0.024 * n(15) + 0.016 * n(29)
      points.setXYZ(i, x * r * 1.07, y * r * 0.97, z * r)
    }
    geo.computeVertexNormals()
    this.body = new T.Mesh(
      geo,
      new T.ShaderMaterial({
        uniforms: {
          age: { value: 0 },
          strike: { value: new T.Vector3() },
          rupture: { value: 0 },
          energy: { value: 1 },
        },
        vertexShader: `varying vec3 local,face,eye;
      void main(){
        local=position;
        face=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
        fragmentShader: shader,
      }),
    )
    this.body.visible = false
    scene.add(this.body)
    this.fragments = new Fragments(scene, this.body)
  }
  sample(
    time: number,
    damage: number,
    flight: number,
    level: number,
    smoke: Particles,
    fire: Particles,
    pass = -1,
    gain = 1,
  ) {
    const m = this.body,
      p = m.position
    const turn = s(pass, 0.7, 5.4)
    const win = flight >= 0
    const progress = s(time, 10, 60)
    const dive = s(time, 53, 60)
    const age = win ? time + Math.min(flight, contactTime) : time + damage + Math.max(pass, 0)
    const reveal = win ? 1 : s(time, 10, 14) * (1 - s(damage, 0, 0.47))
    const travel = s(flight, 0, 4.12)
    const radius = T.MathUtils.lerp(8 + 17 * progress + 9 * dive, 26, travel) * reveal
    p.set(
      -11 * (1 - progress),
      170 - 103 * progress - 42 * dive - 38 * damage,
      -494 + 285 * progress + 69 * dive,
    )
    if (pass >= 0) {
      // The same mesh and plume follow the orbit continuously. The
      // incoming tangent sinks towards the skyline before curving away.
      p.x += pass * pass * 7.8
      p.y += -11 * pass + 3.45 * pass * pass
      p.z += pass * 41 - 4.8 * pass * pass
    }
    if (win) p.lerp(intercept, travel)
    m.visible = radius > 0.01 && flight < splitTime
    m.scale.setScalar(radius)
    m.material.uniforms.age.value = age
    m.rotation.set(0.11 * age, 0.154 * age, 0.063 * age)
    m.material.uniforms.rupture.value = Math.max(0, flight - contactTime)
    m.material.uniforms.energy.value = gain
    this.fragments.sample(m, this.strike, flight, level, gain)
    if (!m.visible && !win) return
    const plume = win ? 1 - s(flight, 5.6, 7.9) : 1
    if (!plume) return
    const { x, y, z } = p
    // Compression front immediately ahead of the descending body.
    const compress = win || pass >= 0 ? 0 : s(time, 55, 60) * (1 - s(damage, 0, 0.2))
    if (compress > 0)
      for (let j = 0; j < 74; j++) {
        const a = j * 2.4,
          ring = radius * (1.44 - 0.39 * compress)
        fire.add(
          x + Math.cos(a) * ring,
          y - radius * 0.94,
          z + Math.sin(a) * ring,
          radius * 0.47,
          5,
          1.1,
          0.15,
          compress * 0.49,
        )
      }
    const count = 30 * level
    for (let i = count; i >= 0; i--) {
      const u = ((i + age * 6) % count) / count
      const a = i * 2.39996 + age * 0.65
      const d = radius * (0.28 + u * 0.88)
      const px = x + radius * u * (4 - 14 * turn) + Math.cos(a) * d,
        py = y + radius * (u * (7 - 11 * turn) + 0.36) + Math.sin(a) * d,
        pz = z - radius * (u * (6 - 8 * turn) + 0.55)
      const heat = (1 - s(u, 0, 0.46)) * (0.5 + seed(i) * 0.92)
      smoke.add(
        px,
        py,
        pz,
        radius * (1.6 + 1.7 * u),
        0.046 + 4.5 * heat,
        0.028 + 0.64 * heat * heat,
        0.031 + 0.032 * heat,
        plume * 0.87 * (1 - u * u),
        a,
      )
      if (u < 0.33) fire.add(px, py, pz, radius * 2, 5, 1.1, 0.08, plume * 0.39 * heat)
    }
    fire.add(x, y, z, radius * 5.1, 3.8, 0.48, 0.05, win ? 0.17 * plume : 0.59)
    for (let i = 0; i < 23 * level; i++) {
      const a = i * 2.4 + age * 0.36,
        u = (seed(i + 3) + age * 0.31) % 1
      const dist = radius * (1.02 + u * 1.43)
      const px = x + Math.cos(a) * dist + u * radius,
        py = y + Math.sin(a) * dist + u * u * radius * 3
      const size = radius * (0.12 + seed(i) * 0.43) * (1 - u) * plume
      fire.add(px, py, z - radius * u, size, 11, 3, 0.32)
      if (i % 3 === 0) smoke.add(px, py, z - radius * u, size * 1.64, 1.8, 0.18, 0.005, 0.66, a)
    }
  }
}
