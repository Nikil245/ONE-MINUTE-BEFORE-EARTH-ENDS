import * as T from 'three'
import { Kit, standard, V } from './Kit'
import type { Surfaces } from './Surfaces'
import type { Planting } from './Planting'
import { city } from '../config'

const walls = [0xc79774, 0xbb6e54, 0xdfb477, 0x9e5340, 0xa2a68e, 0xe1c299, 0xc4ae91, 0xa18a70, 0xb9866a]
const trim = [0xc6b498, 0xd3c1a6, 0x997a60, 0xbab09a, 0xc6a989, 0x928776]
const fabrics = [0x16635a, 0xa33529, 0x2f5566, 0x9c3522, 0xc18429]
const names = [
  'SALT & RYE',
  'AURORA',
  'LA MAR',
  'NORTH STAR',
  'PARK CAFÉ',
  'BELLA VITA',
  'MONARCH',
  'SUNDIAL',
  'CINEMA',
  'COPPER & CO',
  'MARLOW',
  'EAST BAY',
  'FLORA',
  'QUAY BOOKS',
  'ARCADE',
]
const frame = 0x37363a,
  roof = 0x766e65
const panes = [0x597f96, 0x53666a, 0x3c5266, 0x9a8979, 0x405669, 0x789bad, 0x374758, 0x355172]
export function ac(k: Kit, x: number, y: number, z: number, size = 1) {
  k.box(x, y, z, 1.02 * size, 0.669 * size, 0.44 * size, 0xb8b6a7)
  k.trim(x, y, z + 0.23 * size, 0.79 * size, 0.47 * size, 0.06, frame)
  for (let j = -2; j <= 2; j++)
    k.trim(x, y + j * 0.083 * size, z + 0.267 * size, 0.81 * size, 0.024 * size, 0.046, 0x8d8c81)
}
function billboard(k: Kit, y: number, d: number, variant: number) {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 360
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, 0, 360)
  const warm = variant % 2
  grad.addColorStop(0, warm ? '#772734' : '#103452')
  grad.addColorStop(1, warm ? '#f99d53' : '#45a59c')
  g.fillStyle = grad
  g.fillRect(0, 0, 768, 360)
  g.fillStyle = '#ffd475'
  g.beginPath()
  g.arc(582, 138, 87, 0, Math.PI * 2)
  g.fill()
  for (let i = 0; i < 3; i++) {
    g.fillStyle = ['#7e6560', '#37424a', '#192837'][i]
    g.beginPath()
    g.moveTo(0, 360)
    for (let j = 0; j <= 16; j++)
      g.lineTo(j * 48, 200 + i * 31 + Math.sin(j * 1.149 + i) * 24 - k.rand() * 60)
    g.lineTo(768, 360)
    g.fill()
  }
  g.fillStyle = '#fff4d8'
  g.font = '800 98px "Barlow Condensed"'
  g.fillText(warm ? 'SOLSTICE' : 'HORIZON', 42, 126)
  g.font = '600 22px "Manrope Variable"'
  g.fillText(warm ? 'F I L M   F E S T I V A L' : 'A I R L I N E S', 47, 170)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  const panel = standard({ map, emissiveMap: map, emissive: 0x898989 })
  const alert = c.cloneNode() as HTMLCanvasElement
  const ink = alert.getContext('2d')!
  ink.fillStyle = '#b5090a'
  ink.fillRect(0, 0, 768, 360)
  ink.strokeStyle = ink.fillStyle = '#fff2da'
  ink.lineWidth = 9
  ink.strokeRect(12, 12, 744, 336)
  ink.stroke(new Path2D('M56 214 L133 75 L210 214 Z'))
  ink.textAlign = 'center'
  ink.font = '800 106px "Barlow Condensed"'
  ink.fillText('!', 133, 196)
  ink.fillText('EMERGENCY', 480, 183, 478)
  ink.font = '800 76px "Barlow Condensed"'
  ink.fillText('COLLISION IMMINENT', 384, 303, 690)
  const warning = new T.CanvasTexture(alert)
  warning.colorSpace = T.SRGBColorSpace
  panel.userData.warning = warning
  panel.onBeforeCompile = (shader) => {
    shader.uniforms.clock = k.time
    shader.uniforms.warning = { value: warning }
    shader.uniforms.broadcast = k.broadcast
    shader.fragmentShader =
      'uniform float clock,broadcast; uniform sampler2D warning;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      #include <emissivemap_fragment>
      diffuseColor.rgb*=1.-broadcast;
      totalEmissiveRadiance=mix(totalEmissiveRadiance,texture2D(warning,vMapUv).rgb*vec3(2.6,1.4,1.1),broadcast);
      totalEmissiveRadiance+=.09*(1.-smoothstep(.0,.07,abs(vMapUv.y-fract(clock*.167))));
    `,
      )
  }
  for (const x of [-2.55, 2.55]) k.box(x, y + 1.53, d - 0.36, 0.156, 3.23, 0.17, frame)
  k.box(0, y + 2.75, d - 0.36, 7.46, 3.63, 0.259, frame)
  k.place(new T.PlaneGeometry(7.22, 3.39), panel, 0xffffff, 0, y + 2.75, d - 0.219)
}
function escape(k: Kit, x: number, z: number, n: number) {
  k.local(x, z, 0, () => {
    for (let i = 0; i < n; i++) {
      const y = 5.194 + i * 3.24
      k.box(0, y, 0.74, 3.093, 0.12, 1.19, frame)
      for (const h of [0.42, 0.95]) k.box(0, y + h, 1.312, 3.1, 0.049, 0.053, frame)
      for (let j = -6; j <= 6; j++) k.trim(j * 0.25, y + 0.483, 1.31, 0.043, 0.96, 0.046, frame)
      for (const side of [-1, 1]) {
        k.trim(side * 1.516, y + 0.936, 0.733, 0.053, 0.069, 1.12, frame)
        k.line([side * 1.28, y - 0.634, 0.18], [side * 1.28, y, 1.25], 0.042, frame, false, true)
      }
      if (i === 0) continue
      for (const dz of [0.39, 0.99]) k.line([-1.354, y, 0.0 + dz], [1.347, y - 3.24, dz], 0.063, frame)
      for (let j = 1; j < 13; j++)
        k.trim(-1.35 + j * 0.208, y - (3.24 * j) / 13, 0.67, 0.197, 0.056, 0.72, frame)
    }
  })
}
function waterTower(k: Kit, x: number, y: number, z: number) {
  for (const dx of [-1, 1])
    for (const dz of [-1, 1]) {
      k.box(x + dx, y + 1, z + dz, 0.13, 2, 0.128, frame)
      k.line([x + dx, y, z + dz], [x - dx, y + 2, z + dz], 0.066, frame)
    }
  k.post(x, y + 3.52, z, 1.66, 3.04, 0x79503b)
  for (const h of [2.1, 2.71, 4.24, 4.96]) k.post(x, y + h, z, 1.703, 0.119, frame)
  k.place(tankRoof, k.matte, frame, x, y + 5.604, z)
}
const tankRoof = new T.ConeGeometry(1.823, 1.161, 12)
function shop(k: Kit, w: number, z: number, id: number) {
  const fabric = fabrics[id % fabrics.length],
    white = 0xffedcb
  k.box(0, 1.959, z, w - 0.41, 3.61, 0.139, frame)
  const panels = Math.max(3, Math.round(w / 2.31)),
    span = (w - 1) / panels
  for (let i = 0; i < panels; i++) {
    const x = span * (i - (panels - 1) / 2),
      door = i === Math.floor(panels / 2)
    k.box(
      x,
      1.695,
      z + 0.097,
      span - 0.121,
      door ? 3.02 : 2.47,
      0.126,
      door ? 0x303c42 : 0x576970,
      0,
      k.glass,
      false,
    )
    k.trim(x, 2.56, z + 0.183, span, 0.078, 0.093, frame)
    if (door) {
      k.trim(x, 1.45, z + 0.192, 0.084, 2.48, 0.078, frame)
      for (const dx of [-0.16, 0.16]) k.trim(x + dx, 1.403, z + 0.249, 0.04, 0.584, 0.075, 0xd2b469)
      k.trim(x, 0.214, z + 0.29, span - 0.1, 0.1, 0.29, 0xac9c82)
      k.trim(x, 0.422, z + 0.173, span - 0.13, 0.226, 0.037, 0x987045)
    } else {
      k.trim(x, 0.396, z + 0.187, span, 0.44, 0.19, 0x816956)
      k.trim(x, 0.622, z + 0.228, span, 0.073, 0.224, 0xddc69b)
      // Brass sash, a shallow transom and warm lights under the awnings.
      k.trim(x, 2.11, z + 0.172, span - 0.06, 0.032, 0.052, 0xb99463)
      for (const dx of [-0.31, 0.31]) k.trim(x + span * dx, 1.569, z + 0.169, 0.038, 1.84, 0.059, 0x62513e)
      k.box(x, 2.757, z + 0.41, 0.64, 0.037, 0.12, 0xffdea0, 0, k.light, false, true)
    }
  }
  const stripes = Math.floor(w / 0.423)
  const tilt = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.39)
  for (let j = 0; j < stripes; j++) {
    const width = (w - 0.95) / stripes,
      x = (j - (stripes - 1) / 2) * width,
      c = j % 2 ? fabric : white
    k.place(box, k.matte, c, x, 3.048, z + 0.639, width + 0.003, 0.075, 1.38, tilt)
    k.box(x, 2.707, z + 1.272, width + 0.003, 0.193, 0.088, c)
  }
  k.box(0, 3.956, z + 0.168, w - 0.665, 0.945, 0.256, frame)
  for (const y of [3.53, 4.38]) k.trim(0, y, z + 0.316, w - 0.75, 0.035, 0.055, 0xc59c68)
  k.sign(0, 3.96, z + 0.299, Math.min(6, w - 1), 0.89, names[id % names.length], '#242e32')
  for (const side of [-1, 1]) {
    k.box(side * (w / 2 - 0.217), 2.14, z + 0.142, 0.41, 4.061, 0.355, 0xc2aa89)
    k.box(side * (w / 2 - 0.217), 0.495, z + 0.188, 0.56, 0.699, 0.445, 0x756451)
    if (w > 11 && id % 3 !== 1) {
      const px = side * (w / 2 - 1.65)
      k.box(px, 0.451, z + 0.696, 1.539, 0.577, 0.623, 0x9b7052)
      k.box(px, 0.725, z + 0.696, 1.64, 0.114, 0.715, 0xd2ac7c)
      k.shade(px, z + 0.695, 2.653, 1.45)
      for (let a = -1; a <= 1; a++)
        k.sphere(px + a * 0.451, 0.941, z + 0.693, 0.372, 0.352, 0.314, a === 0 ? 0x75964a : 0x49602d)
      k.obstacle(px, 0.682, z + 0.696, 1.61, 1.11, 0.717)
    }
  }
  k.shade(0, z + 0.272, w * 1.56, 3.94)
}
const box = new T.BoxGeometry()
function balcony(k: Kit, x: number, y: number, z: number, w: number) {
  k.box(x, y, z + 0.53, w, 0.17, 1.14, 0xb7a493)
  for (const h of [0.347, 0.904]) k.trim(x, y + h, z + 1.04, w, 0.068, 0.067, frame)
  for (let j = 0; j <= 8; j++) k.trim(x + (j / 8 - 0.5) * w, y + 0.51, z + 1.039, 0.045, 0.891, 0.057, frame)
  for (const side of [-1, 1]) k.trim(x + (side * w) / 2, y + 0.91, z + 0.534, 0.061, 0.066, 1.02, frame)
}
function facade(
  k: Kit,
  w: number,
  z: number,
  h: number,
  n: number,
  style: number,
  accent: number,
  front: boolean,
  glass: boolean,
) {
  const count = Math.max(2, Math.round((w - 1) / (glass ? 2.66 : 3.18))),
    span = (w - 0.72) / count
  if (glass) {
    k.box(
      0,
      h / 2 + 1.963,
      z,
      w - 0.28,
      h - 4.24,
      0.11,
      style % 2 === 0 ? 0x548da3 : 0x47687e,
      0,
      k.glass,
      false,
    )
    if (style === 1) {
      for (let j = 0; j < count; j++)
        k.box((j - (count - 1) / 2) * span, h / 2 + 2, z + 0.264, 0.125, h - 4, 0.488, 0x777c7d)
    }
    for (let j = 0; j <= count; j++)
      k.box((j - count / 2) * span, h / 2 + 1.927, z + 0.135, 0.149, h - 4.13, 0.233, accent)
    for (let f = 0; f < n; f++) {
      if (f % 3 === 1)
        for (let j = 0; j < count; j++) {
          k.trim((j - (count - 1) / 2) * span, 6.83 + f * 3.24, z + 0.063, span - 0.28, 1.3, 0.016, 0x647079)
        }
      k.box(
        0,
        4.734 + f * 3.24,
        z + 0.129,
        w + 0.06,
        style === 0 ? 0.682 : 0.204,
        0.37,
        style === 0 ? accent : frame,
      )
      if (f % 3 === 0) k.trim(0, 5.24 + f * 3.24, z + 0.18, w, 0.077, 0.183, 0xa7b0ac)
    }
  } else {
    for (let j = 0; j < count; j++) {
      const x = (j - (count - 1) / 2) * span
      if (style === 1) k.box(x - span / 2, 2 + h / 2, z + 0.14, 0.339, h - 4, 0.383, accent)
      const wide = style === 2 || style === 0
      const ww = span * (wide ? 0.786 : 0.588)
      for (let f = 0; f < n; f++) {
        const y = 6.329 + f * 3.24
        const hasRail = front && style === 2 && (j % 2 === 0 || n < 4)
        const wh = hasRail ? 2.54 : style === 1 ? 2.23 : 1.989
        k.box(x, y, z + 0.047, ww + 0.208, wh + 0.191, 0.135, 0x463e38, 0, k.matte, false)
        k.box(x, y - 0.02, z + 0.128, ww, wh, 0.074, k.pick(panes), 0, k.glass, false)
        k.trim(x, y, z + 0.184, 0.065, wh, 0.102, frame)
        k.trim(x, y + 0.51, z + 0.184, ww, 0.065, 0.111, frame)
        k.box(x, y - (wh + 0.235) / 2, z + 0.2, ww + 0.445, 0.16, 0.427, accent)
        if (style === 3) k.trim(x, y + wh / 2 + 0.139, z + 0.18, ww + 0.414, 0.144, 0.356, accent)
        if (hasRail) balcony(k, x, y - wh / 2 - 0.09, z, ww + 0.35)
        else if (front && k.rand() < 0.09) ac(k, x + 0.175, y - 1.409, z + 0.29, 0.769)
      }
    }
    for (const side of [-1, 1]) {
      k.box(side * (w / 2 - 0.166), h / 2 + 2, z + 0.074, 0.37, h - 4, 0.334, accent)
      for (let i = 0; i < n; i++)
        if (style === 3) k.trim(side * (w / 2 - 0.25), 5.23 + i * 3.24, z + 0.18, 0.63, 0.318, 0.32, accent)
    }
  }
  if (!front) {
    for (let j = 0; j < count; j++)
      k.box(
        (j - (count - 1) / 2) * span,
        2.34,
        z + 0.055,
        span * 0.811,
        2.28,
        0.13,
        0x455764,
        0,
        k.glass,
        false,
      )
  }
  k.shade(0, z, w * 1.67, 3.1)
}

function towerTop(k: Kit, w: number, d: number, h: number, style: number, accent: number) {
  const mast = style % 2 ? 8 : 5
  if (style === 1) {
    for (let i = 0; i < 3; i++) k.box(0, h + 1.75 + i * 3.5, 0, w - 1 - 2 * i, 3.5, d - 1 - 2 * i, 0x796e5f)
    for (let j = -2; j < 3; j++) k.box(j * 1.4, h + 2, d / 2 - 0.23, 0.33, 4, 0.61, accent)
  } else if (style === 2) {
    for (const side of [-1, 1]) {
      k.line([-w / 2, h / 2, side * (d / 2 + 0.39)], [w / 2, h + 0.47, side * (d / 2 + 0.39)], 0.359, accent)
      k.line([w / 2, h / 2, side * (d / 2 + 0.39)], [-w / 2, h + 0.47, side * (d / 2 + 0.39)], 0.359, accent)
    }
  }
  const y = h + (style === 1 ? 10.5 : 2)
  k.post(0, y + mast / 2, 0, 0.129, mast, frame, true)
  k.post(0, y + mast, 0, 0.101, 0.206, 0xff3212, false, k.light)
}
export function architecture(k: Kit, s: Surfaces, plants: Planting) {
  let index = 0
  function block(
    x: number,
    z: number,
    w: number,
    d: number,
    n: number,
    a: number,
    style: number,
    options: { ad?: number; color?: number; glass?: boolean } = {},
  ) {
    k.local(x, z, a, () => {
      const id = index++,
        h = 4.68 + 3.24 * n,
        accent = k.pick(trim),
        glass = options.glass ?? n > 7
      if ((z === -94 || z === -96 || z === -59.54) && Math.abs(x) < 50) {
        k.tracking = { center: k.at(0, h, 0), parts: [] }
        k.towers.push(k.tracking)
      }
      const wallColor = new T.Color(options.color ?? k.pick(walls)).multiplyScalar(2.11)
      k.box(0, h / 2, 0, w, h, d, wallColor, 0, s.stone)
      k.obstacle(0, h / 2, 0, w + 0.37, h, d + 0.42)
      k.box(0, 4.52, 0, w + 0.73, 0.319, d + 0.73, accent)
      k.box(0, h - 0.05, 0, w + 0.406, 0.211, d + 0.406, frame)
      k.box(0, h + 0.179, 0, w + 0.84, 0.38, d + 0.84, accent)
      k.box(0, h + 0.389, 0, w - 0.18, 0.1, d - 0.18, roof)
      for (let side = 0; side < 4; side++)
        k.local(0, 0, (side * Math.PI) / 2, () => {
          const wd = side % 2 ? d : w,
            dp = (side % 2 ? w : d) / 2
          k.box(0, h + 0.644, dp - 0.083, wd, 0.536, 0.229, accent)
          facade(k, wd, dp, h, n, style, accent, side === 0, glass)
          if (side === 0) shop(k, wd, dp, id)
        })
      k.box(w * 0.19, h + 1.273, -d * 0.19, w * 0.4, 1.774, d * 0.297, 0x897a6c)
      k.box(w * 0.19, h + 2.19, -d * 0.19, w * 0.4 + 0.3, 0.16, d * 0.297 + 0.3, accent)
      ac(k, -w * 0.265, h + 0.91, -d * 0.236, 1.66)
      if (id === 0) escape(k, -1.96, d / 2, n)
      if (id === 13 || id === 0) {
        const side = id === 0 ? 1 : -1
        k.box(side * (w * 0.5 + 0.16), 6.68, d * 0.475, 0.249, 4.156, 0.74, frame)
        for (let j = 0; j < 4; j++)
          k.sign(
            side * (w * 0.5 + 0.16),
            8.085 - j * 0.925,
            d * 0.475 + 0.385,
            1.041,
            0.966,
            (id === 0 ? 'PARK' : 'CAFE')[j],
            '#9a3425',
          )
      }
      if (n > 7) towerTop(k, w, d, h, style, accent)
      else if (id % 6 === 2 && w > 11) waterTower(k, -2.6, h + 0.475, 2.38)
      else if (k.rand() < 0.4) k.post(w * 0.21, h + 3, 0 - d * 0.166, 0.056, 4.07, frame)
      if (id % 3 !== 1 && w > 11) {
        for (let j = 0; j < 3; j++) {
          k.post(w * 0.244 - 1.636 * j, h + 0.909, d * 0.173, 0.617, 0.944, 0x939283)
          k.post(w * 0.244 - 1.636 * j, h + 1.404, d * 0.173, 0.479, 0.084, frame)
        }
        k.line([-w * 0.366, h + 0.668, d * 0.36], [w * 0.24, h + 0.668, d * 0.36], 0.186, 0x80786d)
      }
      if (options.ad !== undefined) billboard(k, h, d / 2, options.ad)
      k.tracking = undefined
    })
  }
  // Hero street. Heights step up away from the park.
  for (const side of [-1, 1]) {
    block(side * 13, -41.85, 8.48, 12.8, side < 0 ? 3 : 1, 0, side < 0 ? 1 : 3, {
      ad: side < 0 ? 0 : 1,
      color: side < 0 ? 0x926143 : 0xd1a57e,
    })
    block(side * 13, -59.54, 14.7, 8.53, side < 0 ? 4 : 5, (-side * Math.PI) / 2, 2)
    block(side * 13, -94, 14.4, 8.39, side < 0 ? 12 : 10, (-side * Math.PI) / 2, side < 0 ? 1 : 0)
    block(side * 13, -112, 14.8, 8.38, 7, (-side * Math.PI) / 2, 3)
    block(side * 42.46, -96, 13.4, 14.5, side < 0 ? 11 : 14, 0, 2)
    block(side * 59, -96, 13.7, 14.48, 6, 0, 1)
    block(side * 52, -113, 29.91, 13.64, side < 0 ? 8 : 5, Math.PI, 0, { glass: true })
    block(side * 42.86, -42, 14.76, 13.34, side < 0 ? 2 : 4, 0, 2)
    block(side * 60.86, -42, 13.98, 13.32, 3, 0, 3)
    block(side * 51.55, -60.18, 30.9, 14, side < 0 ? 5 : 3, Math.PI, 0)
    // Corner stores opposite the two lawns.
    for (let i = 0; i < 2; i++)
      block(
        side * 42.49,
        (i - 0.5) * 17.54,
        15.93,
        14.08,
        i === 0 ? 1 : 2,
        (-side * Math.PI) / 2,
        i ? 3 : 0,
        { color: i ? 0xb6794c : side < 0 ? 0x559e99 : 0xe6b766 },
      )
    block(side * 60.42, 0, 30.22, 13.559, 3, (side * Math.PI) / 2, 2)
  }
  for (const x of city.blocks)
    for (const z of city.blocks) {
      if ((z <= 0 && Math.abs(x) < 104) || (Math.abs(x) === 104 && z === -52)) continue
      if (z > 0 && (Math.abs(x) === 104 || (z === 104 && x !== 0))) {
        for (const i of [-1, 1])
          for (const j of [-1, 1])
            k.local(x + i * 8.67, z + j * 8.87, j < 0 ? Math.PI : 0, () => house(k, s, plants))
        continue
      }
      const axis = k.rand() > 0.5 ? Math.PI / 2 : 0
      k.local(x, z, axis, () => {
        for (const side of [-1, 1]) {
          if (k.rand() < 0.45) {
            block(
              0,
              side * 8.44,
              30.77,
              14.16,
              2 + Math.floor(k.rand() * 4),
              side < 0 ? Math.PI : 0,
              k.pick([0, 1, 2, 3]),
              { glass: k.rand() < 0.35 },
            )
          } else
            for (const i of [-1, 1]) {
              block(
                i * 8.54,
                side * 8.54,
                13 + k.rand() * 2,
                13 + k.rand() * 2,
                1 + Math.floor(k.rand() * 5),
                side < 0 ? Math.PI : 0,
                k.pick([0, 1, 2, 3]),
              )
            }
        }
      })
    }
}
const gable = new T.CylinderGeometry(1, 1, 1, 3, 1, false).rotateX(-Math.PI / 2)
function house(k: Kit, s: Surfaces, plants: Planting) {
  const h = k.rand() < 0.45 ? 4.04 : 6.694,
    w = 9.7 + k.rand() * 1.3,
    roofColor = k.pick([0x764036, 0x544642, 0x454851])
  k.box(0, h / 2, -0.99, w, h, 9.84, k.pick(walls))
  k.obstacle(0, h / 2, -0.99, w, h, 9.84)
  k.place(gable, k.matte, roofColor, 0, h + 0.892, -0.99, w * 0.639, 1.962, 10.83)
  k.place(gable, k.matte, 0xe7d1ac, 0, h + 0.853, -0.99, w * 0.553, 1.743, 10.86)
  k.box(0, h + 0.83, 4.476, 1.048, 0.889, 0.135, 0x68503e)
  for (let j = -2; j <= 2; j++) k.trim(0, h + 0.84 + j * 0.148, 4.558, 0.929, 0.056, 0.065, 0xe6d9c7)
  k.shade(0, 3.95, w * 1.432, 3.116)
  for (const dx of [-1, 1]) {
    k.line([0, h + 2.853, 4.438], [dx * w * 0.552, h - 0.065, 4.438], 0.076, 0xe1d4c1)
    k.box(dx * w * 0.548, h - 0.057, -0.99, 0.18, 0.19, 10.83, 0x684738)
    k.box(dx * (w / 2 - 0.132), h * 0.5, 4.013, 0.153, h - 0.14, 0.14, 0x6c5347)
  }
  k.box(3.34, h + 0.93, -2.17, 0.85, 2.944, 0.844, 0x975341)
  k.box(0, 1.414, 3.955, 1.388, 2.666, 0.167, 0x293c44)
  k.box(0, 2.994, 4.39, 3.17, 0.167, 1.4, roofColor)
  k.box(0, 0.22, 4.68, 2.89, 0.163, 1.36, 0xb9ae99)
  k.box(0, h - 0.166, -0.99, w + 0.329, 0.257, 10.219, 0xe1d0b8)
  for (const dx of [-1, 1]) {
    k.obstacle(1.328 * dx, 1.63, 4.864, 0.168, 2.75, 0.168)
    k.post(1.328 * dx, 1.63, 4.864, 0.084, 2.75, 0xf3e4cd)
    for (const dz of [-3, 1])
      k.box((w * 0.5 + 0.022) * dx, 1.914, dz, 0.093, 1.719, 1.814, 0x3a5362, 0, k.glass)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < (h > 6 ? 2 : 1); i++) {
      k.box(side * 3.1, 1.963 + i * 2.85, 3.98, 1.9, 1.79, 0.12, 0x334555, 0, k.glass)
      k.trim(side * 3.1, 1.963 + i * 2.85, 4.08, 0.087, 1.89, 0.09, 0xfff5dc)
      k.box(side * 3.1, 1.05 + i * 2.85, 4.06, 2.22, 0.18, 0.28, 0xfff5dc)
      for (const dx of [-1.169, 1.169]) {
        k.trim(side * 3.1 + dx, 1.967 + i * 2.85, 3.98, 0.348, 1.844, 0.102, roofColor)
        for (let j = 0; j < 6; j++)
          k.trim(side * 3.1 + dx, 1.306 + i * 2.85 + j * 0.251, 4.038, 0.34, 0.055, 0.094, 0x493a32)
      }
    }
    k.box(side * 4.33, 0.153, 5.6, 6.84, 0.04, 3.3, new T.Color(0.91, 1.4, 0.58), 0, s.grass, false)
    k.box(side * 4.34, 0.695, 7.32, 6.69, 0.107, 0.14, 0xe5c99f)
    for (let i = 0; i < 17; i++) k.trim(side * (1 + i * 0.419), 0.663, 7.32, 0.226, 1.04, 0.132, 0xe6d7bb)
    k.obstacle(side * 4.34, 0.654, 7.32, 6.69, 1, 0.14)
    plants.bush(side * 2.45, 5.58, 0.94)
  }
  plants.tree(6.64, 4.25, 0.858)
}
