import * as T from 'three'
import type { Kit } from '../world/Kit'
import type { Simulation } from './Simulation'

const palette = [0x378496, 0xc58b33, 0x8a3a30, 0x2e4564, 0x507365, 0xddd7ca, 0x626970, 0x297278, 0x403e43]
// The sedan exporter batches the tyres with the trim and spokes with
// the details. Rotate both about the original axle centres in bind space.
function wheelMaterial(source: T.MeshStandardMaterial) {
  const m = source.clone()
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute vec2 wheel;\n' +
      s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
      #include <beginnormal_vertex>
      vec3 axle=vec3(position.x<0.?-1.50:1.48,.351,sign(position.z)*.914);
      vec3 hub=position-axle;
      float roll=length(hub.xy)<.36 && abs(hub.z)<.19?wheel.x:0.;
      float steer=position.x<0. && abs(roll)>.00001?wheel.y:0.;
      mat2 spin=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
      mat2 turn=mat2(cos(steer),sin(steer),-sin(steer),cos(steer));
      objectNormal.xy=spin*objectNormal.xy;
      objectNormal.xz=turn*objectNormal.xz;
      `,
        )
        .replace(
          '#include <begin_vertex>',
          `
        hub.xy=spin*hub.xy;
        hub.xz=turn*hub.xz;
        vec3 transformed=hub+axle;
      `,
        )
  }
  return m
}

export class Traffic {
  private bounds = new T.Sphere(new T.Vector3(), 7)
  private parts: T.InstancedMesh[] = []
  private familyShadows: T.InstancedMesh
  private shadows: T.InstancedMesh
  private frame = new T.Object3D()
  private colors = palette.map((c) => new T.Color(c))
  private lights = [0xffffff, 0xff763a, 0xffc449].map((v, i) => new T.Color(v).multiplyScalar([1, 3, 5][i]))
  constructor(k: Kit) {
    k.assets.cars.sedan.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      let m = o.material as T.MeshStandardMaterial
      let geo = o.geometry as T.BufferGeometry
      if (o.name === 'details' || o.name === 'trim') {
        geo = geo.clone()
        geo.setAttribute('wheel', new T.InstancedBufferAttribute(new Float32Array(36), 2))
        m = wheelMaterial(m)
      } else if (o.name === 'paint' || o.name === 'windows') {
        m.envMapIntensity = o.name === 'paint' ? 1.45 : 1.85
      }
      const b = new T.InstancedMesh(geo, m, 18)
      b.name = o.name
      b.frustumCulled = false
      b.receiveShadow = true
      b.instanceMatrix.setUsage(T.DynamicDrawUsage)
      if (b.name === 'lights' || b.name === 'paint') b.setColorAt(0, this.colors[0])
      this.parts.push(b)
      k.scene.add(b)
    })
    this.shadows = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI / 2), k.contact, 120)
    this.shadows.frustumCulled = false
    this.familyShadows = new T.InstancedMesh(this.shadows.geometry, k.contact, 6)
    this.familyShadows.frustumCulled = false
    k.scene.add(this.shadows, this.familyShadows)
  }
  private shade(x: number, y: number, z: number, a: number, w: number, d: number, batch = this.shadows) {
    const f = this.frame
    f.position.set(x, y, z)
    f.rotation.y = a
    f.scale.set(w, 1, d)
    f.updateMatrix()
    batch.setMatrixAt(batch.count++, f.matrix)
  }
  draw(
    sim: Simulation,
    eye: T.Vector3,
    _feet: T.Vector3,
    _comet: unknown,
    reduceFlash: boolean,
    frustum?: T.Frustum,
  ) {
    const f = this.frame
    this.shadows.count = 0
    this.familyShadows.count = 0
    if (sim.family)
      for (const w of sim.family.group) {
        const p = w.p
        if (p.distanceToSquared(eye) >= 95 ** 2) continue
        this.shade(p.x, p.y + 0.013, p.z, 0, 1.24 * w.height, 0.96 * w.height, this.familyShadows)
        if (p.y > 0)
          this.shade(
            p.x - 0.36 * w.height,
            p.y + 0.01,
            p.z + 1.31 * w.height,
            -0.265,
            0.8 * w.width,
            3.74 * w.height,
            this.familyShadows,
          )
      }
    this.familyShadows.instanceMatrix.needsUpdate = true
    for (const part of this.parts) part.count = 0
    for (let i = 0; i < sim.carCount; i++) {
      const car = sim.cars[i]
      const { x, z, dx, dz, track } = car
      const distanceSq = (x - eye.x) ** 2 + (z - eye.z) ** 2
      if (distanceSq > 220 ** 2) continue
      // Enclose both shadow planes and the reflected car across the sea plane.
      if (frustum) {
        this.bounds.center.set(x, 0, z)
        if (!frustum.intersectsSphere(this.bounds)) continue
      }
      const yaw = Math.atan2(dz, -dx)
      f.position.set(x, 0.014, z)
      const hit = car.contact.hit
      const rock = 0.067 * Math.sin((1 - hit) * 21) * hit ** 3
      f.rotation.set(rock, yaw, rock * 0.66, 'YXZ')
      f.scale.setScalar(1)
      f.updateMatrix()
      for (const b of this.parts) {
        if (b.name === 'details' && distanceSq > 55 ** 2) continue
        const j = b.count++
        b.setMatrixAt(j, f.matrix)
        if (b.name === 'paint') b.setColorAt(j, this.colors[i % this.colors.length])
        if (b.name === 'lights')
          b.setColorAt(
            j,
            this.lights[car.parked && (reduceFlash || sim.time % 1 < 0.52) ? 2 : car.brake ? 1 : 0],
          )
        b.geometry.attributes.wheel?.setXY(j, track.distance / 0.351, -Math.atan(2.98 * car.bend))
      }
      this.shade(x - 0.42, 0.022, z + 1.44, yaw, 7.25, 4.56)
      this.shade(x, 0.023, z, yaw, 6.71, 3.61)
    }
    for (const b of this.parts) {
      if (!b.count) continue
      b.instanceMatrix.needsUpdate = true
      if (b.instanceColor) b.instanceColor.needsUpdate = true
      if (b.geometry.attributes.wheel) b.geometry.attributes.wheel.needsUpdate = true
    }
    for (let i = 0; i < sim.count; i++) {
      const w = sim.people[i],
        p = w.p
      if (p.distanceToSquared(eye) > 95 ** 2 || !sim.visible[i]) continue
      this.shade(p.x, p.y + 0.012, p.z, 0, 1.12, 0.84)
      this.shade(p.x - 0.36, p.y + 0.01, p.z + 1.31, -0.265, 0.8, 3.74 - w.sit)
    }
    this.shadows.instanceMatrix.needsUpdate = true
  }
}
