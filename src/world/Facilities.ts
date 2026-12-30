import { Assembly } from './Sublevel'
import * as T from 'three'
import { Kit, tau, V } from './Kit'
import { ac } from './Architecture'
import { Planting } from './Planting'

const iron = 0x3d4442,
  olive = 0x696d54,
  shell = 0xd0cdbf
function fence(k: Kit, x: number, z: number, w: number) {
  const n = Math.ceil(w / 3)
  for (let i = 0; i <= n; i++) k.post(x - w / 2 + (w * i) / n, 1.515, z, 0.078, 2.77, iron)
  for (const h of [0.26, 1.285, 2.68]) k.box(x, h, z, w, 0.068, 0.068, iron)
  for (let i = 0; i < w / 0.246; i++) k.trim(x - w / 2 + i * 0.246, 1.439, z, 0.028, 2.401, 0.029, iron)
  k.obstacle(x, 1.438, z, w, 2.6, 0.14)
}
function gate(k: Kit, military: boolean) {
  for (const side of [-1, 1]) {
    fence(k, side * 10.522, 16, 11.01)
    k.local(side * 16, 0, Math.PI / 2, () => fence(k, 0, 0, 32))
    k.obstacle(side * 5.16, 1.731, 16, 0.588, 3.26, 0.649)
    k.box(side * 5.16, 1.731, 16, 0.588, 3.26, 0.649, iron)
    k.post(side * 5.16, 3.48, 16, 0.128, 0.226, 0xff6b12, false, k.light)
    k.box(side * 4.457, 0.854, 16, 0.256, 1.44, 0.31, 0xc99231)
    k.obstacle(side * 4.46, 0.846, 16, 0.29, 1.42, 0.33)
    k.line([side * 5.16, 3.02, 16.31], [side * 5.16, 3.262, 16.798], 0.056, iron)
    k.box(side * 5.16, 3.39, 16.894, 0.302, 0.225, 0.589, shell)
    k.box(side * 5.16, 3.371, 17.187, 0.19, 0.148, 0.028, 0x272c30)
    k.box(side * 7.477, 1.716, 16.072, 3.69, 1.037, 0.088, 0x201c16)
    k.sign(side * 7.477, 1.716, 16.128, 3.59, 0.955, military ? 'MILITARY ZONE' : 'RESTRICTED', '#992a1d')
  }
  fence(k, 0, -16, 32)
  if (military) {
    k.box(0, 1.213, 16, 8.914, 0.219, 0.125, 0xfffcdb)
    for (let i = -6; i <= 6; i++) k.trim(i * 0.68, 1.214, 16, 0.325, 0.222, 0.135, 0xb33322)
  }
  const setLocked = k.barrier(0, 0.642, 16, 9.02, 1.21, 0.24, 3)
  k.box(7.69, 1.777, 13.079, 3.69, 3.302, 3.68, olive)
  k.box(7.69, 2.28, 13.079, 3.763, 1.1, 3.764, 0x293d42, 0, k.glass)
  k.box(7.69, 3.51, 13.079, 4.145, 0.316, 4.231, shell)
  k.obstacle(7.69, 1.777, 13.079, 3.69, 3.302, 3.68)
  return setLocked
}
function dish(k: Kit, x: number, y: number, z: number, r: number) {
  k.post(x, y + 1.3, z, 0.191, 2.766, iron)
  const g = new T.SphereGeometry(r * 1.42, 26, 9, 0, tau, Math.PI - 0.774, 0.774)
  g.translate(0, 1.42 * r, 0)
  const axis = V(0.51, 0.66, 0.578).normalize()
  const mat = k.matte.clone()
  mat.side = T.DoubleSide
  const base = V(x, y + 2.335, z)
  k.place(g, mat, shell, x, y + 2.335, z, 1, 1, 1, new T.Quaternion().setFromUnitVectors(V(0, 1, 0), axis))
  const end = base.clone().addScaledVector(axis, r * 1.08)
  k.line([x, y + 2.335, z], [end.x, end.y, end.z], 0.068, iron)
  k.sphere(end.x, end.y, end.z, 0.224, 0.224, 0.224, 0xe7d7cb)
}

