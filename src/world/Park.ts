import * as T from 'three'
import { Kit, tau } from './Kit'
import type { Planting } from './Planting'
import type { Surfaces } from './Surfaces'
import { fountain } from './Fountain'

const iron = 0x293732,
  cap = 0xe9cfad
export function bench(k: Kit, x: number, z: number, a: number) {
  k.local(x, z, a, () => {
    k.shade(0, 0, 3.55, 1.52, 0.194)
    k.obstacle(0, 0.584, 0, 2.02, 0.89, 0.64)
    for (let i = 0; i < 5; i++) {
      k.box(0, 0.617, -0.22 + i * 0.116, 2.06, 0.068, 0.101, 0xb66c36)
      if (i < 3) k.box(0, 0.83 + i * 0.151, -0.29 - i * 0.026, 2.06, 0.131, 0.082, 0xa95d2d)
    }
    for (const s of [-0.82, 0.82]) {
      k.line([s, 0.17, 0.23], [s, 0.567, 0.15], 0.054, iron)
      k.line([s, 0.17, -0.26], [s, 0.58, -0.11], 0.063, iron)
      k.line([s, 0.56, -0.19], [s, 1.25, -0.366], 0.044, iron)
      k.box(s, 0.56, 0, 0.106, 0.063, 0.63, iron)
      k.line([s, 0.65, 0.2], [s, 0.84, 0.15], 0.031, iron)
      k.line([s, 0.84, 0.15], [s, 0.87, -0.29], 0.039, iron)
    }
  })
}
const lamp = new T.CylinderGeometry(0.292, 0.18, 0.47, 6)
const lampCap = new T.ConeGeometry(0.355, 0.219, 6)
export function lantern(k: Kit, x: number, z: number) {
  k.shade(x, z, 0.95, 0.99, 0.194)
  k.obstacle(x, 1.78, z, 0.21, 3.4, 0.21)
  for (const [h, r, l] of [
    [0.24, 0.173, 0.18],
    [0.55, 0.123, 0.57],
    [0.87, 0.132, 0.09],
    [1.849, 0.068, 2.17],
    [2.78, 0.121, 0.105],
    [2.89, 0.212, 0.093],
    [3.393, 0.344, 0.068],
    [3.65, 0.064, 0.12],
  ]) {
    k.post(x, h, z, r, l, iron)
  }
  k.place(lamp, k.light, 0xffdda4, x, 3.152, z)
  k.place(lampCap, k.matte, iron, x, 3.526, z)
  for (let i = 0; i < 6; i++) {
    const ax = Math.sin((i * tau) / 6),
      az = Math.cos((i * tau) / 6)
    k.line([x + 0.19 * ax, 2.933, z + 0.19 * az], [x + 0.298 * ax, 3.39, z + 0.298 * az], 0.018, iron)
  }
}
export function bin(k: Kit, x: number, z: number) {
  k.post(x, 0.597, z, 0.27, 0.877, iron)
  for (let i = 0; i < 10; i++)
    k.trim(
      x + 0.26 * Math.sin((i * tau) / 10),
      0.58,
      z + 0.26 * Math.cos((i * tau) / 10),
      0.065,
      0.68,
      0.05,
      0x566463,
      (i * tau) / 10,
    )
  k.post(x, 1.043, z, 0.315, 0.075, 0x181e24)
  k.post(x, 1.09, z, 0.231, 0.03, 0x101211)
  k.obstacle(x, 0.58, z, 0.59, 0.87, 0.59)
}
export function park(k: Kit, s: Surfaces, plants: Planting) {
  k.box(0, 0.099, 0, 39.82, 0.125, 39.82, new T.Color(1.94, 1.76, 1.46), 0, s.paving, false)
  for (const [r1, r2, c] of [
    [4.14, 4.27, 0xa28974],
    [6.91, 7.04, 0x8d7357],
    [7.05, 7.22, cap],
  ]) {
    k.place(new T.RingGeometry(r1, r2, 96).rotateX(-Math.PI / 2), k.matte, c, 0, 0.171, 0, 1, 1, 1, 0, false)
  }
  for (let i = 0; i < 4; i++)
    k.local(0, 0, (i * Math.PI) / 2, () => {
      for (const side of [-1, 1]) {
        const pts: T.Vector2[] = []
        const aMin = Math.asin(1.96 / 7.22),
          aMax = Math.PI / 4 - Math.asin(1.19 / 7.22)
        for (let j = 0; j < 10; j++) {
          const a = aMin + ((aMax - aMin) * j) / 9
          pts.push(new T.Vector2(side * Math.sin(a) * 7.22, -Math.cos(a) * 7.22))
        }
        pts.push(new T.Vector2(side * 15.9, -17.58), new T.Vector2(side * 1.96, -17.58))
        const grass = new T.ShapeGeometry(new T.Shape(pts)).rotateX(-Math.PI / 2)
        k.place(grass, s.grass, new T.Color(0.81, 1.68, 0.61), 0, 0.165, 0, 1, 1, 1, 0, false)
        for (let j = 0; j < pts.length; j++) {
          const a = pts[j],
            b = pts[(j + 1) % pts.length]
          k.box(
            (a.x + b.x) / 2,
            0.172,
            -(a.y + b.y) / 2,
            0.142,
            0.076,
            a.distanceTo(b) + 0.055,
            cap,
            Math.atan2(a.x - b.x, b.y - a.y),
          )
        }
        for (let j = 0; j < 16; j++)
          plants.bush((3.05 + j * 0.794) * side, 16.91, 0.62 + k.rand() * 0.21, 0.183)
        for (let j = 0; j < 7; j++) plants.flowers(side * (3.18 + j * 0.67), 7.41 + 0.44 * j, 0.56)
        for (let j = 0; j < 9; j++) plants.flowers(side * (2.72 + k.rand() * 0.54), 9 + j * 0.82, 0.48)
        for (let j = 0; j < 5; j++)
          plants.bush(side * (7.4 + j * 0.97), 10.1 + j * 1.02, 0.32 + k.rand() * 0.48, 0.195)
        plants.pine(11.22 * side, 14.98, 2.66 + 1.23 * k.rand())
        plants.tree(side * 6.56, 12.39, 1.09 + 0.24 * k.rand(), true)
        plants.bush(side * 3.91, 14.96, 0.89, 0.2)
        bench(k, side * 3.95, 6.18, Math.PI + side * 0.567)
        lantern(k, side * 2.329, 7.836)
        for (const dx of [2.17, 5.66]) {
          k.box(side * dx, 0.74, 17.39, 0.57, 1.16, 0.57, 0xb0997e)
          k.box(side * dx, 1.35, 17.39, 0.733, 0.155, 0.733, cap)
          k.box(side * dx, 0.309, 17.39, 0.718, 0.29, 0.718, 0xc0a68a)
        }
        k.box(side * 3.915, 0.522, 17.39, 3.4, 0.73, 0.398, 0xb29a83)
        k.box(side * 3.915, 0.928, 17.39, 3.46, 0.106, 0.498, cap)
        k.obstacle(side * 4, 0.716, 17.39, 4.35, 1.125, 0.64)
        k.obstacle(side * 10.58, 0.452, 16.94, 9.44, 0.54, 1.06)
      }
      bin(k, 2.96, 18.051)
    })
  fountain(k, s)
}
