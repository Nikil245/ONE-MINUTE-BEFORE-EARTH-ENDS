import * as T from 'three'
import type { Renderer } from '../core/Renderer'
import type { Character } from '../player/Character'
import type { Kit } from '../world/Kit'
import type { Preferences } from '../config'
import type { Timeline } from './Timeline'
import { reach } from '../player/reach'
import { contactTime, splitTime } from './Interception'
import { Asteroid } from './Asteroid'
import { Damage } from './Damage'
import { Interceptor } from './Interceptor'
import { Particles, seed } from './Particles'
const { smoothstep: s, lerp } = T.MathUtils
const day = new T.Color(0xffce85),
  burn = new T.Color(0xff6024),
  haze = new T.Color(0xeec390),
  dust = new T.Color(0xa74926)
const zenith = new T.Color(0xd2e3ff),
  dusk = new T.Color(0xad8ca2)
const up = new T.Vector3(0, 1, 0)
const fall = (a: number, b: number) => T.MathUtils.euclideanModulo(a, b)

export class Aftermath {
  readonly rock: Asteroid
  readonly damage: Damage
  private missile: Interceptor
  private smoke: Particles
  private fire: Particles
  private fill: T.HemisphereLight
  private flash = 0
  private rotation = new T.Quaternion()
  private v = new T.Vector3()
  private elbow = new T.Vector3()
  private angle = new T.Quaternion()
  private rest: { joint: T.Object3D; q: T.Quaternion }[] = []
  private waking = false
  private lastTime = 0
  private ash = new T.InstancedMesh(
    new T.DodecahedronGeometry(0.09),
    new T.MeshStandardMaterial({ color: 0x40241a }),
    150,
  )
  private transform = new T.Object3D()
  constructor(
    private r: Renderer,
    private k: Kit,
    private hero: Character,
    private alarm: { value: number },
    private skyLight: { value: number },
    private prefs: Preferences,
  ) {
    for (const name of [
      'Head',
      'LeftArm',
      'LeftForeArm',
      'LeftHand',
      'RightArm',
      'RightForeArm',
      'RightHand',
    ]) {
      this.rest.push({ joint: hero.root.getObjectByName(name)!, q: new T.Quaternion() })
    }
    this.fill = k.scene.children.find((o) => o instanceof T.HemisphereLight) as T.HemisphereLight
    const effects = new T.Group()
    k.scene.add(effects)
    this.rock = new Asteroid(effects)
    this.damage = new Damage(k, effects)
    this.missile = new Interceptor(k.scene)
    this.smoke = new Particles(effects, 1300)
    this.fire = new Particles(effects, 1200, true)
    this.ash.frustumCulled = false
    this.ash.visible = false
    effects.add(this.ash)
    // Warm the smoke, fire and shockwave variants before the first impact.
    r.prepare(effects)
  }
  private wake(t: number) {
    const root = this.hero.root
    // Start each sample from the same mixer pose, including during pause.
    this.hero.motion.reset()
    this.waking = true
    for (const b of this.rest) b.q.copy(b.joint.quaternion)
    const hands = s(t, 0, 0.42) * (1 - s(t, 0.8, 1.43))
    const look = s(t, 0.78, 1.4) * (1 - s(t, 1.68, 2))
    const head = root.getObjectByName('Head')!
    head.rotateX(0.49 * hands - 0.66 * look)
    for (const sign of [1, -1]) {
      const name = sign > 0 ? 'Left' : 'Right'
      const hand = root.getObjectByName(name + 'Hand')!
      const target = this.v.set(0.21 * sign, 1.29, 0.37)
      root.localToWorld(target)
      reach(
        root.getObjectByName(name + 'Arm')!,
        root.getObjectByName(name + 'ForeArm')!,
        hand,
        target,
        this.elbow.set(-sign * 0.51, -1, 0.14),
        hands,
      )
      hand.rotateX(-0.48 * hands)
    }
    const camera = this.r.camera
    const f = s(t, 0.74, 2),
      theta = lerp(2.46, 0, f)
    const radius = lerp(1.76, 3.71, s(t, 1.48, 2))
    camera.position.set(radius * Math.sin(theta), lerp(1.74, 2.038, f), 6.9 + radius * Math.cos(theta))
    camera.lookAt(0, 1.48 + 0.15 * f, 6.9)
  }
  private rain(time: number, level: number) {
    const c = this.r.camera.position
    const amount = s(time, 40, 53)
    this.ash.visible = time > 50
    // Pollen in the last sunlight gives way to ash. Wrap in world space
    // so a turn of the camera doesn't drag the motes along with it.
    if (c.y >= 0 && c.y < 14 && time < 44)
      for (let i = 0; i < level * 42; i++) {
        const x = fall(seed(i) * 28 + time * 0.64 - c.x, 28) - 14
        const z = fall(seed(i + 90) * 28 + time * 0.29 - c.z, 28) - 14
        const y = 0.8 + seed(i + 13) * 5.4 + 0.49 * Math.sin(time * 1.2 + i)
        const fade = (1 - s(time, 34, 44)) * (1 - s(x * x + z * z, 90, 192)) * s(x * x + z * z, 1, 4)
        this.fire.add(c.x + x, y, c.z + z, 0.066 + seed(i + 7) * 0.048, 2.6, 1.65, 0.52, fade * 0.47)
      }
    if (time <= 40) return
    for (let i = 0; i < level * 5; i++) {
      const x = (i % 2 ? 1 : -1) * (22 + seed(i) * 111),
        z = -145 + seed(i + 7) * 81
      const age = time - 40 - seed(i + 2) * 11
      if (age < 0) continue
      const a = s(age, 0, 0.51)
      for (let j = 0; j < 17; j++) {
        const u = fall(age * 0.104 - j / 17, 1)
        this.smoke.add(
          x + u * 18 + Math.cos(j) * 3,
          8 + u * 85,
          z + Math.sin(j) * 4,
          13 + u * 28,
          0.058 + 0.39 * (1 - u) ** 7,
          0.035 + 0.068 * (1 - u) ** 4,
          0.037,
          0.71 * a * (1 - s(u, 0.5, 1)),
          age * 0.18 + j,
        )
      }
      this.fire.add(x, 12, z, 33 + 18 * Math.sin(age * 4), 7, 1.2, 0.05, a)
      // Short rising tongues beneath the smoke column, with wind shear
      // and a bright foot cooling to soot at the tip.
      for (let j = 0; j < 8; j++) {
        const u = fall(age * 0.73 + seed(j), 1)
        const px = x + u * u * 5 + Math.cos(j * 2.4) * 4,
          pz = z + Math.sin(j * 2.4) * 4
        const heat = a * (1 - u) ** 2
        this.fire.add(px, 5 + u * 19, pz, 7 + u * 9, 12, 3.2 - 2.7 * u, 0.12, heat)
        this.smoke.add(
          px,
          8 + u * 21,
          pz,
          5 + u * 12,
          0.13 + 2 * heat,
          0.08 + 0.45 * heat,
          0.056,
          a * Math.sin(u * Math.PI) * 0.76,
          j + age,
        )
      }
      const hit = fall(age, 8)
      if (hit < 2) {
        for (let k = 0; k < 14; k++) {
          const u = hit - k * 0.022
          this.fire.add(
            x + u * 26,
            9 + u * 72,
            z - u * 19,
            12 - k * 0.69,
            9,
            3,
            0.23,
            Math.max(0, 1 - k / 14) * s(u, 0, 0.12),
          )
        }
      }
    }
    for (let i = 0; i < 145 * level; i++) {
      const x = c.x + fall(seed(i) * 50 + time * 1.67, 50) - 25
      const y = c.y + fall(seed(i + 80) * 22 - time * (1.3 + seed(i + 5) * 3), 22) - 4
      const z = c.z + seed(i + 17) * 48 - 24
      this.fire.add(x, y, z, 0.048 + seed(i + 63) * 0.25, 9, 1.91, 0.042, amount)
    }
    if (this.ash.visible) {
      this.ash.count = Math.floor(level * 50 * s(time, 50, 56))
      for (let i = 0; i < this.ash.count; i++) {
        const f = this.transform
        f.position.set(
          c.x + seed(i) * 34 - 17,
          c.y + fall(seed(i + 10) * 24 - 9 * time, 24) - 3,
          c.z + seed(i + 14) * 34 - 17,
        )
        f.scale.set(0.27 + seed(i), 0.24, 0.63)
        f.rotation.set(time * 5 + i, i + time * 7, i)
        f.updateMatrix()
        this.ash.setMatrixAt(i, f.matrix)
      }
      this.ash.instanceMatrix.needsUpdate = true
    }
  }
  sample(l: Timeline, bump = 0) {
    const phase = l.phase,
      t = l.elapsed,
      c = this.r.camera
    const level = this.prefs.preset === 'High' ? 3 : this.prefs.preset === 'Medium' ? 2 : 1
    const last = l.ending === 'sacrifice'
    const flight = last ? t - 5.4 : t
    const pass = l.ending === 'second' || (last && flight >= 0 && t < 11.8)
    const vault = l.ending === 'bunker'
    const impact = phase === 'impact' || (vault && t >= 3 && t < 6.2),
      back = phase === 'rewinding',
      win = l.intercepting
    const gain = this.prefs.reduceFlash ? 0.24 : 1
    const hit = t - contactTime,
      blast = t - splitTime
    const pulse = win
      ? gain *
        ((hit >= 0 ? Math.exp(-hit * 8) : 0) +
          (blast >= 0 ? 1.25 * Math.exp(-blast * 2) : 0) +
          0.26 * s(t, 6, 7) * (1 - s(t, 8.2, 10)))
      : 0
    this.skyLight.value = pulse
    if (win) this.missile.aim(this.rock, l.launchTime)
    // Ease only the first second of the destruction shot. Use the same
    // curve in reverse. The mission clock and impact duration stay exact.
    const d = l.damage
    const damage = !vault && d < 1 ? d * (1 - 0.58 * (1 - d) ** 2) : d,
      time = l.approach
    if (phase === 'respawning') this.wake(t)
    if (impact || back) {
      const fly = back ? s(t, 4.32, 6.4) : 0
      c.position.set(
        10 * Math.sin(damage * 0.7),
        lerp(38 + damage * 4, 2.038, fly),
        lerp(-8 + damage * 8, 10.61, fly),
      )
      c.lookAt(0, lerp(19 - damage * 3 + 20 * s(t, 4.02, 4.78) * (1 - s(t, 4.78, 6.3)), -9.43, fly), -104)
      c.fov = 56
      c.updateProjectionMatrix()
    }
    if (time || this.lastTime || win || this.rock.body.visible) {
      this.rock.sample(
        pass ? 46 : win ? l.launchTime : time,
        damage,
        win ? t : -1,
        level,
        this.smoke,
        this.fire,
        pass ? flight : -1,
        gain,
      )
      if (pass) {
        const p = this.rock.body.position
        const settle = s(flight, 5.1, 9.65)
        c.position.set(-16 + flight * 3.3, 42 + flight * 1.5, -43 + flight * 2.3)
        c.lookAt(lerp(p.x * 0.81, 77, settle), lerp(p.y - 25, 18, settle), lerp(p.z, -152, settle))
        c.fov = 57
        c.updateProjectionMatrix()
      }
      this.missile.sample(win ? t : -1, c, level, this.smoke, this.fire, gain)
      this.rain(win ? Math.min(time, 39) : time + damage, level)
      this.damage.sample(damage, level, this.smoke, this.fire)
      this.smoke.flush()
      this.fire.flush()
    }
    this.k.broadcast.value =
      s(time, 15, 16) * (this.prefs.reduceFlash ? 1 : 0.95 + 0.05 * Math.cos(time * 5))
    this.r.interception(win ? t : -1, this.missile.exhaust, this.rock.strike, pulse, this.prefs.reduceShake)
    this.lastTime = win ? 1 : time
    this.rotation.copy(c.quaternion)
    const alarm = (this.alarm.value = win
      ? (0.57 + 0.39 * s(t, 1.6, 4.5)) * (1 - s(t, 8.35, 10.65))
      : 0.26 * s(time, 20, 40) + 0.74 * s(time, 30, 56))
    const pre = win ? 0 : s(time, 54, 60)
    const response = damage > 0 ? Math.exp(-damage * 2.7) : 0
    const intensity = this.prefs.reduceFlash ? 0.18 : 1
    this.r.sun.color.copy(day).lerp(burn, alarm)
    this.r.sun.intensity = 5.26 - 2.45 * alarm + (pre * 3.9 + response * 18) * intensity + 7 * pulse
    this.fill.color.copy(zenith).lerp(dusk, alarm)
    this.fill.intensity = 1.038 - 0.36 * alarm + 1.1 * pulse
    this.r.scene.environmentIntensity = 0.473 - 0.23 * alarm + 0.35 * pulse
    const fog = this.r.scene.fog as T.FogExp2
    fog.color.copy(haze).lerp(dust, alarm)
    fog.density = 0.00339 + 0.00136 * alarm
    const shake =
      (this.prefs.reduceShake ? 0 : 1) *
      (win
        ? 0.004 * s(t, 0.45, 0.8) * (1 - s(t, 1.1, 2.2)) + 0.009 * pulse
        : damage > 0
          ? 0.025 * (1 - s(damage, 0.6, 3.4))
          : 0.007 * s(time, 50, 60) + (phase === 'playing' ? 0.021 * bump : 0))
    const clock = win ? t : time + damage
    if (shake) {
      c.quaternion.multiply(this.angle.setFromAxisAngle(up, shake * Math.sin(35 * clock)))
      c.rotateX(shake * Math.sin(clock * 49.3))
    }
    this.flash =
      intensity *
      (impact
        ? Math.max(0.82 * Math.exp(-damage * 5), l.final ? 0 : s(damage, 3.23, 3.6))
        : back
          ? 1 - s(t, 0.18, 0.87)
          : win
            ? gain *
              ((hit >= 0 ? 0.31 * Math.exp(-hit * 13) : 0) + (blast >= 0 ? 0.25 * Math.exp(-blast * 8) : 0))
            : 0)
    return this.flash
  }
  restoreCamera() {
    this.r.camera.quaternion.copy(this.rotation)
    if (this.waking) {
      for (const b of this.rest) b.joint.quaternion.copy(b.q)
      this.waking = false
    }
  }
}