export function facilities(k: Kit, plants: Planting) {
  const arm = new Assembly(k.scene, 99.54, 1.213, -36)
  arm.part(4.46, 0, 0, 8.914, 0.219, 0.125, 0xfffcdb)
  for (let i = -6; i <= 6; i++) arm.part(4.46 + i * 0.68, 0, 0, 0.325, 0.225, 0.135, 0xb33322)
  arm.seal()
  const shutter = new Assembly(k.scene, 111.422, 0.15, -44.099)
  for (let i = 0; i < 16; i++) shutter.part(0, 0.11 + 0.221 * i, 0, 6.44, 0.21, 0.293, 0x70777b)
  shutter.seal()
  const gates = new Map<'research' | 'defense', (locked: boolean) => void>()
  const sweep = new T.Group()
  sweep.position.set(-108, 10.438, -62)
  k.scene.add(sweep)
  const panel = new T.Mesh(new T.BoxGeometry(4.16, 1.347, 0.226), k.metal)
  const rack = new T.Mesh(new T.BoxGeometry(3.983, 1.22, 0.24), k.matte.clone())
  rack.material.color.setHex(0x364742)
  sweep.add(panel, rack)
  const mixer = new T.AnimationMixer(sweep)
  mixer
    .clipAction(
      new T.AnimationClip('Surveillance', 7, [new T.NumberKeyframeTrack('.rotation[y]', [0, 7], [0, tau])]),
    )
    .play()
  k.local(104, -52, 0, () => {
    gates.set('research', gate(k, false))
    k.box(0, 5.66, -4, 26, 11.17, 18, 0x273841, 0, k.glass)
    k.obstacle(0, 5.73, -4, 26.15, 11.41, 18.246)
    for (const y of [4.627, 8.21, 11.746]) k.box(0, y, -4, 27.69, 0.65, 19.244, shell)
    for (let i = -6; i <= 6; i++) {
      k.box(i * 2.117, 6.85, 5.368, 0.18, 10.21, 1.18, 0xa4b0ac)
      k.trim(i * 2.117 + 0.109, 6.32, 5.836, 0.048, 8.607, 0.189, 0xc7923f)
    }
    k.box(-5.42, 3.267, 5.81, 14.825, 6.32, 2.733, 0xdfdacc)
    k.box(-5.42, 2.39, 7.17, 11.96, 4.49, 0.298, 0x343b3e)
    k.sign(-5.42, 5.55, 7.187, 13.31, 1.414, 'MERIDIAN   /   RESEARCH', '#dad7cb', '#243d4a')
    for (const side of [-1, 1])
      k.box(-5.42 + side * 1.14, 2.032, 7.325, 2.076, 3.67, 0.116, 0x224456, 0, k.glass)
    k.box(7.422, 4.33, 6.14, 9.577, 1.3, 3.24, iron)
    k.box(7.422, 1.96, 6.12, 6.44, 3.62, 0.24, 0x151c26)
    for (const side of [-1, 1]) {
      k.box(7.422 + side * 4, 1.92, 6.14, 1.6, 3.54, 3.24, iron)
      k.box(7.422 + side * 2.82, 1.92, 6.42, 0.09, 3.36, 0.06, 0x63daff, 0, k.light)
      k.box(7.422 + side * 1.31, 1.94, 6.29, 2.58, 3.39, 0.07, 0x364455, 0, k.metal)
    }
    k.box(7.422, 3.53, 6.78, 5.84, 0.09, 0.16, 0x8aefff, 0, k.light)
    k.sign(7.422, 2.15, 6.366, 3.62, 0.84, 'B1   /   LIFT', '#142438', '#73e9ff')
    k.box(3.93, 1.42, 16.21, 0.55, 0.85, 0.28, 0x1a2334)
    k.box(3.93, 1.49, 16.36, 0.43, 0.3, 0.05, 0xffad30, 0, k.light)
    k.sign(3.93, 1.22, 16.36, 0.47, 0.15, 'ID', '#15252e')
    k.sign(7.422, 4.27, 7.773, 6.782, 1.055, 'B1   /   SUBLEVEL ACCESS', '#202d38', '#ffc250')
    k.box(3.664, 1.471, 7.822, 0.431, 0.63, 0.213, 0x232425)
    k.box(3.664, 1.561, 7.939, 0.339, 0.184, 0.046, 0xff7122, 0, k.light)
    k.obstacle(-5.42, 3.267, 5.81, 14.825, 6.32, 3.021)
    k.obstacle(7.422, 2.566, 6.14, 9.577, 4.822, 3.753)
    for (let i = -2; i <= 2; i++) ac(k, 4.66 * i, 13, -0.23, 3)
    dish(k, -6.852, 12.1, -8, 2.47)
    for (const side of [-1, 1]) plants.tree(13.86 * side, 11, 0.88)
  })
  k.local(-104, -52, 0, () => {
    gates.set('defense', gate(k, true))
    k.post(-4, 9.205, -10, 0.172, 2.31, iron)
    k.box(-5, 4, -7.548, 18, 7.86, 12.347, olive)
    k.obstacle(-5, 4, -7.548, 18, 7.86, 12.347)
    k.box(-5, 6.3, -7.548, 18.447, 1.65, 12.706, 0x344656, 0, k.glass)
    k.box(-5, 7.994, -7.548, 19.018, 0.315, 13.152, 0x464641)
    for (let i = -4; i <= 4; i++) k.box(-5 + 2 * i, 6.34, -1.097, 0.127, 2.131, 0.232, shell)
    k.box(-5, 1.911, -1.234, 4.154, 3.452, 0.314, iron)
    k.sign(-5, 4.376, -1.357, 7.63, 1.23, 'COASTAL DEFENSE', '#434938')
    dish(k, -8, 8.134, -6.115, 3.233)
    dish(k, -0.757, 8.134, -9.765, 2.47)
    k.post(9.796, 6.04, -7, 1.213, 12.031, olive)
    k.obstacle(9.796, 6.04, -7, 2.396, 12.03, 2.396)
    k.post(9.796, 12.45, -7, 2.71, 0.827, iron)
    k.place(new T.IcosahedronGeometry(1, 4), k.matte, shell, 9.796, 14.577, -7, 3.328, 3.328, 3.328)
    for (const [x, z] of [
      [-8, 6],
      [4.94, 4.283],
    ]) {
      if (x > 0) {
        for (const [radius, y, h, color] of [
          [4.17, 0.36, 0.42, iron],
          [3.9, 0.58, 0.08, 0xcbae45],
        ]) {
          k.place(new T.CylinderGeometry(radius, radius, h, 48, 1, true), k.matte, color, x, y, z)
          k.place(new T.RingGeometry(3.48, radius, 48).rotateX(-Math.PI / 2), k.matte, color, x, y + h / 2, z)
        }
        k.post(x, 0.22, z, 3.54, 0.08, 0x090a0b, false, new T.MeshBasicMaterial())
      } else {
        k.post(x, 0.366, z, 4.173, 0.429, iron)
        k.post(x, 0.589, z, 3.898, 0.065, 0xcbae45)
        k.post(x, 0.702, z, 3.546, 0.195, 0x848673)
        k.box(x, 0.804, z, 0.091, 0.025, 7.09, iron)
      }
      const center = k.at(x, 0.476, z)
      k.physics.cylinder(center.x, center.y, center.z, 4, 0.644)
    }
  })
  return { mixer, gates, arm, shutter }
}
