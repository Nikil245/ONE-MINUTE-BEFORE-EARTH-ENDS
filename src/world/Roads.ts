import { light } from '../life/Lanes'
import * as T from 'three'
import { Kit, tau } from './Kit'
import { city } from '../config'
import type { Surfaces } from './Surfaces'
import { Planting } from './Planting'

const dark = 0x30353a,
  paint = 0xf3ecda,
  yellow = 0xf8bd45
const carPaint = [0xd3cfbb, 0x8aafb2, 0x355060, 0x3c778f, 0x41464a, 0xdb9426, 0xb75236, 0xc4b7a8, 0x246d70]
export function streetLamp(k: Kit, x: number, z: number, yaw: number) {
  k.local(x, z, yaw, () => {
    k.post(0, 3.878, 0, 0.097, 7.5, dark, true)
    k.post(0, 0.56, 0, 0.172, 0.846, dark)
    k.line([0, 7.44, 0], [0, 7.97, 1.244], 0.074, dark)
    k.line([0, 7.97, 1.244], [0, 8, 2.452], 0.062, dark)
    k.sphere(0, 7.96, 2.48, 0.243, 0.117, 0.49, 0x45494a)
    k.box(0, 7.87, 2.48, 0.28, 0.051, 0.59, 0xffe5a3, 0, k.light, false)
    k.obstacle(0, 3.84, 0, 0.24, 7.54, 0.24)
    k.shade(0, 0, 0.88, 0.88)
  })
}
function hydrant(k: Kit, x: number, z: number) {
  const red = 0xbb3119
  k.post(x, 0.536, z, 0.154, 0.815, red)
  k.sphere(x, 0.939, z, 0.164, 0.133, 0.164, red)
  for (const y of [0.25, 0.85]) k.post(x, y, z, 0.186, 0.065, red)
  k.line([x - 0.226, 0.666, z], [x + 0.226, 0.666, z], 0.087, red)
  k.post(x, 1.07, z, 0.058, 0.071, dark)
  k.obstacle(x, 0.58, z, 0.351, 0.88, 0.351)
}
function traffic(k: Kit, lamps: T.MeshBasicMaterial[], street: string, speaker = false) {
  // Weatherproof public-address cabinet and slotted grille.
  if (speaker) {
    k.trim(0, 4.65, 0.14, 0.39, 0.55, 0.22, 0xb6ad94)
    k.trim(0, 4.65, 0.262, 0.33, 0.47, 0.03, 0x232b2d)
    for (let j = -3; j <= 3; j++) k.trim(0, 4.65 + j * 0.058, 0.28, 0.33, 0.018, 0.024, 0xaaa494)
    k.trim(0, 4.95, 0.15, 0.46, 0.035, 0.33, dark)
  }
  k.post(0, 2.92, 0, 0.09, 5.6, dark)
  k.post(0, 0.59, 0, 0.155, 0.92, dark)
  k.obstacle(0, 2.83, 0, 0.2, 5.65, 0.2)
  k.line([0, 5.66, 0], [4.5, 5.66, 0], 0.078, dark)
  k.line([0, 4.83, 0], [2.14, 5.66, 0], 0.047, dark)
  k.box(4.45, 5.067, 0, 0.564, 1.53, 0.39, 0xbf8426)
  k.box(4.45, 5.067, 0.207, 0.49, 1.406, 0.08, dark)
  k.box(0, 3.85, 0, 2.52, 0.483, 0.095, 0x25635b)
  k.sign(0, 3.85, 0.053, 2.48, 0.464, street, '#12504b')
  k.sign(0, 3.85, -0.053, 2.48, 0.464, street, '#12504b', '#ffffea', Math.PI)
  for (let i = 0; i < 3; i++) {
    k.box(4.45, 5.666 - 0.433 * i, 0.39, 0.42, 0.065, 0.313, dark)
    k.sphere(4.45, 5.486 - i * 0.434, 0.264, 0.154, 0.154, 0.057, 0xffffff, lamps[i])
  }
}
function drain(k: Kit, x: number, z: number) {
  k.trim(x, 0.009, z, 0.49, 0.016, 0.844, dark)
  for (let i = 0; i < 6; i++) k.trim(x, 0.021, z - 0.325 + i * 0.13, 0.45, 0.011, 0.042, 0x73716a)
}
const marking = new T.MeshStandardMaterial({
  roughness: 0.86,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -2,
})
const lines = (k: Kit, x: number, z: number, w: number, d: number, c = paint, a = 0) =>
  k.box(x, 0.006, z, w, 0.011, d, c, a, marking, false)
