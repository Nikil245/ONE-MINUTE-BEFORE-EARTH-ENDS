import * as T from 'three'
import type { Explorer } from '../core/Explorer'
import type { Renderer } from '../core/Renderer'
import { Timeline, type Phase } from './Timeline'

const get = (id: string) => document.getElementById(id)!
const pad = (n: number) => String(n).padStart(2, '0')
function text(el: Element, value: string) {
  if (el.textContent !== value) el.textContent = value
}

export class Loop {
  readonly clock = new Timeline()
  private point = new T.Vector3()
  private until = 0
  private started = false
  private play = (dt: number) => {
    // Preserve the entire active interval even on slow frames.
    while (dt > 1e-10) {
      this.control.skyLift = T.MathUtils.smoothstep(this.clock.elapsed, 10, 16)
      this.control.update(Math.min(dt, 0.1), 0)
      dt -= 0.1
    }
  }
  constructor(
    private control: Explorer,
    private renderer: Renderer,
    private targets: T.Object3D[],
  ) {
    const l = this.clock
    l.change = (phase) => this.change(phase)
    targets.forEach((anchor, i) =>
      control.interactions.register(i ? 'defense' : 'meridian', {
        anchor,
        radius: 2.9,
        available: () => l.state === 'playing',
        label: () =>
          i ? (l.authorized ? 'Launch interceptor' : 'Access defense terminal') : 'Read tracking data',
        activate: () => {
          if (!i) {
            l.discover()
            this.notify(
              'TRAJECTORY CONFIRMED   /   NORTH HARBOR   ·   CODE 4917',
              'Defense authorization acquired. Reach Coastal Defense.',
            )
          } else if (!l.launch()) {
            this.notify('ACCESS DENIED', 'Find the authorization code at Meridian Research.')
          }
          return false
        },
      }),
    )
    get('replay').onclick = () => {
      l.replay()
      control.capture()
    }
  }
  private notify(title: string, message: string) {
    const line = document.createElement('small')
    line.textContent = title
    get('discovery').replaceChildren(line, message)
    this.until = this.clock.elapsed + 5
  }
  private change(phase: Phase) {
    const c = this.control
    this.until = 0
    c.cinematic = phase !== 'playing'
    if (phase === 'impact' || phase === 'victory') {
      c.clear()
      c.vehicle.audio.motor?.stop()
      for (const key of ['notice', 'hint', 'speedometer']) get(key).hidden = true
      if (phase === 'victory') document.exitPointerLock?.()
    }
    if (phase === 'respawning' || phase === 'playing') {
      c.skyLift = 0
      if (this.started) c.reset()
      this.started = true
      if (phase === 'respawning') get('hint').hidden = true
    }
  }
  key(e: KeyboardEvent) {
    if (this.clock.paused || e.repeat) return
    if (e.code === 'Space' && this.clock.phase === 'rewinding') {
      e.preventDefault()
      this.clock.skip()
    }
    if (e.code === 'Enter' && this.clock.finished) {
      e.preventDefault()
      get('replay').click()
    }
  }
  update(dt: number, time: number) {
    if (this.clock.paused) return
    if (this.clock.phase === 'intro') {
      this.control.update(dt, time)
      if (this.control.mode !== 'title' && this.control.mode !== 'intro') this.clock.begin()
    } else this.clock.advance(dt, this.play)
  }
  display(rock: T.Vector3 | null, flash: number) {
    const l = this.clock,
      t = l.elapsed,
      phase = l.phase
    get('loop').hidden = phase === 'intro'
    if (phase === 'intro') return
    const live = phase === 'playing'
    const clock = get('clock')
    clock.hidden = !live && phase !== 'impact'
    const sec = Math.ceil(l.remaining - 1e-9)
    text(clock.querySelector('strong')!, sec === 60 ? '01:00' : '00:' + pad(Math.max(0, sec)))
    text(clock.querySelector('span')!, pad(l.number))
    const alert = sec <= 10 ? 'red' : sec <= 30 ? 'gold' : 'normal'
    if (clock.dataset.alert !== alert) clock.dataset.alert = alert
    clock.style.setProperty('--left', String(l.remaining / 60))
    clock.style.opacity = sec <= 10 ? String(0.89 + 0.11 * Math.cos(2 * Math.PI * t)) : '1'
    const caption = get('caption')
    const rewind = phase === 'rewinding',
      remember = phase === 'respawning'
    caption.hidden = !(rewind || remember || (phase === 'victory' && t < 4.3))
    text(
      caption.firstElementChild!,
      remember ? 'LOOP ' + pad(l.number) : rewind ? '◀◀   TIME REVERSAL' : 'COASTAL DEFENSE',
    )
    text(
      caption.lastElementChild!,
      remember ? 'You remember.' : rewind ? '00:' + pad(Math.floor((t * 60) / 6.4)) : 'Interceptor launched',
    )
    get('shorten').hidden = !(rewind && l.number > 1)
    get('ending').hidden = !l.finished
    if (l.finished)
      text(
        get('ending').querySelector('p')!,
        'Earth survived in ' + l.number + (l.number === 1 ? ' loop' : ' loops') + '.',
      )
    get('flash').style.opacity = String(flash)
    get('discovery').hidden = !live || t >= this.until
    const obj = get('objective'),
      marker = get('waypoint'),
      bearing = get('bearing')
    obj.hidden = marker.hidden = !live
    bearing.hidden = true
    if (!live) return
    const target = this.targets[Number(l.authorized)].position
    const camera = this.renderer.camera
    camera.updateMatrixWorld()
    const pos =
      this.control.mode === 'driving' ? this.control.vehicle.car.root.position : this.control.physics.feet
    const distance = Math.round(Math.hypot(pos.x - target.x, pos.z - target.z))
    text(obj.firstElementChild!, l.authorized ? '02    /    SAVE EARTH' : '01    /    DISCOVER THE TRUTH')
    text(obj.lastElementChild!, l.authorized ? 'Coastal Defense' : 'Meridian Research')
    this.point.copy(target)
    this.point.y += 1.25
    this.point.applyMatrix4(camera.matrixWorldInverse)
    const right = this.point.x > 0,
      behind = this.point.z >= 0
    this.point.applyMatrix4(camera.projectionMatrix)
    const edge = behind || Math.abs(this.point.x) > 0.89
    marker.style.left = (edge ? (right ? 95 : 5) : 50 + 50 * this.point.x) + '%'
    marker.style.top = (edge ? 46 : T.MathUtils.clamp(50 - this.point.y * 50, 24, 76)) + '%'
    marker.dataset.edge = edge ? (right ? 'right' : 'left') : ''
    text(marker.lastElementChild!, distance + ' m')
    marker.hidden = distance < 4
    if (rock) {
      this.point.copy(rock).applyMatrix4(camera.matrixWorldInverse)
      const angle = Math.atan2(this.point.x, -this.point.z)
      this.point.applyMatrix4(camera.projectionMatrix)
      if (Math.abs(angle) > 1.57 || Math.abs(this.point.x) > 1 || Math.abs(this.point.y) > 1) {
        bearing.hidden = false
        text(bearing, Math.abs(angle) < 0.5 ? '▲   ASTEROID' : angle > 0 ? 'ASTEROID   ▶' : '◀   ASTEROID')
      }
    }
  }
}
