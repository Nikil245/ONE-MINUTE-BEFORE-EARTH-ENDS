import * as T from 'three'
import type { Kit } from './Kit'
import { V } from './Kit'
import { Assembly, Sublevel, leaves, steel, ink, amber, readout, display } from './Sublevel'
const s = T.MathUtils.smoothstep

function interior(scene: T.Scene) {
  const room = new Sublevel(scene, 78, -144, 0xff662b)
  const b = room.part.bind(room)
  const door = new Assembly(room, 0, 0, -5.02)
  const close = leaves(door)
  b(0, 1.55, -5.29, 3.64, 3.24, 0.31, ink)
  room.panel(0, 3.64, -5.32, 2.46, 1.12, readout('SECTOR   /   NORTHEAST', 'VAULT   07', '#ffbb55'))
  const live = readout('NETWORK   /   09', 'UPLINK   OK')
  const lost = readout('SURFACE   /   00', 'SIGNAL LOST', '#ff5326')
  const screens: T.Mesh<T.PlaneGeometry, T.Material>[] = []
  for (const side of [-1, 1]) {
    const x = side * 2.92
    b(x, 0.53, -4.24, 1.92, 1, 0.82, steel)
    b(x, 1.08, -4.15, 2, 0.11, 1.1, ink)
    for (let i = 0; i < 7; i++)
      b(x - 0.68 + i * 0.21, 1.15, -3.93, 0.13, 0.06, 0.13, i % 3 ? steel : amber, true)
    b(x, 1.94, -4.52, 2, 1.25, 0.3, ink)
    screens.push(room.panel(x, 1.94, -4.36, 1.85, 1, live))
    // Extractor fans, hub, blades and safety louvres
    b(x, 3.54, -5.02, 0.77, 0.48, 0.77, ink, false, true).rotation.x = Math.PI / 2
    for (let j = 0; j < 9; j++) {
      const a = (j * Math.PI * 2) / 9
      b(x + 0.4 * Math.cos(a), 3.54 + 0.4 * Math.sin(a), -4.75, 0.58, 0.19, 0.05, steel).rotation.z = a + 0.42
      b(x, 3.02 + j * 0.13, -4.65, 1.31, 0.022, 0.03, ink)
    }
    b(x, 3.54, -4.7, 0.19, 0.13, 0.19, 0x898d89, false, true).rotation.x = Math.PI / 2
    for (let i = 0; i < 4; i++) b(side * 3.81, 1.6, -3.34 + i * 1.68, 0.107, 3.18, 0.11, steel)
    for (let j = 0; j < 4; j++) {
      b(side * 3.63, 0.29 + j * 0.78, -0.82, 1.19, 0.075, 5.22, steel)
      for (let i = 0; i < 6; i++) {
        const z = -2.97 + 0.855 * i,
          y = 0.66 + j * 0.78
        if (side < 0 && i % 2 === 0) {
          for (let l = -1; l <= 1; l++) {
            b(-3.29, y, z + l * 0.232, 0.104, 0.58, 0.104, 0x7c9e98, false, true)
            b(-3.29, y + 0.32, z + l * 0.232, 0.052, 0.074, 0.052, amber, false, true)
            b(-3.29, y, z + l * 0.232, 0.107, 0.17, 0.107, 0xe1e4c9, false, true)
          }
        } else {
          b(side * 3.59, y, z, 0.97, 0.55, 0.76, j % 2 ? 0x727054 : 0x92815e)
          b(side * 3.59, y + 0.245, z, 1, 0.086, 0.8, ink)
          for (const dz of [-0.24, 0.24]) b(side * 3.59, y, z + dz, 1, 0.56, 0.054, 0x493e38)
          b(side * 3.085, y, z, 0.04, 0.15, 0.26, 0xe8d9ba)
          if (i % 2) {
            b(side * 3.05, y, z, 0.04, 0.18, 0.06, 0xb61109)
            b(side * 3.05, y, z, 0.04, 0.06, 0.18, 0xb61109)
          }
        }
      }
    }
  }
  const paper = room.panel(-2.57, 1.198, -4.03, 0.66, 0.41, readout('B1   /   DISTRIBUTION', 'A. VALE'))
  paper.rotation.set(-1.51, 0, 0.24)
  room.seal()
  const outage = screens.map((screen) => {
    const m = room.panel(screen.position.x, screen.position.y, screen.position.z, 1.85, 1, lost)
    return m
  })
  return {
    room,
    sample: (t: number) => {
      close(1 - s(t, 0, 1))
      for (const screen of screens) screen.visible = t < 3
      for (const screen of outage) screen.visible = t >= 3
    },
  }
}

