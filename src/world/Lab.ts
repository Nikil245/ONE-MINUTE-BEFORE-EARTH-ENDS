import * as T from 'three'
import type { Kit } from './Kit'
import { V, tau } from './Kit'
import { Assembly, Sublevel, steel, ink, amber, readout, display } from './Sublevel'
import portrait from './prints/portrait.jpg'
import park from './prints/central-park.jpg'
import facility from './prints/research-facility.jpg'

function images() {
  const card = display((g) => {
    g.fillStyle = '#e9e6da'
    g.fillRect(0, 0, 768, 384)
    g.fillStyle = '#233449'
    g.fillRect(0, 0, 768, 73)
    g.fillStyle = '#fffbe8'
    g.font = '800 46px "Barlow Condensed"'
    g.fillText('MERIDIAN    /    RESEARCH', 28, 53)
    g.fillStyle = '#203a4d'
    g.font = '800 70px "Barlow Condensed"'
    g.fillText('DR. ADRIAN VALE', 262, 170, 470)
    g.font = '800 36px "Barlow Condensed"'
    g.fillText('LEAD TEMPORAL PHYSICIST', 263, 229)
    g.fillText('B1    /    001', 263, 335)
    for (let i = 0; i < 43; i++) g.fillRect(484 + i * 5, 286, 1 + ((i * 7) % 4), 60)
    const photo = new Image()
    photo.onload = () => {
      g.drawImage(photo, 26, 95, 205, 256)
      card.map!.needsUpdate = true
    }
    photo.src = portrait
  })
  const photos = [park, facility].map((url) => {
    const map = new T.TextureLoader().load(url)
    map.colorSpace = T.SRGBColorSpace
    return new T.MeshBasicMaterial({ map })
  })
  return { card, photos }
}

function simulation(room: Sublevel) {
  const anchor = new T.Group()
  anchor.position.set(0, 2.22, -2.86)
  room.add(anchor)
  const neon = new T.MeshBasicMaterial({ color: new T.Color(0.12, 2.37, 4.9) })
  const rotor = new Assembly(anchor)
  const torus = (r: number, width: number, material: T.Material) => {
    const band = new T.Mesh(new T.TorusGeometry(r, width, 10, 112), material)
    anchor.add(band)
    return band
  }
  torus(1.85, 0.155, new T.MeshStandardMaterial({ color: steel, metalness: 0.7 }))
  torus(1.69, 0.036, neon)
  torus(1.47, 0.014, neon).rotation.y = 0.61
  torus(1.37, 0.01, neon).rotation.x = -0.6
  for (let i = 0; i < 60; i++) {
    const a = (i * tau) / 60
    const major = i % 5 === 0
    rotor.part(
      Math.sin(a) * 1.85,
      Math.cos(a) * 1.85,
      0.12,
      major ? 0.23 : 0.09,
      major ? 0.42 : 0.19,
      0.22,
      major ? steel : ink,
    ).rotation.z = -a
    rotor.part(
      Math.sin(a) * 1.85,
      Math.cos(a) * 1.85,
      0.24,
      0.04,
      major ? 0.3 : 0.12,
      0.04,
      major ? amber : 0x64edff,
      true,
    ).rotation.z = -a
  }
  rotor.seal()
  const globe = new T.Mesh(
    new T.SphereGeometry(0.91, 64, 42),
    new T.MeshBasicMaterial({ color: 0x104697, transparent: true, opacity: 0.57 }),
  )
  const grid = new T.Mesh(
    new T.SphereGeometry(0.922, 28, 18),
    new T.MeshBasicMaterial({ color: 0x58dbff, wireframe: true, transparent: true, opacity: 0.24 }),
  )
  globe.add(grid)
  anchor.add(globe)
  // Hand-drawn geographic silhouettes projected to latitude and longitude.
  const map = display((g) => {
    g.fillStyle = '#002355'
    g.fillRect(0, 0, 768, 384)
    g.fillStyle = '#68f8ff'
    g.translate(384, 192)
    g.scale(768 / 360, -384 / 180)
    for (const path of [
      'M-18 15L-7 35 11 37 32 31 44 12 52 11 42 -3 35 -24 21 -35 12 -18 9 4 -5 4Z',
      'M-10 36L-7 46 9 57 24 70 33 64 60 69 104 77 172 67 175 58 142 50 124 30 107 19 105 5 96 9 88 23 78 7 68 25 52 27 46 16 34 33 24 42 13 39 8 45Z',
      'M-168 66L-145 71 -105 72 -93 60 -66 57 -52 48 -78 39 -82 26 -96 29 -86 13 -77 9 -91 14 -110 24 -124 48 -140 60 -165 55Z',
      'M-80 9L-65 12 -50 1 -35 -7 -48 -26 -58 -38 -69 -55 -75 -20 -82 -5Z',
      'M112 -21L130 -11 140 -17 144 -12 154 -28 148 -39 131 -31 115 -35Z',
      'M-56 60L-71 77 -27 83 -19 72Z',
    ])
      g.fill(new Path2D(path))
  })
  globe.material.map = map.map
  globe.material.color.setRGB(0.62, 1.9, 2.4)
  const rock = new T.Mesh(
    new T.DodecahedronGeometry(0.137),
    new T.MeshBasicMaterial({ color: new T.Color(5, 0.52, 0.08) }),
  )
  anchor.add(rock)
  return (t: number, power: number) => {
    rotor.rotation.z = 0.16 * t
    globe.rotation.y = -1.5 + t * 0.31
    globe.rotation.z = 0.41
    rock.position.set(1.14 * Math.sin(t * 1.6), 0.77 * Math.sin(t * 1.6), 1.23 * Math.cos(t * 1.6))
    rock.rotation.set(2 * t, t, 0)
    neon.color.setRGB(0.12, 2.37, 4.9).multiplyScalar(power)
    globe.scale.setScalar(Math.max(0.001, power))
    rock.scale.setScalar(Math.max(0.001, power))
    rotor.visible = power > 0.1
  }
}

