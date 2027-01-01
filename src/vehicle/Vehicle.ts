import * as T from 'three'
import type { Ambience } from '../core/Ambience'
import type { Physics } from '../core/Physics'
import type { Character } from '../player/Character'
import type { Comet } from './Comet'
import { Drive } from './Drive'
import { Driver } from './Driver'
import { Chase } from './Chase'
import { controls } from '../config'

const exitSpeed = 1.65

type Mode = 'entering' | 'driving' | 'exiting'

export class Vehicle {
  readonly drive: Drive
  readonly camera: Chase
  readonly driver: Driver
  readonly landing = new T.Vector3()
  side = 1
  stopping = false
  private elapsed = 0
  private timeLeft = 0
  private notice = document.querySelector<HTMLElement>('#notice')!
  private meter = document.querySelector<HTMLElement>('#speedometer')!
  private speed = this.meter.querySelector('strong')!
  private gear = this.meter.querySelector('span')!
  private lights = this.meter.querySelector('b')!
  constructor(
    readonly car: Comet,
    private physics: Physics,
    private hero: Character,
    camera: T.PerspectiveCamera,
    readonly audio: Ambience,
    private shadow: (active: boolean) => void,
  ) {
    this.drive = new Drive(physics, car)
    this.camera = new Chase(camera, physics, this.drive)
    this.driver = new Driver(hero, car)
  }
  available(side: number) {
    // The road-facing passenger door is a fallback. The driver door
    // remains available even after a forced passenger exit.
    const local = this.car.root.worldToLocal(this.physics.feet.clone())
    if (local.z * side <= 0.72 || Math.abs(local.y) >= 0.55) return false
    return side > 0 || this.side < 0 || (!this.space(1, true) && !this.space(1, false))
  }
  private message(text: string) {
    this.notice.textContent = text
    this.notice.hidden = false
    this.timeLeft = 1.7
  }
  private space(side: number, entering: boolean) {
    const anchor = side < 0 ? 'ExitPassenger' : entering ? 'EntryDriver' : 'ExitDriver'
    this.car.anchors[anchor].getWorldPosition(this.landing)
    if (this.physics.landing(this.landing, this.drive.collider, this.drive.yaw, side)) return true
    // The original park anchor straddles the kerb. Try a half-step onto the pavement.
    this.landing.addScaledVector(new T.Vector3(0, 0, side).applyQuaternion(this.car.root.quaternion), 0.34)
    return this.physics.landing(this.landing, this.drive.collider, this.drive.yaw, side)
  }
  enter(distance: number, side: number, carry = 0) {
    // Entry and exit anchors differ by 4 cm. At a kerb, also try the exact
    // clearance test that allowed the driver to get out.
    if (!this.space(side, true) && (side < 0 || !this.space(side, false))) {
      this.message('Door blocked')
      return false
    }
    this.physics.street?.reserve(this.landing)
    this.shadow(true)
    this.physics.suspend()
    this.driver.start(this.landing, side, true)
    this.camera.begin(distance)
    this.side = side
    this.elapsed = Math.max(0, carry)
    this.notice.hidden = true
    return true
  }
  cancelExit() {
    if (!this.stopping) return
    this.stopping = false
    this.notice.hidden = true
  }
  exit() {
    if (this.stopping) {
      this.cancelExit()
      return false
    }
    if (Math.hypot(this.drive.speed, this.drive.slip) > exitSpeed) {
      this.stopping = true
      this.message('Stopping to exit')
      this.timeLeft = Infinity
      return false
    }
    // Test the doors at the final physical pose, including the last fraction of a step.
    this.drive.sample(1, true)
    const side = this.space(1, false) ? 1 : -1
    if (side < 0 && !this.space(side, false)) {
      this.message('Exit blocked · Move the car')
      return false
    }
    this.physics.street?.reserve(this.landing)
    this.side = side
    this.audio.motor?.stop()
    this.drive.park()
    this.driver.start(this.landing, this.side, false)
    this.camera.begin(this.camera.distance)
    this.meter.hidden = this.notice.hidden = true
    return true
  }
  tick(dt: number) {
    if (!this.notice.hidden && (this.timeLeft -= dt) <= 0) this.notice.hidden = true
  }
  private showSpeed() {
    const speed = Math.round(Math.hypot(this.drive.speed, this.drive.slip) * 3.6).toString()
    const gear = this.drive.speed < -0.1 ? 'R' : this.drive.speed > 0.1 ? 'D' : 'N'
    if (speed !== this.speed.textContent) this.speed.textContent = speed
    if (gear !== this.gear.textContent) this.gear.textContent = gear
    if (this.lights.hidden === this.drive.lights) this.lights.hidden = !this.drive.lights
  }
  update(mode: Mode, dt: number, keys: ReadonlySet<string>): Mode | 'walk' {
    this.elapsed += dt
    if (mode === 'driving') {
      while (this.elapsed + 1e-9 >= controls.step) {
        this.elapsed -= controls.step
        this.drive.step(keys, this.stopping)
        if (this.stopping && Math.hypot(this.drive.speed, this.drive.slip) <= exitSpeed) {
          this.cancelExit()
          if (this.exit()) return 'exiting'
        }
      }
      this.drive.sample(this.elapsed / controls.step, true)
      this.audio.motor?.update(
        this.drive.speed,
        !this.stopping && (keys.has('KeyW') || (this.drive.speed < -0.1 && keys.has('KeyS'))),
        this.drive.slip,
        keys.has('KeyH'),
      )
      this.showSpeed()
      this.driver.pose(1, false, dt)
      this.camera.update(dt, mode, 1, this.landing, this.side)
      return mode
    }
    const entering = mode === 'entering'
    const duration = entering ? 1.95 : 1.52
    const progress = Math.min(1, (this.elapsed + 1e-9) / duration)
    const previous = (this.elapsed - dt + 1e-9) / duration
    const latch = entering ? 0.25 : 0.035,
      close = entering ? 0.959 : 0.74
    if (previous < latch && progress >= latch) this.audio.motor?.door(true)
    if (previous < close && progress >= close) this.audio.motor?.door(false)
    this.driver.pose(entering ? progress : 1 - progress, entering, dt)
    this.camera.update(dt, mode, progress, this.landing, this.side)
    if (progress < 1) return mode
    this.elapsed = Math.max(0, this.elapsed - duration)
    this.physics.street?.reserve()
    if (entering) {
      this.audio.motor?.ignite()
      this.showSpeed()
      this.meter.hidden = false
      this.drive.sample(1, true)
      return 'driving'
    }
    this.driver.reset()
    this.shadow(false)
    this.physics.reset(this.landing)
    this.physics.step(new T.Vector3(), false)
    this.hero.place(this.physics.feet, this.car.root.rotation.y + (this.side > 0 ? Math.PI : 0))
    return 'walk'
  }
  get remainder() {
    return this.elapsed
  }
  reset() {
    this.cancelExit()
    this.physics.street?.reset()
    this.side = 1
    this.elapsed = 0
    this.driver.reset()
    this.audio.motor?.stop()
    this.drive.reset()
    this.shadow(false)
    this.meter.hidden = this.notice.hidden = true
  }
}