export function vault(k: Kit) {
  const board = new Assembly(k.scene, 35.45, 0.15, -85.4)
  const b = board.part.bind(board)
  for (const x of [-1, 1]) b(x, 1.41, 0, 0.13, 2.82, 0.18, ink)
  b(0, 1.68, 0, 2.5, 1.96, 0.28, steel)
  b(0, 2.75, 0, 2.76, 0.13, 0.57, amber)
  b(0, 2.62, 0.18, 2.32, 0.054, 0.08, amber, true)
  board.panel(
    0,
    1.7,
    0.15,
    2.36,
    1.71,
    display((g) => {
      g.fillStyle = '#132531'
      g.fillRect(0, 0, 768, 384)
      g.fillStyle = '#ffb631'
      g.font = '800 86px "Barlow Condensed"'
      g.fillText('CIVIL DEFENSE', 36, 94)
      g.fillStyle = '#fff6ec'
      g.font = '800 58px "Barlow Condensed"'
      g.fillText('EVACUATION ORDER   /   07', 36, 180)
      g.fillRect(36, 214, 690, 4)
      g.fillText('NORTHEAST QUAY    →', 36, 303)
    }),
  )
  board.seal()
  k.obstacle(35.45, 1.48, -85.4, 2.52, 2.7, 0.34)
  const shell = new Assembly(k.scene, 78, 0.16, -142.2)
  const h = shell.part.bind(shell)
  h(0, 1.87, -3.35, 6, 3.75, 0.52, ink)
  h(0, 3.52, -1.51, 6.22, 1, 3.97, 0x787974)
  for (const side of [-1, 1]) {
    h(side * 2.35, 1.61, -1.47, 1.49, 3.4, 3.7, 0x777874)
    h(side * 2.88, 1.56, 0.14, 0.34, 3.65, 1.18, steel).rotation.x = -0.23
    h(side * 1.71, 1.46, 0.4, 0.095, 2.75, 0.11, amber, true)
    for (let i = 0; i < 9; i++) h(side * 2.29, 2.2 + i * 0.07, 0.41, 0.72, 0.039, 0.095, ink)
    h(side * 2.32, 4.16, -0.24, 0.23, 0.31, 0.23, 0xff2211, true, true)
    h(side * 2.32, 4.024, -0.24, 0.29, 0.11, 0.29, ink, false, true)
    for (let i = 0; i < 4; i++) h(side * 1.42, 2.78, -0.48 - i * 0.71, 0.1, 0.06, 0.64, amber, true)
  }
  shell.panel(0, 3.49, 0.49, 2.42, 0.74, readout('CONTINUITY   /   NE', 'VAULT   07', '#ffa044'))
  h(-2.23, 1.36, 0.47, 0.63, 0.96, 0.21, ink)
  h(-2.23, 1.62, 0.59, 0.46, 0.21, 0.025, 0x65ffca, true)
  for (let i = -1; i <= 1; i++)
    for (let j = 0; j < 4; j++) h(-2.23 + i * 0.14, 1 + j * 0.132, 0.61, 0.111, 0.097, 0.046, 0xc5cfcd)
  h(0, 2.98, -1.8, 2.84, 0.06, 1.88, 0xffae57, true)
  // Recessed lift car inside the blast doors.
  for (const side of [-1, 1]) {
    h(side * 0.71, 1.45, -2.89, 1.38, 2.86, 0.14, steel)
    h(side * 0.71, 1.23, -2.804, 1.28, 0.08, 0.05, amber, true)
    h(side * 1.42, 1.1, -1.55, 0.065, 0.07, 2.56, amber, true)
    h(side * 1.42, 1.36, -1.55, 0.064, 0.08, 2.56, steel)
    h(side * 1.12, 0.09, -1.35, 0.06, 0.02, 2.7, amber, true)
  }
  h(0, 0.04, -1.48, 3, 0.085, 2.96, steel)
  shell.panel(0, 1.85, -2.785, 1.6, 0.65, readout('LIFT   /   07', '−18 M', '#ffb348'))
  shell.seal()
  const open = leaves(shell)
  k.obstacle(78, 2, -143.75, 6.26, 4, 4.36)
  const inside = interior(k.scene)
  return {
    open,
    ...inside,
    shoot(t: number, c: T.PerspectiveCamera) {
      inside.sample(t)
      if (t < 3) inside.room.aim(c, -1.5 + t * 0.51, 2.08, 4.87 - t * 0.75, 0, 1.64, -3)
      else inside.room.aim(c, 1.7 - (t - 6.2) * 0.4, 1.69, 1.92 - (t - 6.2) * 0.39, 1.35, 1.45, -3.52)
    },
    feet: V(78, -17.97, -145.66),
  }
}
