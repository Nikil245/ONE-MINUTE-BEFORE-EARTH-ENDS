import * as T from 'three'
import { gsap } from 'gsap'
import { controls as cfg, type Preferences } from '../config'
import type { Physics } from './Physics'
import type { Character } from '../player/Character'
import { Interactions } from './Interactions'
import type { Vehicle } from '../vehicle/Vehicle'
import { V } from '../world/Kit'

const up = V(0, 1, 0)
const low = V(-380, 0.24, -380),
  high = V(380, 239, 380)
const arrival = V(
  0,
  cfg.spawn[1] + cfg.target - Math.sin(cfg.pitch) * cfg.boom,
  cfg.spawn[2] + Math.cos(cfg.pitch) * cfg.boom,
)
const descent = new T.CatmullRomCurve3([
  V(-3, 52, 71),
  V(-1.5, 43, 58),
  V(-0.5, 33, 45),
  V(0, 17, 29),
  V(0, 5.8, 17),
  arrival,
])
const ease = gsap.parseEase('power1.inOut')
export class Explorer {
  mode: 'title' | 'intro' | 'walk' | 'free' | 'entering' | 'driving' | 'exiting' = 'title'
  readonly interactions: Interactions
  private elapsed = 0
  get introTime() {
    return Math.min(8, this.elapsed)
  }
  private yaw = 0
  private pitch = cfg.pitch
  private desired = new T.Vector2(0, cfg.pitch)
  distance = cfg.boom
  private heading = Math.PI
  private turning = 0
  private jumpTime = 0
  private airTime = 0
  private move = V(0, 0, 0)
  private delta = V(0, 0, 0)
  private focus = V(0, 0, 0)
  private back = V(0, 0, 0)
  private sample = V(0, 0, 0)
  private accumulator = 0
  private velocity = new T.Vector3()
  private keys = new Set<string>()
  private jump = false
  private element: HTMLCanvasElement
  private events = new AbortController()
  skyLift = 0
  cinematic = false
  inactive = false
  locked = false
  onReset = () => {}
  onMode = () => {}
  constructor(
    private camera: T.PerspectiveCamera,
    readonly physics: Physics,
    private hero: Character,
    canvas: HTMLCanvasElement,
    private prefs: Preferences,
    readonly vehicle: Vehicle,
  ) {
    this.interactions = new Interactions(physics)
    for (const side of [1, -1]) {
      this.interactions.register(side > 0 ? 'comet' : 'comet-passenger', {
        anchor: side > 0 ? vehicle.car.anchors.InteractDriver : vehicle.car.anchors.ExitPassenger,
        sightHeight: side > 0 ? 0 : vehicle.car.anchors.InteractDriver.position.y,
        own: vehicle.drive.collider,
        label: () => 'Enter Vehicle',
        available: () => vehicle.available(side),
        activate: () => {
          if (!vehicle.enter(this.distance, side, this.accumulator)) return false
          this.mode = 'entering'
          this.clear()
          this.jumpTime = this.airTime = this.accumulator = this.turning = 0
          this.onMode()
          return true
        },
      })
    }
    this.element = canvas
    const signal = this.events.signal
    addEventListener(
      'keydown',
      (e) => {
        if (this.locked || this.cinematic || this.inactive || this.mode === 'title') return
        if (e.code === 'KeyR' && this.mode !== 'intro' && !e.repeat) return this.reset()
        if (
          ['Space', 'F2', 'Enter'].includes(e.code) ||
          (e.ctrlKey && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code))
        )
          e.preventDefault()
        if (e.repeat) return
        if (this.mode === 'intro') {
          if (e.code === 'Space' || e.code === 'Enter') this.reset()
          return
        }
        if (this.mode === 'entering' || this.mode === 'exiting') return
        if (this.mode === 'driving') {
          if (e.code === 'KeyW' || e.code === 'KeyS') vehicle.cancelExit()
          if (e.code === 'KeyF') vehicle.drive.lights = !vehicle.drive.lights
          if (e.code === 'KeyE' && vehicle.exit()) {
            this.mode = 'exiting'
            this.clear()
            this.onMode()
            return
          }
          this.keys.add(e.code)
          return
        }
        if (e.code === 'KeyE' && this.mode === 'walk') {
          this.interactions.update(!this.jump && !this.jumpTime)
          this.interactions.trigger()
          return
        }
        if (import.meta.env.DEV && e.code === 'F2') {
          if (this.mode === 'free') {
            this.mode = 'walk'
            this.jump = false
            this.pitch = this.desired.y = T.MathUtils.clamp(this.desired.y, -1.14, 0.34)
            this.focus.copy(this.physics.feet)
            this.focus.y += cfg.target
          } else {
            this.mode = 'free'
            this.hero.root.visible = true
          }
          this.interactions.hide()
          this.keys.clear()
          this.velocity.setScalar(0)
          this.onMode()
        }
        if (e.code === 'Space' && this.mode === 'walk') this.jump = true
        this.keys.add(e.code)
      },
      { signal },
    )
    addEventListener('keyup', (e) => this.keys.delete(e.code), { signal })
    addEventListener('blur', () => this.clear(), { signal })
    canvas.addEventListener('click', () => this.capture(), { signal })
    document.addEventListener(
      'mousemove',
      (e) => {
        if (
          this.cinematic ||
          this.inactive ||
          this.locked ||
          (document.pointerLockElement !== canvas && !(e.buttons & 1))
        )
          return
        const scale = 0.00222 * this.prefs.sensitivity
        if (this.mode === 'driving') return vehicle.camera.mouse(e.movementX * scale, e.movementY * scale)
        if (this.mode !== 'walk' && this.mode !== 'free') return
        this.desired.x -= e.movementX * scale
        this.desired.y = T.MathUtils.clamp(
          this.desired.y - e.movementY * scale,
          this.mode === 'free' ? -1.54 : -1.14,
          this.mode === 'free' ? 1.18 : 0.34,
        )
      },
      { signal },
    )
  }
  clear() {
    if (this.mode === 'driving') this.vehicle.audio.motor?.stop()
    this.interactions.hide()
    this.keys.clear()
    this.jump = false
    this.velocity.setScalar(0)
  }
  capture() {
    if (
      !this.cinematic &&
      !this.inactive &&
      this.mode !== 'title' &&
      !this.locked &&
      !document.pointerLockElement
    )
      this.element.requestPointerLock?.()?.catch(() => {}) // Drag-to-look also works in embedded previews.
  }
  start() {
    this.mode = 'intro'
    this.elapsed = 0
    this.hero.root.visible = true
    this.hero.place(this.physics.feet, Math.PI)
    this.capture()
    this.onMode()
  }
  lift(at: T.Vector3, underground: boolean) {
    this.clear()
    this.physics.sublevel = underground
    this.physics.reset(at)
    this.physics.step(this.velocity, false)
    this.heading = underground ? Math.PI : 0
    this.yaw = this.desired.x = underground ? 0 : Math.PI
    this.pitch = this.desired.y = cfg.pitch
    this.focus.copy(this.physics.feet)
    this.focus.y += cfg.target
    this.accumulator = this.jumpTime = this.airTime = this.turning = 0
    this.update(0, 0)
  }
  reset() {
    this.onReset()
    this.physics.sublevel = false
    this.vehicle.reset()
    this.interactions.finish()
    this.mode = 'walk'
    this.clear()
    this.yaw = 0
    this.pitch = cfg.pitch
    this.desired.set(0, cfg.pitch)
    this.distance = cfg.boom
    this.accumulator = 0
    this.heading = Math.PI
    this.jumpTime = this.airTime = this.turning = 0
    this.physics.reset()
    this.physics.step(this.velocity, false)
    this.hero.root.visible = true
    this.hero.place(this.physics.feet, this.heading)
    this.focus.copy(this.physics.feet)
    this.focus.y += cfg.target
    this.camera.position.copy(arrival)
    this.camera.rotation.set(cfg.pitch, 0, 0, 'YXZ')
    this.fov(cfg.fov)
    this.onMode()
  }
  update(dt: number, time: number) {
    const c = this.camera
    if (this.mode === 'title') {
      c.position.set(0.26 + Math.sin(time * 0.124) * 0.21, 3.12, 14.69)
      const portrait = c.aspect <= 1
      c.rotation.set(
        portrait ? -0.367 : -0.066,
        portrait ? 0.021 : Math.min(0.304, c.aspect * 0.174) + 0.012,
        0,
        'YXZ',
      )
      c.fov = portrait ? 67 : 48
      c.updateProjectionMatrix()
      return
    }
    if (this.mode === 'intro') {
      this.elapsed += dt
      if (this.elapsed < 8) {
        this.hero.motion.intro(this.elapsed)
        const t = this.elapsed / 8,
          u = t * 0.35 + ease(t) * 0.65
        descent.getPoint(u, c.position)
        this.fov(cfg.fov + 6 * (1 - T.MathUtils.smootherstep(u, 0.26, 0.88)))
        const angle = T.MathUtils.lerp(-0.397, cfg.pitch, T.MathUtils.smootherstep(u, 0.37, 1))
        c.rotation.set(angle, Math.atan2(c.position.x, c.position.z + 32), 0, 'YXZ')
        return
      }
      this.reset()
    }
    dt = Math.min(dt, 0.1)
    this.vehicle.tick(dt)
    if (this.mode === 'entering' || this.mode === 'driving' || this.mode === 'exiting') {
      const next = this.vehicle.update(this.mode, dt, this.keys)
      this.distance = this.vehicle.camera.distance
      if (this.mode !== next) {
        this.mode = next
        if (next === 'exiting') this.clear()
        if (next === 'walk') {
          this.accumulator = this.vehicle.remainder
          this.interactions.finish()
          this.clear()
          this.heading = this.hero.root.rotation.y
          this.yaw = c.rotation.y
          this.pitch = c.rotation.x
          this.desired.set(this.yaw, this.pitch)
          this.focus.copy(this.physics.feet)
          this.focus.y += cfg.target
        }
        this.onMode()
      }
      return
    }
    this.yaw = T.MathUtils.damp(this.yaw, this.desired.x, 19, dt)
    const tilt =
      this.mode === 'walk' && !this.physics.sublevel
        ? this.skyLift * (this.keys.has('KeyL') ? 0.265 : 0.072)
        : 0
    this.pitch = T.MathUtils.damp(
      this.pitch,
      Math.min(this.mode === 'walk' ? 0.34 : 1.18, this.desired.y + tilt),
      19,
      dt,
    )
    c.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    const x = this.key('KeyD') - this.key('KeyA'),
      z = this.key('KeyS') - this.key('KeyW')
    const fast = this.key('ShiftLeft') || this.key('ShiftRight')
    const slow = this.key('ControlLeft') || this.key('ControlRight')
    const move = this.move.set(x, 0, z)
    if (this.mode === 'free') {
      move.applyQuaternion(c.quaternion)
      move.y += this.key('Space') + this.key('KeyE') - this.key('KeyQ') - slow
      c.position.addScaledVector(move.normalize(), dt * (fast ? 45 : 12))
      c.position.clamp(low, high)
      return
    }
    move
      .normalize()
      .applyAxisAngle(up, this.yaw)
      .multiplyScalar(slow || this.key('KeyC') ? cfg.walk : fast ? cfg.sprint : cfg.speed)
    this.accumulator += dt
    while (this.accumulator + 1e-9 >= cfg.step) {
      this.accumulator -= cfg.step
      if (this.step()) {
        // Abort this frame too. No old interpolation, held input or landing cues after a fall.
        this.reset()
        return
      }
    }
    this.interactions.update(!this.locked && !this.jumpTime && !this.jump)
    const feet = this.physics.sample(this.accumulator / cfg.step, this.sample)
    this.hero.place(feet, this.heading)
    this.hero.motion.update(
      dt,
      this.physics.speed,
      this.physics.grounded,
      this.jumpTime,
      this.turning,
      this.keys.has('KeyL'),
      this.airTime,
    )
    this.focus.x = T.MathUtils.damp(this.focus.x, feet.x, 26, dt)
    this.focus.y = T.MathUtils.damp(this.focus.y, feet.y + cfg.target, 13, dt)
    this.focus.z = T.MathUtils.damp(this.focus.z, feet.z, 26, dt)
    const back = this.back.set(0, 0, 1).applyQuaternion(c.quaternion)
    const max = this.physics.boom(this.focus, back)
    this.distance = Math.min(max, T.MathUtils.damp(this.distance, max, 8, dt))
    c.position.copy(this.focus).addScaledVector(back, this.distance)
    this.hero.root.visible = this.distance > 0.51
    this.fov(
      T.MathUtils.damp(
        c.fov,
        cfg.fov + 4 * T.MathUtils.smoothstep(this.physics.speed, cfg.speed, cfg.sprint),
        6,
        dt,
      ),
    )
  }
  private key(code: string) {
    return Number(this.keys.has(code))
  }
  private fov(value: number) {
    if (this.camera.fov === value) return
    this.camera.fov = value
    this.camera.updateProjectionMatrix()
  }
  private step() {
    const p = this.physics
    const dt = cfg.step
    const desired = this.move
    let brake = !desired.lengthSq()
    if (!brake) {
      const gap = Math.atan2(desired.x, desired.z) - this.heading
      const angle = Math.atan2(Math.sin(gap), Math.cos(gap))
      if (Math.abs(angle) > 1.1 && !this.turning && p.grounded && this.jumpTime === 0)
        this.turning = Math.sign(angle)
      this.heading += T.MathUtils.clamp(angle, -dt * 12, dt * 12)
      if (Math.abs(angle) < 0.21) this.turning = 0
      brake = Math.abs(angle) > 1.49
    } else this.turning = 0
    this.delta.copy(desired)
    if (brake) this.delta.setScalar(0)
    this.delta.sub(this.velocity)
    const rate = this.delta.dot(this.velocity) < 0 ? cfg.braking : cfg.acceleration
    this.velocity.add(this.delta.clampLength(0, rate * dt))
    const wasGrounded = p.grounded
    if (this.jumpTime > 0 || (this.jump && wasGrounded)) this.jumpTime += dt
    this.jump = false
    const launch = this.jumpTime >= this.hero.motion.anticipation && wasGrounded
    if (launch) {
      this.hero.motion.takeoff()
      this.jumpTime = 0
    }
    if (p.step(this.velocity, launch)) return true
    if (p.grounded) {
      if (this.airTime > 0.075) this.hero.motion.land(p.speed)
      this.airTime = 0
    } else {
      this.airTime += dt
      this.jumpTime = 0
    }
    return false
  }
  // Development screenshot poses use the same rendered world and free camera.
  pose(from: number[], to: number[]) {
    this.mode = 'free'
    this.hero.root.visible = true
    this.clear()
    this.onMode()
    this.camera.position.fromArray(from)
    this.camera.rotation.order = 'YXZ'
    this.camera.lookAt(new T.Vector3().fromArray(to))
    this.pitch = this.camera.rotation.x
    this.yaw = this.camera.rotation.y
    this.desired.set(this.yaw, this.pitch)
  }
  dispose() {
    this.events.abort()
  }
}
