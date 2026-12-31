import * as T from 'three'
import { controls } from '../config'
import type { Physics } from '../core/Physics'
import { Comet, radius, spawn, spawnYaw } from './Comet'

const dt = controls.step
const { damp, clamp, lerp } = T.MathUtils
const zero = new T.Vector3()
const up = new T.Vector3(0, 1, 0)
const axis = new T.Vector3(1, 0, 0)
const approach = (v: number, amount: number) => Math.sign(v) * Math.max(0, Math.abs(v) - amount)

export class Drive {
  readonly body
  readonly collider
  private before = new T.Vector3()
  private position = new T.Vector3()
  private prevYaw = 0
  private velocity = new T.Vector3()
  private yawVelocity = new T.Vector3()
  private prevSpin = 0
  private spin = 0
  private reverseHold = 0
  private suspension = [0, 0, 0, 0]
  yaw = 0
  speed = 0
  slip = 0
  steer = 0
  impact = 0
  braking = false
  lights = false
  constructor(
    private physics: Physics,
    readonly car: Comet,
  ) {
    const { body, collider } = physics.chassis()
    this.body = body
    this.collider = collider
    this.reset()
  }
  reset() {
    this.position.copy(spawn)
    this.yaw = spawnYaw
    this.body.setTranslation(spawn, true)
    this.body.setRotation(new T.Quaternion().setFromAxisAngle(up, this.yaw), true)
    this.spin = 0
    this.lights = false
    this.suspension.fill(0)
    this.park()
  }
  park() {
    this.speed = this.slip = this.steer = this.reverseHold = 0
    this.impact = 0
    this.braking = false
    this.body.setLinvel(zero, false)
    this.body.setAngvel(zero, false)
    this.body.sleep()
    this.before.copy(this.position)
    this.prevYaw = this.yaw
    this.prevSpin = this.spin
    this.car.chassis.rotation.set(0, 0, 0)
    this.sample(1, false)
  }
  step(keys: ReadonlySet<string>) {
    const b = this.body
    const accelerator = keys.has('KeyW'),
      brake = keys.has('KeyS'),
      hand = keys.has('Space')
    const turn = Number(keys.has('KeyA')) - Number(keys.has('KeyD'))
    const old = this.speed,
      magnitude = Math.abs(old)
    this.braking = hand || (brake && old >= 0) || (accelerator && old < 0)
    let v = old
    if (hand) v = approach(v, 12 * dt)
    else if (brake) {
      if (v > 0) v = approach(v, 18 * dt)
      else if (this.reverseHold >= 0.2) v = Math.max(-8, v - 7 * dt)
      this.reverseHold = v > 0 ? 0 : this.reverseHold + dt
    } else if (accelerator) v = v < 0 ? approach(v, 18 * dt) : Math.min(24, v + (12 - 0.21 * v) * dt)
    else v = approach(v, (1.75 + 0.006 * v * v) * dt)
    if (!brake || hand) this.reverseHold = 0
    this.steer = damp(this.steer, turn * 0.52, turn ? 8 : 12, dt)
    const maxRate = 2.4 / (1 + 0.065 * magnitude)
    const rate =
      (this.steer / 0.52) * Math.sign(v) * Math.min(Math.abs(v) * 0.195, maxRate) * (hand ? 1.16 : 1)
    const side = approach(this.slip * Math.exp(-dt * (hand ? 2.4 : 11)), dt * 0.45)
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    this.velocity.set(-c * v + s * side, 0, s * v + c * side)
    b.setLinvel(this.velocity, true)
    b.setAngvel(this.yawVelocity.set(0, rate, 0), true)
    this.before.copy(this.position)
    this.prevYaw = this.yaw
    this.prevSpin = this.spin
    this.physics.world.step()
    const q = b.rotation(),
      pos = b.translation(),
      vel = b.linvel()
    const delta = 2 * Math.atan2(q.y, q.w) - this.yaw
    this.yaw += Math.atan2(Math.sin(delta), Math.cos(delta))
    const cos = Math.cos(this.yaw),
      sin = Math.sin(this.yaw)
    this.speed = clamp(-cos * vel.x + sin * vel.z, -8, 24)
    this.slip = clamp(sin * vel.x + cos * vel.z, -6, 6)
    this.spin += ((pos.x - this.before.x) * -c + (pos.z - this.before.z) * s) / radius
    // Sample the four contact patches, independently of bumper contacts.
    let height = 0
    for (let i = 0; i < 4; i++) {
      const x = i < 2 ? -1.5 : 1.48,
        z = i % 2 ? -0.918 : 0.918
      const ground = this.physics.ground(pos.x + x * cos + z * sin, pos.z - x * sin + z * cos, this.collider)
      this.suspension[i] = damp(this.suspension[i], clamp(ground, -0.01, 0.16), 32, dt)
      height += this.suspension[i] * 0.25
    }
    this.position.set(pos.x, height, pos.z)
    if (Math.abs(pos.y - height) > 0.0001) b.setTranslation(this.position, true)
    this.impact = Math.max(this.impact * 0.84, clamp((Math.abs(v - this.speed) - 1.2) / 8, 0, 1))
    const [fl, fr, rl, rr] = this.suspension
    const roll = (fl + rl - fr - rr) * 0.13
    const pitch = (rl + rr - fl - fr) * 0.095
    const tilt = this.car.chassis.rotation
    tilt.z = damp(tilt.z, clamp((old - this.speed) * 0.082 + pitch, -0.034, 0.043), 8, dt)
    tilt.x = damp(tilt.x, clamp(-v * rate * 0.0015 + roll, -0.045, 0.045), 9, dt)
  }
  sample(alpha: number, running: boolean) {
    const car = this.car
    car.root.position.lerpVectors(this.before, this.position, alpha)
    car.root.rotation.y = lerp(this.prevYaw, this.yaw, alpha)
    const angle = lerp(this.prevSpin, this.spin, alpha)
    car.wheels.forEach((wheel, i) => {
      wheel.rotation.z = angle
      const hub = car.knuckles[i] ?? wheel
      hub.position.y = radius + this.suspension[i] - this.position.y
    })
    for (const pivot of car.knuckles) pivot.rotation.y = this.steer
    car.steering.quaternion
      .copy(car.base)
      .multiply(new T.Quaternion().setFromAxisAngle(axis, -this.steer * 2.5))
    const lamps = car.lamps
    lamps.Headlights.emissiveIntensity = this.lights ? 6 : 0.25
    lamps.Taillights.emissiveIntensity = this.lights ? 2.6 : 0.75
    lamps.DRL.emissiveIntensity = running ? 1.8 : 0.2
    lamps.BrakeLights.emissiveIntensity = this.braking ? 6 : 0.3
    lamps.ReverseLights.emissiveIntensity = this.speed < -0.2 ? 5 : 0.05
  }
}
