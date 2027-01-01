import * as T from 'three'
import type { Renderer } from '../core/Renderer'
import type { Preferences } from '../config'
import type { Character } from '../player/Character'
import type { Aftermath } from '../loop/Aftermath'
import { Timeline } from '../loop/Timeline'
import { Titles } from './Titles'
import { Mix } from './Mix'

const { smoothstep: s, lerp } = T.MathUtils
const duration = 45
const element = (id: string) => document.getElementById(id)!

// This clock is sampled as footage. It never enters a gameplay phase through
// Timeline.advance, grants discoveries, or touches either save.
export class Opening {
  readonly clock = new Timeline(false)
  readonly titles = new Titles()
  readonly mix = new Mix()
  active = false
  paused = false
  time = 0
  private watch = false
  private feet = new T.Vector3()
  private head: T.Object3D
  private pose = new T.Quaternion()
  constructor(
    private r: Renderer,
    private hero: Character,
    private lab: ReturnType<typeof import('../world/Lab').lab>,
    private effects: Aftermath,
    private prefs: Preferences,
    private finish: (watch: boolean) => void,
  ) {
    this.head = hero.root.getObjectByName('Head')!
    element('filmSkip').onclick = () => this.stop()
    element('filmPause').onclick = () => this.toggle()
  }
  start(ctx: AudioContext, watch: boolean) {
    this.watch = watch
    this.active = true
    this.time = 0
    this.paused = false
    element('filmPause').textContent = 'Pause'
    element('film').hidden = false
    this.mix.load(ctx)
  }
  private toggle() {
    this.paused = !this.paused
    element('filmPause').textContent = this.paused ? 'Resume' : 'Pause'
    if (this.paused) this.mix.stop()
  }
  key(event: KeyboardEvent) {
    if (event.code === 'Enter' && document.activeElement instanceof HTMLButtonElement) return
    event.stopImmediatePropagation()
    event.preventDefault()
    if (event.repeat) return
    if (event.code === 'Space' || event.code === 'Escape') this.stop()
    if (event.code === 'KeyP') this.toggle()
  }
  stop() {
    if (!this.active) return
    this.active = false
    this.mix.stop()
    element('film').hidden = true
    this.r.focusFilm(0, false)
    this.lab.room.visible = false
    this.hero.motion.reset()
    this.hero.root.visible = false
    this.finish(this.watch)
  }
  update(dt: number, blocked: boolean) {
    if (!this.paused && !blocked && this.mix.ready) this.time += dt
    if (this.time >= duration) {
      this.stop()
      return
    }
    this.mix.sync(this.time, this.prefs, blocked || this.paused)
    const t = this.time,
      l = this.clock
    l.ending = undefined
    l.phase = 'playing'
    l.elapsed = t < 15 ? t * 0.93 : t < 23 ? 14 + (t - 15) * 2.675 : t < 30 ? 35.4 + ((t - 23) * 24.6) / 7 : 0
    if (t >= 30 && t < 31.75) {
      l.phase = 'impact'
      l.elapsed = (t - 30) * 2
    }
    if (t >= 31.75 && t < 35.5) {
      l.phase = 'rewinding'
      l.elapsed = ((t - 31.75) * 6.4) / 3.75
    }
    if (t >= 35.5 && t < 37) {
      l.phase = 'respawning'
      l.elapsed = (t - 35.5) * 1.13
    }
    if (t >= 37) l.elapsed = t - 37
    if (t >= 40.7 && t < 41.56) {
      l.phase = 'victory'
      l.launchTime = 28
      l.elapsed = 0.54 + (t - 40.7) * 1.32
      l.ending = 'humanity'
    }
  }
  // Keep footsteps near real speed even as the asteroid accelerates.
  // The reversal cuts to a short section of the saved street history.
  get streetTime() {
    const t = this.time
    if (t >= 33.95 && t < 35.5) return (35.5 - t) * 3.2
    if (t >= 23 && t < 28) return 36 + (t - 23) * 1.35
    if (t >= 17.6 && t < 20.25) return 20.4 + (t - 17.6) * 1.12
    return undefined
  }
  // Compose each shot from absolute time so pause, capture and live playback
  // share the same camera, skeleton and destructive effects.
  draw() {
    const { r, hero, time: t, clock: l } = this,
      c = r.camera
    const shot = (fov: number, x: number, y: number, z: number, tx: number, ty: number, tz: number) => {
      c.fov = fov
      c.position.set(x, y, z)
      c.lookAt(tx, ty, tz)
    }
    const street = t >= 23 && t < 30,
      run = t >= 41.56 && t < 43.1
    hero.root.visible = (t >= 8 && t < 15) || street || (t >= 35.5 && t < 37) || run
    hero.place(this.feet.set(0, 0.171, run ? -30 - (t - 41.56) * 6.8 : street ? -17.7 : 6.9), Math.PI)
    hero.motion.film(t, run)
    this.pose.copy(this.head.quaternion)
    this.head.rotateY(0.43 * Math.sin((t - 10) * 1.36) * (1 - s(t, 14, 15)))
    this.head.rotateX(street ? -0.46 : 0.14 * Math.cos(t * 2.5))
    let focus = 0
    c.fov = 55
    if (t < 2.8) {
      const u = t / 2.8
      shot(48, 72 - 30 * u, 51 - 10 * u, -247 + 19 * u, -15, 9, -148)
    } else if (t < 5.3) {
      const u = (t - 2.8) / 2.5
      shot(50, -27 + 13 * u, 87 - 25 * u, 99 - 28 * u, 0, 2, -18)
    } else if (t < 8) {
      const u = (t - 5.3) / 2.7
      shot(44, 17 - 14 * u, 24 - 17 * u, 37 - 16 * u, 0, 1, 0)
    } else if (t < 11.25) {
      const u = (t - 8) / 3.25
      shot(42, -1.7 + 1.3 * u, 1.6 + 0.38 * u, 10.4 - 0.76 * u, 0, 1.47, 6.68)
      focus = c.position.distanceTo(hero.root.position) - 0.24
    } else if (t < 15) {
      const a = lerp(1.02, 0.32, (t - 11.25) / 3.75)
      shot(45, 1.02 * Math.sin(a), 1.74, 6.9 - 1.02 * Math.cos(a), 0, 1.69, 6.9)
      focus = 1.02
    } else if (t < 17.6) {
      shot(34, 3.2 + (t - 15) * 1.36, 6, -18 - (t - 15) * 1.5, 14.8, 10, -33)
    } else if (t < 20.25) {
      shot(38, 1.94 + (t - 17.6) * 0.53, 1.22, 4.16, 4.05, 1.44, 6.1)
    } else if (t < 23) {
      shot(42, 0, 2.3, -18, 0, 23 + 18 * (t - 20.25), -139)
    } else if (t < 25.1) {
      shot(47, 3 - 2 * (t - 23), 4, -10 - (t - 23), 0, 1, -26)
    } else if (t < 27.9) {
      shot(50, -1.7 + 0.52 * (t - 25.1), 1.04, -15.24, 0, 2.45, -21)
    } else if (t < 30) {
      shot(32, 0, 31, -53, 0, 56, -152)
    } else if (t >= 37 && t < 38) {
      shot(46, 74 + t - 37, 1.5, -133 - (t - 37) * 2, 78, 2, -143)
    } else if (t >= 38 && t < 39.1) {
      shot(39, 71.5 - 0.74 * (t - 38), 1.33, 34.1, 70, 1.21, 38)
      focus = 4
    } else if (run) {
      shot(50, 1.32 - 0.8 * (t - 41.56), 1.28, hero.root.position.z + 3.85, 0, 1.45, hero.root.position.z - 1)
    }
    const flash = this.effects.sample(l)
    this.lab.room.visible = t >= 39.1 && t < 40.7
    if (this.lab.room.visible) {
      const u = t - 39.1
      this.lab.spin(t, 1)
      if (u < 0.8) this.lab.room.aim(c, -1.6 + u, 1.82, 2.43 - u, 0, 2.18, -2.86)
      else this.lab.room.aim(c, 1.6 - 0.68 * u, 2.44, -0.44, 0, 2.2, -2.86)
      r.sun.intensity = 0.12
      r.scene.environmentIntensity = 0.23
    }
    if (t >= 27.9 && t < 30) c.lookAt(this.effects.rock.body.position)
    if (t >= 33.95 && t < 35.5) {
      const u = (t - 33.95) / 1.55
      shot(47, 2 - u * 3, 9 - u * 4, -15 + u * 2, 0, 1, -26)
    }
    c.updateProjectionMatrix()
    r.focusFilm(focus, true)
    this.titles.draw(t, flash, this.prefs)
  }
  restore() {
    this.head.quaternion.copy(this.pose)
  }
}
