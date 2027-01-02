import * as T from 'three'
import { seed, type Particles } from './Particles'
import { intercept } from './Asteroid'
import { contactTime, splitTime } from './Interception'

const { smoothstep: s } = T.MathUtils
// The surface jet precedes the deeper pressure release. The two sets of
// turbulent lobes have different origins, temperature curves and expansion.
export function detonate(
  t: number,
  strike: T.Vector3,
  level: number,
  smoke: Particles,
  fire: Particles,
  gain: number,
) {
  const hit = t - contactTime,
    blast = t - splitTime
  if (hit < 0 || t >= 10) return
  const fade = 1 - s(t, 8.3, 10)
  const jet = (1 - s(hit, 0.23, 1.1)) * gain
  fire.add(strike.x, strike.y, strike.z, 6 + 43 * s(hit, 0, 0.38), 14, 6.8, 2, jet)
  for (let i = 0; i < level * 42; i++) {
    const local = i % 4 === 0
    const center = local ? strike : intercept
    const a = i * 2.39996,
      f = seed(i + 19),
      k = seed(i + 53)
    const u = (local ? hit : blast + 0.15) - 0.31 * f
    if (u < 0) continue
    const speed = (local ? 12 : 27) * (1.1 + k)
    const radius = (speed * u) / (1 + u * 0.55)
    const dx = radius * Math.cos(a),
      dz = radius * Math.sin(a)
    const x = center.x + dx - (local ? radius * 0.43 : 0)
    const y = center.y + radius * (2 * seed(i + 27) - 0.82) + 4 * u * u
    const z = center.z + dz + (local ? radius * 0.96 : 0)
    const size = (local ? 12 : 28) * (0.48 + 0.84 * f) * s(u, 0, 0.21) * (1 + u * 0.3)
    const heat = (1 - s(u, 0.04, local ? 0.84 : 1.69)) * (0.38 + 0.62 * k)
    const opacity = fade * (1 - s(u, 0.7, 2.9))
    smoke.add(
      x,
      y,
      z,
      size,
      0.051 + 4.8 * heat * heat * gain,
      0.033 + 1.19 * heat ** 3 * gain,
      0.04 + 0.08 * heat,
      0.63 * opacity,
      a + 0.66 * u,
    )
    fire.add(x, y, z, size * 1.5, 5.8, 1.27, 0.084, gain * heat * 0.16)
  }
  if (blast < 0) return
  const light = gain * fade * (1 - s(blast, 0, 1.92))
  fire.add(intercept.x, intercept.y, intercept.z, 96 + blast * 41, 7, 2.2, 0.38, light * 0.76)
  // Suspended dust swept up in an oblique pressure front.
  const radius = 18 + blast * (132 - 21 * blast)
  if (blast < 1.8) {
    for (let j = 0; j < level * 70; j++) {
      const a = j * 2.39996
      const d = radius * (0.985 + 0.03 * seed(j))
      const x = intercept.x + d * Math.cos(a),
        z = intercept.z + d * Math.sin(a)
      const y = intercept.y + d * (0.29 * Math.cos(a) + 0.15 * Math.sin(a) + 0.036 * seed(j + 1))
      smoke.add(x, y, z, 8 + blast * 26, 2.5, 1.34, 0.78, 0.15 * light, a)
      fire.add(x, y, z, 9 + blast * 11, 5, 2.2, 0.72, 0.42 * light)
    }
  }
}
