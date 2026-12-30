import * as T from 'three'
import type { Kit } from '../world/Kit'

// Public command kiosks face Park North, outside the locked fence colliders.
export function terminals(k: Kit) {
  return [1, -1].map((side) => {
    const x = side * 95,
      z = -33.6
    const anchor = new T.Object3D()
    anchor.position.set(x, 1.48, z + 0.38)
    const dark = 0x1a242d,
      alloy = 0x48505a,
      trim = 0xf3af39
    k.local(x, z, 0, () => {
      k.obstacle(0, 1.16, 0, 1.31, 2.02, 0.62)
      k.shade(0, 0, 2.8, 1.6)
      k.box(0, 0.24, 0, 1.57, 0.17, 0.86, alloy)
      k.box(0, 0.69, 0, 1.02, 0.77, 0.5, dark)
      k.box(0, 1.5, 0, 1.36, 1.16, 0.56, alloy, 0, k.metal)
      k.box(0, 1.5, 0.27, 1.22, 1.01, 0.06, dark)
      k.box(0, 2.12, 0.04, 1.43, 0.1, 0.7, trim)
      k.box(0, 1.01, 0.31, 1.21, 0.09, 0.32, alloy)
      for (let j = 0; j < 5; j++) k.trim(0, 0.47 + j * 0.072, 0.251, 0.73, 0.026, 0.02, alloy)
      for (const s of [-1, 1]) {
        k.box(s * 0.584, 1.5, 0.31, 0.024, 0.74, 0.012, trim, 0, k.light, false)
        k.box(s * 0.52, 0.67, 0, 0.09, 0.7, 0.54, trim)
      }
      for (let i = 0; i < 6; i++)
        k.box(-0.42 + i * 0.092, 1.074, 0.38, 0.074, 0.044, 0.073, i === 0 ? trim : dark)
    })
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 390
    const g = canvas.getContext('2d')!
    g.fillStyle = '#0a2027'
    g.fillRect(0, 0, 512, 390)
    g.fillStyle = '#ffb331'
    g.font = '800 44px "Barlow Condensed"'
    g.fillText(side > 0 ? 'MERIDIAN   /   01' : 'COASTAL   /   02', 24, 56)
    g.strokeStyle = '#285056'
    for (let i = 0; i < 15; i++) {
      g.strokeRect(25 + i * 32, 76, 32, 204)
      if (i < 6) g.strokeRect(25, 76 + i * 34, 448, 34)
    }
    g.strokeStyle = '#64f5e5'
    g.lineWidth = 4
    g.beginPath()
    g.ellipse(220, 180, 160, 46, -0.41, 0, Math.PI * 2)
    g.stroke()
    g.beginPath()
    g.arc(245, 175, 57, 0, Math.PI * 2)
    g.stroke()
    g.fillStyle = '#f45d36'
    g.fillRect(353, 107, 20, 20)
    g.fillStyle = '#dbfff6'
    g.font = '800 50px "Barlow Condensed"'
    g.fillText(side > 0 ? 'ORBITAL TRACKING' : 'LAUNCH CONTROL', 24, 348)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const panel = new T.Mesh(new T.PlaneGeometry(1.06, 0.82), new T.MeshBasicMaterial({ map }))
    panel.position.set(x, 1.54, z + 0.31)
    k.scene.add(panel)
    let granted = false
    return Object.assign(anchor, {
      authorize(value: boolean) {
        if (side < 0 || value === granted) return
        granted = value
        g.fillStyle = value ? '#116346' : '#0a2027'
        g.fillRect(0, 288, 512, 102)
        g.fillStyle = '#dbfff6'
        g.fillText(value ? 'AUTHORIZED   /   4917' : 'ORBITAL TRACKING', 24, 348)
        map.needsUpdate = true
      },
    })
  })
}
