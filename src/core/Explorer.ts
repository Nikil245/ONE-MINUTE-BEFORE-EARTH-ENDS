import * as T from 'three'
import { gsap } from 'gsap'
import { controls as cfg, type Preferences } from '../config'
import type { Physics } from './Physics'
import { V } from '../world/Kit'

const descent = new T.CatmullRomCurve3([
  V(-3, 52, 71),
  V(-1.5, 43, 58),
  V(-0.5, 33, 45),
  V(0, 17, 29),
  V(0, 5.8, 17),
  V(0, 1.954, 11.036),
])
const ease = gsap.parseEase('power1.inOut')
export class Explorer {
  mode: 'title' | 'intro' | 'walk' | 'free' = 'title'
  private elapsed = 0
  private yaw = 0
  private pitch = cfg.pitch
  private desired = new T.Vector2(0, cfg.pitch)
  private distance = cfg.boom
  private accumulator = 0
  private velocity = new T.Vector3()
  private keys = new Set<string>()
  private jump = false
  private element: HTMLCanvasElement
  private events = new AbortController()
  locked = false
  onMode = () => {}
  constructor(
    private camera: T.PerspectiveCamera,
    private physics: Physics,
    canvas: HTMLCanvasElement,
    private prefs: Preferences,
  ) {
    this.element = canvas
    const signal = this.events.signal
    addEventListener(
      'keydown',
      (e) => {
        if (this.locked || this.mode === 'title') return
        if (['Space', 'F2', 'Enter'].includes(e.code)) e.preventDefault()
        if (e.repeat) return
        if (this.mode === 'intro') {
          if (e.code === 'Space' || e.code === 'Enter') this.reset()
          return
        }
        if (e.code === 'KeyR') this.reset()
        if (e.code === 'F2') {
          if (this.mode === 'free') {
            this.mode = 'walk'
            this.jump = false
            this.desired.y = Math.max(-1.16, this.desired.y)
          } else this.mode = 'free'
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
        if (this.locked || (document.pointerLockElement !== canvas && !(e.buttons & 1))) return
        if (this.mode !== 'walk' && this.mode !== 'free') return
        const scale = 0.00222 * this.prefs.sensitivity
        this.desired.x -= e.movementX * scale
        this.desired.y = T.MathUtils.clamp(
          this.desired.y - e.movementY * scale,
          this.mode === 'free' ? -1.54 : -1.16,
          1.18,
        )
      },
      { signal },
    )
  }
  clear() {
    this.keys.clear()
    this.jump = false
    this.velocity.setScalar(0)
  }
  capture() {
    if (this.mode !== 'title' && !this.locked && !document.pointerLockElement)
      this.element.requestPointerLock?.()?.catch(() => {}) // Drag-to-look also works in embedded previews.
  }
  start() {
    this.mode = 'intro'
    this.elapsed = 0
    this.capture()
    this.onMode()
  }
  reset() {
    this.mode = 'walk'
    this.clear()
    this.yaw = 0
    this.pitch = cfg.pitch
    this.desired.set(0, cfg.pitch)
    this.distance = cfg.boom
    this.accumulator = 0
    this.physics.reset()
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
    if (c.fov !== 54) {
      c.fov = 54
      c.updateProjectionMatrix()
    }
    if (this.mode === 'intro') {
      this.elapsed += dt
      if (this.elapsed < 8) {
        const t = this.elapsed / 8,
          u = t * 0.35 + ease(t) * 0.65
        descent.getPoint(u, c.position)
        c.fov = 54 + 8 * (1 - T.MathUtils.smootherstep(u, 0.26, 0.88))
        c.updateProjectionMatrix()
        const angle = T.MathUtils.lerp(-0.397, cfg.pitch, T.MathUtils.smootherstep(u, 0.37, 1))
        c.rotation.set(angle, Math.atan2(c.position.x, c.position.z + 32), 0, 'YXZ')
        return
      }
      this.reset()
    }
    dt = Math.min(dt, 0.1)
    this.yaw = T.MathUtils.damp(this.yaw, this.desired.x, 19, dt)
    this.pitch = T.MathUtils.damp(this.pitch, this.desired.y, 19, dt)
    c.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    const key = (code: string) => Number(this.keys.has(code))
    const x = key('KeyD') - key('KeyA'),
      z = key('KeyS') - key('KeyW')
    const fast = key('ShiftLeft') || key('ShiftRight')
    if (this.mode === 'free') {
      const dir = V(x, 0, z).applyQuaternion(c.quaternion)
      dir.y += key('Space') + key('KeyE') - key('KeyQ') - key('ControlLeft')
      c.position.addScaledVector(dir.normalize(), dt * (fast ? 45 : 12))
      c.position.clamp(V(-380, 0.24, -380), V(380, 239, 380))
      return
    }
    const move = V(x, 0, z)
      .normalize()
      .applyAxisAngle(V(0, 1, 0), this.yaw)
      .multiplyScalar(fast ? cfg.sprint : cfg.speed)
    this.accumulator += dt
    while (this.accumulator >= cfg.step) {
      this.velocity.lerp(move, 1 - Math.exp(-cfg.step * 18))
      this.physics.step(this.velocity, this.jump)
      this.jump = false
      this.accumulator -= cfg.step
    }
    const focus = this.physics.sample(this.accumulator / cfg.step)
    focus.y += cfg.target
    const back = V(0, 0, 1).applyQuaternion(c.quaternion)
    const max = this.physics.boom(focus, back)
    this.distance = Math.min(max, T.MathUtils.damp(this.distance, max, 9, dt))
    c.position.copy(focus).addScaledVector(back, this.distance)
  }
  // Development screenshot poses use the same rendered world and free camera.
  pose(from: number[], to: number[]) {
    this.mode = 'free'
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
