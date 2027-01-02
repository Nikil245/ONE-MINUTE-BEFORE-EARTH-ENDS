import * as T from 'three'
import type { Kit } from '../world/Kit'
import { seed, type Particles } from './Particles'
const { smoothstep: s } = T.MathUtils

// Only the selected instance slots move. Every sample is a function of the
// original placements and impact time, including when the playhead decreases.
export class Damage {
  private debris = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.43 }),
    1100,
  )
  private ring = new T.Mesh(
    new T.SphereGeometry(1, 112, 44, 0, Math.PI * 2, 0, Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { fade: { value: 1 } },
      vertexShader: `
        varying vec3 n, eye, local;
        void main(){
          local=position;
          float ripple=.01*sin(position.x*31.)*cos(position.z*23.);
          vec4 p=modelViewMatrix*vec4(position*(1.+ripple),1.);
          eye=-p.xyz;
          n=normalMatrix*normal;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        varying vec3 n,eye,local;
        uniform float fade;
        void main(){
          float rim=1.-abs(dot(normalize(n),normalize(eye)));
          float dust=1.-smoothstep(.0,.36,local.y);
          float a=.42*pow(rim,3.)+.18*dust;
          gl_FragColor=vec4(3.5,1.66,.62,fade*a*smoothstep(.0,.08,local.y));
        }`,
    }),
  )
  private frame = new T.Object3D()
  private pivot = new T.Matrix4()
  private transform = new T.Matrix4()
  private out = new T.Matrix4()
  private previous = 0
  private dirty = new Set<T.InstancedMesh>()
  constructor(private k: Kit, group: T.Group) {
    this.ring.renderOrder = 10
    this.ring.visible = this.debris.visible = false
    this.debris.frustumCulled = false
    for (let i = 0; i < 1100; i++)
      this.debris.setColorAt(i, new T.Color([0xb1efff, 0xffbb73, 0x645049, 0x382721, 0xfff2c7][i % 5]))
    this.debris.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.add(this.ring, this.debris)
  }
  sample(t: number, level: number, smoke: Particles, fire: Particles) {
    if (!t && !this.previous) return
    this.previous = t
    this.ring.visible = t > 0 && t < 2.75
    this.debris.visible = t > 0
    const wave = 2 + 94 * t
    this.ring.position.set(0, 0, -140)
    this.ring.scale.set(wave, wave * 0.67, wave)
    this.ring.material.uniforms.fade.value = 1 - s(t, 1.5, 2.75)
    if (t > 0) {
      const size = 26 + 67 * (1 - Math.exp(-t * 4))
      fire.add(0, 16 + 26 * t, -140, size * 3, 15, 4.9, 0.76, 1 - s(t, 0.28, 2.5))
      // Rolling cap, with cooling lobes pulled away from the rising core.
      for (let i = 0; i < 22 * level; i++) {
        const a = i * 2.4,
          r = size * (0.4 + seed(i) * 0.24),
          heat = 1 - s(t, 0.35, 2.4)
        const x = Math.cos(a) * r,
          z = Math.sin(a) * r - 140,
          y = 13 + t * 34 + seed(i + 4) * 14
        smoke.add(x, y, z, 19 + t * 14, 0.26 + 6 * heat, 0.095 + 1.4 * heat, 0.05 + 0.07 * heat, 0.84, a - t)
        fire.add(x, y - 6, z, 32 + seed(i) * 22, 8, 2.4, 0.08, 0.6 * heat)
      }
      for (let i = 0; i < 42 * level; i++) {
        const a = 2.4 * i,
          r = seed(i) * size * 0.51,
          heat = (1 - s(t, 0.65, 3.9)) * seed(i + 12)
        smoke.add(
          Math.cos(a) * r,
          8 + t * (21 + seed(i + 2) * 9) - r * 0.42,
          Math.sin(a) * r - 140,
          size * 0.82,
          0.07 + 5 * heat,
          0.044 + 1.1 * heat * heat,
          0.045 + 0.035 * heat,
          0.87,
          a + t * 0.42,
        )
      }
      for (let i = 0; i < 128 * level; i++) {
        const a = 2.4 * i,
          r = wave * (0.86 + 0.19 * seed(i))
        smoke.add(
          Math.cos(a) * r,
          2 + seed(i + 3) ** 2 * 14,
          Math.sin(a) * r - 140,
          (15 + 26 * t) * (0.72 + seed(i + 6) * 0.63),
          0.75,
          0.36,
          0.18,
          0.84 * (1 - s(t, 1.36, 2.47)),
          a,
        )
      }
    }
    let n = 0
    this.dirty.clear()
    for (const tower of this.k.towers) {
      const { x, y, z } = tower.center
      const delay = Math.hypot(x, z + 140) / 94
      const u = Math.max(0, t - delay)
      const drop = s(u, 0.12, 1.89 + seed(x) * 0.6)
      const tilt = Math.sign(x) * (0.84 + seed(z) * 0.37) * drop
      const { frame } = this
      frame.rotation.set(drop * 0.28, drop * 0.23, tilt)
      frame.scale.set(1, 1 - drop * 0.71, 1)
      frame.position.set(x, -drop * 2, z)
      frame.updateMatrix()
      this.transform.multiplyMatrices(frame.matrix, this.pivot.makeTranslation(-x, 0, -z))
      for (const { mesh, index, original, glass } of tower.parts) {
        this.out.multiplyMatrices(this.transform, original)
        if (glass && u > 0.035) this.out.elements[13] = -100
        mesh.setMatrixAt(index, t ? this.out : original)
        this.dirty.add(mesh)
      }
      if (!u) continue
      for (let i = 0; i < 55 * level; i++) {
        const a = 2.4 * i + z
        const dt = Math.max(0, u - seed(i) * 0.34),
          h = y * (0.17 + 0.81 * seed(i + 13)),
          size = 0.27 + seed(i + 42) * 1.36
        const d = 6.8 + dt * (3 + seed(i + 4) * 14)
        frame.position.set(
          x + Math.sin(a) * d,
          Math.max(0.52, h + dt * (5 + 12 * seed(i + 3)) - 14 * dt * dt),
          z + Math.cos(a) * d + dt * 6,
        )
        // Secondary puffs at the actual landing time of the heavier slabs.
        if (i % 5 === 2) {
          const v = 5 + 12 * seed(i + 3)
          const age = dt - (v + Math.sqrt(v * v + 56 * (h - 0.52))) / 28
          if (age > 0 && age < 0.88) {
            const { x: px, z: pz } = frame.position
            smoke.add(px, age * 2, pz, 1.3 + age * 6, 0.42, 0.25, 0.16, 0.8 * (1 - s(age, 0.05, 0.88)), a)
            fire.add(px, 0.57, pz, 3.6, 5, 1.4, 0.21, 1 - s(age, 0, 0.23))
          }
        }
        frame.rotation.set(a + dt * 7, dt * 4, dt * 11)
        frame.scale.set(size * 1.45, size, i % 5 < 2 ? 0.034 : size * 0.78)
        frame.updateMatrix()
        this.debris.setMatrixAt(n++, frame.matrix)
      }
      for (let i = 0; i < 9 * level; i++) {
        const a = i * 2.4 + x,
          d = 4 + u * seed(i) * 9
        smoke.add(
          x + Math.sin(a) * d,
          u * (2 + seed(i + 4) * 6),
          z + Math.cos(a) * d,
          6 + u * (8 + 6 * seed(i)),
          0.29,
          0.17,
          0.105,
          0.89 * s(u, 0.1, 0.82),
          a + u * 0.4,
        )
      }
      fire.add(x, 5, z, 44, 7, 1.25, 0.06, s(u, 0.1, 0.36) * (1 - s(u, 0.4, 1.6)))
    }
    this.dirty.forEach((m) => (m.instanceMatrix.needsUpdate = true))
    this.debris.count = n
    this.debris.instanceMatrix.needsUpdate = true
  }
}