export function lab(k: Kit) {
  const { card, photos } = images()
  const casework = new Assembly(k.scene, 99, 0.15, 71)
  casework.part(0, 0.48, 0, 1.43, 0.93, 0.63, 0x564638)
  casework.part(0, 0.97, 0, 1.59, 0.08, 0.77, steel)
  casework.part(0, 1.09, 0, 0.91, 0.16, 0.49, ink)
  casework.part(0, 1.39, -0.21, 0.91, 0.59, 0.087, steel)
  for (const x of [-0.33, 0.33]) casework.part(x, 1.1, 0.25, 0.096, 0.14, 0.03, amber, true)
  casework.panel(0, 1.41, -0.15, 0.68, 0.34, card)
  casework.panel(0, 0.65, 0.32, 1.14, 0.49, readout('LOST PROPERTY', 'MERIDIAN', '#ffba47'))
  casework.seal()
  k.obstacle(99, 0.9, 71, 1.56, 1.56, 0.79)
  const room = new Sublevel(k.scene, 111, -51, 0x309dff)
  const b = room.part.bind(room)
  // Interior floor, containment walls, instrument banks, console and reactor.
  const wall = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    k.obstacle(111 + x, y - 18, z - 51, w, h, d)
  wall(0, -0.132, 0, 10, 0.3, 12)
  wall(0, 2.4, -3.8, 4.46, 4.8, 3.68)
  wall(0, 0.62, -1.28, 2.55, 1.24, 0.79)
  wall(0, 2.4, 5.6, 10, 4.8, 0.3)
  wall(0, 2.4, -5.6, 10, 4.8, 0.3)
  for (const side of [-1, 1]) {
    wall(side * 4, 2.4, 0, 1.94, 4.8, 11)
    wall(side * 3.18, 2, -4, 1.79, 4, 2.4)
    for (let i = 0; i < 4; i++) {
      const x = side * 3.66,
        z = i * 2.23 - 3.7
      b(x, 1.57, z, 1.16, 3.14, 1.93, steel)
      b(x, 1.65, z, 1.25, 2.69, 1.74, ink)
      for (let j = 0; j < 10; j++) {
        b(x, 0.53 + j * 0.24, z, 1.32, 0.17, 1.48, steel)
        b(x, 0.54 + j * 0.24, z + 0.53, 1.35, 0.044, 0.12, j % 4 ? 0x4ceafb : amber, true)
      }
      for (const a of [-1, 1]) b(x + a * 0.38, 3.75, z, 0.09, 1.23, 0.09, steel, false, true)
    }
    b(side * 2.54, 1.96, -3.25, 0.32, 3.91, 0.65, ink)
    b(side * 2.54, 1.94, -2.9, 0.07, 3.38, 0.04, 0x339eff, true)
    b(side * 2.8, 1.88, -2.83, 1.04, 1.37, 0.14, steel)
    for (let i = 0; i < 2; i++)
      room.panel(
        side * 2.8,
        1.56 + i * 0.64,
        -2.75,
        0.93,
        0.57,
        readout(i ? 'VALE + CHEN' : 'TRIGGER   /   B1', side < 0 ? '60.000 S' : 'IMPACT'),
      )
    b(side * 1.32, 0.69, -2.87, 0.35, 1.38, 0.8, steel)
    b(side * 1.27, 2.14, 5.38, 2.49, 4.24, 0.09, steel)
  }
  room.panel(0, 1.94, 5.29, 1.43, 0.7, readout('LIFT   /   01', 'SURFACE')).rotation.y = Math.PI
  b(0, 0.48, -2.87, 1.24, 0.92, 1.24, ink, false, true)
  b(0, 0.92, -2.87, 1.27, 0.09, 1.27, 0x309dff, true, true)
  b(0, 0.57, -1.28, 2.44, 1.14, 0.69, steel)
  b(0, 1.14, -1.28, 2.6, 0.11, 0.81, ink)
  b(0, 0.68, -0.91, 2.26, 0.49, 0.04, ink)
  room.panel(0, 0.7, -0.876, 1.86, 0.41, readout('PROJECT   /   CHRONOS', 'PERSONAL LOG'))
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.8
    b(x, 1.42, -1.36, 0.766, 0.482, 0.05, 0xebe5cb)
    room.panel(x, 1.43, -1.326, 0.726, 0.39, i === 1 ? card : photos[i / 2])
  }
  for (let i = 0; i < 21; i++)
    b(-1.12 + i * 0.11, 1.21, -1.04, 0.071, 0.036, 0.097, i % 4 ? steel : 0x4ceaff, i % 4 === 0)
  b(-2.09, 1, -1.63, 1.31, 2, 0.39, ink)
  wall(-2.09, 1, -1.63, 1.31, 2, 0.39)
  b(-2.09, 1.98, -1.41, 1.26, 0.035, 0.04, amber, true)
  room.panel(-2.09, 1.53, -1.41, 1.22, 0.74, readout('TIDAL   /   DEFLECTION', 'TRAJECTORY', '#ffd47a'))
  for (let i = 0; i < 8; i++)
    b(-2.5 + 0.12 * i, 0.98, -1.39, 0.074, 0.05, 0.06, i === 0 ? amber : steel, i === 0)
  const spin = simulation(room)
  room.seal()
  return { room, spin, feet: V(111, -17.96, -48), exit: V(107, 0.171, -41.93) }
}