function crossing(k: Kit) {
  for (let j = -6; j <= 6; j++) lines(k, j * 0.849, 7.617, 0.435, 2.21)
  lines(k, -3, 9.256, 5.7, 0.206)
  // Left-turn arrow and stop line on the approaching lane.
  lines(k, -1.58, 13.54, 0.132, 2.43)
  lines(k, -2, 12.4, 0.93, 0.166)
  for (const a of [-1, 1]) lines(k, -2.294, 12.4 + a * 0.186, 0.141, 0.647, paint, a * 0.95)
}
function segment(k: Kit, z1: number, z2: number) {
  const length = z2 - z1
  for (const s of [-1, 1]) {
    lines(k, s * 0.106, (z2 + z1) / 2, 0.094, length, yellow)
    for (let t = z1 + 2; t < z2 - 1; t += 5.6) lines(k, s * 3.29, t, 0.117, 2.52)
    drain(k, s * 5.62, z1 + 2.73)
  }
  if (length > 20) {
    k.post(-2.51, 0.011, z1 + 6.825, 0.393, 0.017, 0x363136)
    k.post(-2.51, 0.023, z1 + 6.825, 0.328, 0.011, 0x665d55)
    for (let j = -2; j <= 2; j++) k.trim(-2.51 + j * 0.102, 0.032, z1 + 6.825, 0.022, 0.01, 0.428, dark)
  }
}
export function roads(k: Kit, s: Surfaces, plants: Planting) {
  k.box(0, -1.36, 0, city.coast * 2, 2.72, city.coast * 2, new T.Color(0.82, 0.865, 0.955), 0, s.road, false)
  // The avenues align with the signed stops, with a short central branch to the bridge.
  const sets = [0, 1].map(() => [0, 1, 2].map(() => new T.MeshBasicMaterial()))
  const streets = [
    'WINDWARD',
    'WEST END',
    'PARK WEST',
    'PARK EAST',
    'HARBOR ST',
    'EAST QUAY',
    'CROWN AVE',
    'KING ST',
    'PARK NORTH',
    'PARK SOUTH',
    'MARKET ST',
    'MARINA DR',
  ]
  for (const angle of [0, Math.PI / 2])
    for (const [i, x] of city.roads.entries()) {
      k.local(x * Math.round(Math.cos(angle)), -x * Math.round(Math.sin(angle)), angle, () => {
        const junctions = [...city.roads]
        if (angle && x > 0) junctions.splice(3, 0, 0)
        for (let j = 0; j < junctions.length; j++) {
          const z = junctions[j]
          for (const a of [0, Math.PI]) k.local(0, z, a, () => crossing(k))
          if (j < junctions.length - 1) segment(k, z + 9.65, junctions[j + 1] - 9.65)
          if (!angle) {
            k.local(-7, z + 7, 0, () => traffic(k, sets[0], streets[i], true))
            k.local(7, z - 7, Math.PI / 2, () => traffic(k, sets[1], streets[j + 6]))
          }
        }
        segment(k, -148.89, -139.61)
        segment(k, 139.61, 148.89)
        for (const z of city.blocks) {
          if (angle && x > 0 && !z) continue
          for (const side of [-1, 1]) {
            streetLamp(k, side * 6.78, z + side * 11, (-side * Math.PI) / 2)
            if (!(x === 26 && angle && !z)) {
              const spot = z + side * (2 + k.rand() * 6)
              const atEntrance = angle && x === 26 && Math.abs(z) === 104 && side > 0
              const color = k.pick(carPaint)
              // Local z runs along the kerb. Keep both candidate stalls clear of all park gates.
              const canPark = (along: number) =>
                !atEntrance && !(Math.abs(x) === 26 && side === -Math.sign(x) && Math.abs(along) < 4.5)
              if (canPark(spot)) k.car(side * 4.69, spot, (side * Math.PI) / 2, color)
              if (k.rand() < 0.37) {
                const second = k.pick(carPaint)
                if (canPark(spot - side * 10.5))
                  k.car(side * 4.69, spot - side * 10.5, (side * Math.PI) / 2, second)
              }
            }
            if (k.rand() < 0.34) hydrant(k, side * 6.63, z - 7.5 * side)
          }
        }
      })
    }
  for (const [i, z] of [-130, -78, -26].entries()) {
    if (z !== -26) k.local(0, z, 0, () => crossing(k))
    k.local(0, z, Math.PI, () => crossing(k))
    segment(k, z === -130 ? -149 : z - 42.35, z - 9.65)
    k.local(-7, z - 7, Math.PI, () => traffic(k, sets[0], 'BRIDGE AVE'))
    if (i < 2)
      for (const side of [-1, 1]) {
        streetLamp(k, side * 6.8, z + 13, (-side * Math.PI) / 2)
        streetLamp(k, side * 6.8, z + 37, (-side * Math.PI) / 2)
        k.car(side * 4.68, z + 19, (side * Math.PI) / 2, k.pick(carPaint))
        k.car(side * 4.68, z + 29, (side * Math.PI) / 2, k.pick(carPaint))
      }
    for (const side of [-1, 1]) k.car(side * 13.1, z + side * 4.72, side < 0 ? 0 : Math.PI, k.pick(carPaint))
  }
  for (let i = -6; i <= 6; i++) lines(k, 0, -26 + i * 0.849, 2.63, 0.428)
  for (const x of city.blocks)
    for (const z of city.blocks) {
      const cut = x === 0 && z < 0
      for (const side of cut ? [-1, 1] : [0]) {
        const w = cut ? 14 : 40,
          dx = x + side * 13
        k.box(dx, 0.069, z, w, 0.162, 40, new T.Color(1.61, 1.68, 1.75), 0, s.path, false)
        k.obstacle(dx, city.ground / 2, z, w, city.ground, 40)
        for (let i = 0; i < 4; i++)
          k.local(dx, z, (i * tau) / 4, () => {
            const l = i % 2 ? 40 : w,
              d = i % 2 ? w : 40
            k.box(0, 0.088, d / 2 - 0.103, l, 0.179, 0.207, 0xbdb3a3, 0, k.matte, false)
            for (let j = -l / 2 + 1.56; j < l / 2; j += 1.56)
              k.trim(j, 0.09, d / 2 - 0.097, 0.029, 0.183, 0.216, 0x94877a)
            if (l === 40 && (x || z) && !(Math.abs(x) === 104 && z === -52)) {
              for (const offset of [-9, 8]) {
                if (k.rand() < 0.78) plants.tree(offset, d / 2 - 1.86, 0.63 + k.rand() * 0.246)
              }
            }
          })
      }
    }
  // Timber poles run along the two residential alleys.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side * 85.762,
        z = 38 + i * 16
      k.post(x, 4.478, z, 0.134, 8.67, 0x6b4b35, true)
      k.obstacle(x, 4.48, z, 0.255, 8.68, 0.255)
      k.box(x, 8.496, z, 1.93, 0.116, 0.183, 0x4b3827)
      for (const dx of [-0.738, 0.738]) {
        k.post(x + dx, 8.648, z, 0.087, 0.241, 0x49423b)
        if (i === 5) continue
        for (let j = 0; j < 6; j++) {
          const wire = (u: number): [number, number, number] => [
            x + dx,
            8.722 - 0.78 * Math.sin((Math.PI * u) / 6),
            z + (16 * u) / 6,
          ]
          k.line(wire(j), wire(j + 1), 0.018, 0x29282a, false, true)
        }
      }
    }
  }
  return (time: number) => {
    sets.forEach((set, i) => {
      const on = light(time, i === 1)
      set.forEach((m, j) =>
        m.color.setHex([0xff2510, 0xffad12, 0x24fc9d][j]).multiplyScalar(j === on ? 3.8 : 0.045),
      )
    })
  }
}
