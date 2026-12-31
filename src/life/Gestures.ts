import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { reach } from '../player/reach'
import type { Walker } from './Walks'

const ease = T.MathUtils.smoothstep
function during(t: number, from: number, to: number) {
  return ease(t, from, from + 0.5) * (1 - ease(t, to - 0.55, to))
}

// A single phone batch for the two gestures that use one. Store the local
// wrist transform alongside each palette row so a low-rate pose never slips.
export class Gestures {
  private matrix = new T.Matrix4()
  private local = Array.from({ length: 40 }, () => new T.Matrix4())
  private holding = new Uint8Array(40)
  private hand = new T.Vector3()
  private target = new T.Vector3()
  private pole = new T.Vector3()
  readonly phones: T.InstancedMesh
  constructor(scene: T.Scene) {
    const shell = new RoundedBoxGeometry(0.083, 0.161, 0.014, 2, 0.006)
    const screen = new T.PlaneGeometry(0.075, 0.148).toNonIndexed().rotateY(Math.PI).translate(0, 0, -0.0072)
    const lens = new T.CircleGeometry(0.009, 10).toNonIndexed().translate(-0.024, 0.057, 0.0072)
    const parts = [shell, screen, lens]
    parts.forEach((g, i) => {
      const a = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
      const col = new T.Color([0x242930, 0x8be1ff, 0x4a5765][i])
      for (let j = 0; j < a.count; j++) a.setXYZ(j, col.r, col.g, col.b)
      g.setAttribute('color', a)
    })
    this.phones = new T.InstancedMesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.34 }),
      40,
    )
    parts.forEach((g) => g.dispose())
    this.phones.frustumCulled = false
    scene.add(this.phones)
  }
  pose(b: Record<string, T.Bone>, w: Walker, t: number) {
    const { id, look, sit } = w
    const phase = t * 4.7 + id
    const check = id === 3 || id % 5 === 1 || id === 8 ? during(t, 1 + (id % 6), 11 + (id % 5)) : 0
    const record = id % 4 === 0 && id !== 0 ? look * during(t, w.notice + 0.35, w.flee - 0.6) : 0
    const point = id % 4 === 1 || id === 7 ? look * during(t, w.notice + 0.62, w.notice + 5.2) : 0
    const talk =
      id === 7
        ? during(t, 2.55, 5) + during(t, 8.3, 10.5)
        : id === 0
          ? during(t, 0.12, 2.55) + during(t, 5.36, 8.23)
          : id === 3
            ? during(t, 11.45, 14.8)
            : 0
    const guide = w.guide
    b.Head.rotateX(0.41 * check + 0.084 * talk * Math.sin(phase * 1.32) + 0.1 * look * Math.cos(phase * 0.42))
    b.Head.rotateY(0.34 * look * Math.sin(phase * 0.65) + 0.42 * talk - 0.68 * guide)
    b.Head.rotateZ(0.14 * Math.sin(phase * 0.8) * look)
    b.Spine02.rotateY(0.18 * talk - 0.31 * guide)
    const arm = Math.max(point, guide, talk)
    if (arm > 0) {
      this.target.set(
        -0.25 - 0.25 * guide,
        1.15 + 0.68 * point + 0.072 * Math.sin(phase) - 0.33 * sit,
        0.38 + 0.14 * point - 0.62 * guide,
      )
      reach(b.RightArm, b.RightForeArm, b.RightHand, this.target, this.pole.set(-0.9, -1, 0), arm)
    }
    const phone = Math.max(check, record)
    this.holding[id] = Number(phone > 0.24)
    if (phone > 0) {
      this.target.set(0.135, 1.29 + 0.39 * record - 0.332 * sit + 0.014 * Math.sin(phase), 0.392)
      reach(b.LeftArm, b.LeftForeArm, b.LeftHand, this.target, this.pole.set(0.6, -1, 0), phone)
      b.LeftHand.getWorldPosition(this.hand)
      this.hand.y += 0.048
      this.hand.z += 0.046
      const m = this.local[id].makeRotationX(-0.59 * check + 0.4 * record)
      m.scale(this.target.setScalar(ease(phone, 0.24, 0.66)))
      m.setPosition(this.hand)
    }
  }
  place(i: number, matrix: T.Matrix4) {
    if (this.holding[i])
      this.phones.setMatrixAt(this.phones.count++, this.matrix.multiplyMatrices(matrix, this.local[i]))
  }
}
