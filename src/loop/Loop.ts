import { chapters } from './Campaign'
import { Deflection } from '../story/Deflection'
import { Family } from '../story/Family'
import { Story } from '../story/Story'
import type { Character } from '../player/Character'
import type { Simulation } from '../life/Simulation'
import { endings, clues, type Ending } from './Endings'
import * as T from 'three'
import type { Explorer } from '../core/Explorer'
import type { Renderer } from '../core/Renderer'
import { Timeline, lengths, type Phase } from './Timeline'

const get = (id: string) => document.getElementById(id)!
const pad = (n: number) => String(n).padStart(2, '0')
function text(el: Node, value: string) {
  if (el.textContent !== value) el.textContent = value
}

export class Loop {
  readonly clock = new Timeline()
  readonly missions: { name: string; detail: () => string; select: () => void }[] = []
  readonly deflection: Deflection
  readonly family: Family
  readonly story: Story
  track(name: string, x: number, z: number) {
    if (this.pin?.name === name && this.pin.position.x === x && this.pin.position.z === z) return
    this.pin = { name, position: new T.Vector3(x, 1.4, z) }
  }
  pin?: { name: string; position: T.Vector3 }
  private point = new T.Vector3()
  private until = 0
  private started = false
  private introduced = -1
  private summary = ''
  private play = (dt: number) => {
    // Preserve the entire active interval even on slow frames.
    while (dt > 1e-10) {
      this.control.skyLift = this.clock.exploring ? 0 : T.MathUtils.smoothstep(this.clock.elapsed, 10, 16)
      this.control.update(Math.min(dt, 0.1), 0)
      dt -= 0.1
    }
  }
  constructor(
    private control: Explorer,
    private renderer: Renderer,
    private targets: ReturnType<typeof import('./Terminals').terminals>,
    hero: Character,
    life: Simulation,
  ) {
    this.story = new Story(this, control, hero, life)
    this.family = new Family(this, control, life)
    this.deflection = new Deflection(this, control)
    const l = this.clock
    l.change = (phase) => this.change(phase)
    targets.forEach((anchor, i) =>
      control.interactions.register(i ? 'defense' : 'meridian', {
        anchor,
        radius: 2.9,
        available: () =>
          l.allows(i ? 'defense' : 'meridian') &&
          (l.chapter !== 7 || l.final) &&
          l.state === 'playing' &&
          (i === 1 || !l.authorized),
        label: () =>
          i ? (l.authorized ? 'Launch interceptor' : 'Access defense terminal') : 'Read tracking data',
        activate: () => {
          if (!i) {
            l.discover()
            control.interactions.hide()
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
    get('watch').onclick = () => {
      if (!l.finished || !l.ending || l.paused) return
      l.elapsed = 0
      this.story.rewatch()
    }
    get('continue').onclick = () => {
      l.replay(true)
      control.capture()
    }
    get('replay').onclick = () => {
      l.replay()
      control.capture()
    }
  }
  titlePlayback = (_active: boolean) => {}
  private resume?: () => void
  get watching() {
    return !!this.resume
  }
  get canWatch() {
    return (
      !this.watching &&
      !this.clock.briefing &&
      (this.control.mode === 'title' ||
        this.clock.finished ||
        (this.clock.phase === 'playing' && this.control.mode === 'walk'))
    )
  }
  // Screen a discovered ending without making a new attempt. The real
  // countdown, mission state and dialogue resume at the same instant.
  watch(id: Ending | 'impact') {
    const l = this.clock
    if (!this.canWatch || (id === 'impact' ? l.chapter < 1 : !l.endings.has(id))) return
    const { phase, elapsed, launchTime, ending, final } = l
    const title = this.control.mode === 'title'
    if (title) this.titlePlayback(true)
    const restoreStory = this.story.suspend()
    const camera = this.renderer.camera,
      fov = camera.fov
    this.resume = () => {
      Object.assign(l, { phase, elapsed, launchTime, ending, final })
      restoreStory()
      this.resume = undefined
      this.control.cinematic = !title && phase !== 'playing'
      if (title) this.titlePlayback(false)
      camera.fov = fov
      camera.updateProjectionMatrix()
      if (phase === 'playing') this.control.update(0, 0)
      get('endJournal').click()
    }
    this.control.cinematic = true
    this.control.interactions.hide()
    get('hint').hidden = true
    l.launchTime = title || l.exploring ? 36 : phase === 'playing' ? elapsed : launchTime
    l.final = false
    l.phase = id === 'impact' ? 'impact' : 'victory'
    l.ending = id === 'impact' ? undefined : id
    l.elapsed = 0
  }
  get objective() {
    return !this.clock.final && this.pin
      ? this.pin.position
      : this.targets[Number(this.clock.authorized)].position
  }
  dismiss() {
    this.until = 0
  }
  notify(title: string, message: string) {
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
      if (phase === 'victory' || this.clock.final) document.exitPointerLock?.()
    }
    if (phase === 'respawning' || phase === 'playing') {
      c.skyLift = 0
      if (this.started) c.reset()
      this.started = true
      if (phase === 'respawning') get('hint').hidden = true
      const l = this.clock,
        ch = chapters[l.chapter]
      if (phase === 'playing' && ch && l.chapter !== this.introduced) {
        this.introduced = l.chapter
        l.briefing = c.cinematic = true
        this.story.update()
        this.story.say('ch' + l.chapter)
        const card = get('chapterCard')
        card.hidden = false
        text(card.children[0], l.chapter ? 'CHAPTER 0' + l.chapter : 'PROLOGUE')
        text(card.children[1], ch.title)
        text(card.children[2], ch.mission)
      }
    }
  }
  private dismissBriefing() {
    get('chapterCard').hidden = true
    this.clock.briefing = this.control.cinematic = false
    this.story.say()
    this.control.capture()
  }
  key(e: KeyboardEvent) {
    if (this.clock.paused || e.repeat) return
    if (this.clock.briefing) {
      if (e.code === 'Space') {
        e.preventDefault()
        e.stopImmediatePropagation()
        this.dismissBriefing()
      }
      return
    }
    if (this.resume) {
      if (e.code === 'Space') this.resume()
      return
    }
    if (e.code === 'Space' && this.clock.intercepting && !this.clock.finished) {
      e.preventDefault()
      e.stopImmediatePropagation()
      this.clock.elapsed = this.clock.duration
      return
    }
    if (this.clock.state === 'playing') this.deflection.key(e.code)
    if (e.code === 'Space' && this.clock.phase === 'rewinding') {
      e.preventDefault()
      this.clock.skip()
    }
    if (
      e.code === 'Enter' &&
      this.clock.finished &&
      !(document.activeElement instanceof HTMLButtonElement && !document.activeElement.closest('[hidden]'))
    ) {
      e.preventDefault()
      get('replay').click()
    }
  }
  update(dt: number, time: number) {
    if (this.clock.paused) return
    if (this.clock.briefing) {
      this.story.age += dt
      if (this.story.age >= (this.story.line?.duration ?? 0) + 0.1) this.dismissBriefing()
      return
    }
    if (this.resume) {
      const l = this.clock
      // Stop the impact screening before respawn can write a new loop.
      if (l.phase === 'impact' || l.phase === 'rewinding') {
        const left = (l.phase === 'impact' ? lengths.impact : 0) + lengths.rewinding - l.elapsed
        if (dt + 1e-8 >= left) {
          this.resume()
          return
        }
      }
      l.advance(dt, this.play)
      if (l.finished) this.resume()
      return
    }
    if (this.clock.phase === 'intro') {
      this.control.update(dt, time)
      if (this.control.mode !== 'title' && this.control.mode !== 'intro') this.clock.begin()
    } else this.clock.advance(dt, this.play)
  }
  display(rock: T.Vector3 | null, flash: number) {
    const l = this.clock,
      t = l.elapsed,
      phase = l.phase
    this.targets[0].authorize(l.authorized)
    const version = l.chapter + '/' + l.clues.size + '/' + l.endings.size
    if (this.summary !== version) {
      this.summary = version
      const completion = l.endings.size + ' / ' + Object.keys(endings).length
      text(get('found'), completion)
      text(get('endJournal'), 'Journal   ' + completion)
      text(get('memory'), ['J   JOURNAL', ...[...l.clues].map((id) => clues[id][0])].join('   ·   '))
    }
    this.deflection.draw()
    get('loop').hidden = phase === 'intro'
    if (phase === 'intro') return
    const live = phase === 'playing'
    const memo = get('memory')
    memo.hidden = !live || l.briefing || l.exploring

    const clock = get('clock')
    clock.hidden = l.briefing || l.exploring || l.failed || (!live && phase !== 'impact')
    get('final').hidden = !live || !l.final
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
      remember
        ? 'You remember.'
        : rewind
          ? '00:' + pad(Math.floor((t * 60) / 6.4))
          : 'Interceptor launched',
    )
    if (l.ending === 'scientist') {
      caption.hidden = l.finished
      text(
        caption.firstElementChild!,
        t < 4 ? 'PROJECT CHRONOS   /   PERSONAL LOG' : 'DR. ADRIAN VALE   /   LEAD PHYSICIST',
      )
      text(
        caption.lastElementChild!,
        t < 4
          ? 'That’s my face. My signature.'
          : t < 8
            ? 'We built it together. I set it to repeat the last minute.'
            : l.storyMode
              ? 'The warning starts the loop. Only my key can stop it.'
              : 'I kept the shutdown key. One last try.',
      )
    }
    const scene = l.sceneTime
    if (l.ending === 'break-loop' && scene >= 6.45) {
      caption.hidden = l.finished
      text(caption.firstElementChild!, scene < 10 ? 'PROJECT CHRONOS   /   OFFLINE' : 'T + 00:01')
      text(caption.lastElementChild!, scene < 10 ? 'Anchor signal lost' : 'The sun keeps moving.')
    }
    if (l.finale && scene >= 10) {
      caption.hidden = scene >= 15
      const offset = Math.floor(scene - 11)
      text(caption.firstElementChild!, 'T ' + (offset < 0 ? '−' : '+') + ' 00:' + pad(Math.abs(offset)))
      text(caption.lastElementChild!, offset < 1 ? '' : 'The sun keeps moving.')
    }
    if (l.ending === 'sacrifice') {
      caption.hidden = l.finished || t < 7.8 || (t >= 11.8 && t < 14.6)
      text(caption.firstElementChild!, t < 11.8 ? 'CHRONOS   /   MANUAL HOLD' : 'MERIDIAN   /   B1')
      text(caption.lastElementChild!, t < 11.8 ? 'Trajectory clear' : 'Signal lost')
    }
    if (l.ending === 'second') {
      caption.hidden = l.finished || (t >= 3 && t < 5.6) || t >= 8
      text(caption.firstElementChild!, 'MERIDIAN   /   TIDAL ARRAY')
      text(caption.lastElementChild!, t < 3 ? 'Field engaged' : 'Impact averted')
    }
    if (l.ending === 'family') {
      caption.hidden = l.finished || t < 4.4
      text(caption.firstElementChild!, 'CONTINUITY VAULT   /   −18 M')
      text(caption.lastElementChild!, t < 6.3 ? 'Seal confirmed' : 'Four heartbeats.')
    }
    if (l.ending === 'bunker') {
      caption.hidden = l.finished || (t >= 2.85 && t < 6.2)
      text(caption.firstElementChild!, t < 3 ? 'CONTINUITY VAULT   /   −18 M' : 'EMERGENCY BAND   /   01')
      text(caption.lastElementChild!, t < 3 ? 'Seal confirmed' : 'Is anyone still out there?')
    }
    get('shorten').hidden = !this.watching && !(rewind && l.number > 1) && !(l.intercepting && !l.finished)
    text(
      get('shorten').lastChild!,
      this.watching ? ' Return to Journal' : l.intercepting ? ' Skip cinematic' : ' Skip rewind',
    )
    get('watch').hidden = !l.finished || !l.ending
    get('ending').hidden = !l.finished
    if (l.finished) {
      get('continue').hidden = l.storyMode || l.ending !== 'humanity'
      text(
        get('replay'),
        l.failed
          ? 'Try again ↵'
          : l.chapter === 8
            ? 'Free Exploration ↵'
            : l.storyMode
              ? 'Next chapter ↵'
              : l.ending === 'humanity'
                ? 'Restart mission ↵'
                : 'Play again ↵',
      )
    }
    if (l.finished && !l.finale)
      text(get('ending').querySelector('small')!, l.failed ? 'NO REWIND' : 'ENDING UNLOCKED')
    if (l.failed) {
      text(get('ending').querySelector('h2')!, 'Timeline lost')
      text(
        get('ending').querySelector('p')!,
        'The anchor went dark before you could launch. Try again with your memories intact.',
      )
    }
    if (l.finished && l.ending && !l.finale) {
      const ending = endings[l.ending]
      text(get('ending').querySelector('h2')!, ending.name)
      text(
        get('ending').querySelector('p')!,
        ending.message || 'Earth survived in ' + l.number + (l.number === 1 ? ' loop' : ' loops') + '.',
      )
    }
    const credits = l.finale && l.finished
    get('credits').hidden = !credits
    if (credits) {
      text(get('ending').querySelector('small')!, 'T−60')
      text(get('ending').querySelector('h2')!, 'Tomorrow Begins.')
      text(
        get('ending').querySelector('p')!,
        l.total + ' loops   ·   7 chapters + prologue   ·   ' + l.endings.size + ' endings discovered',
      )
    }
    get('flash').style.opacity = String(flash)
    get('discovery').hidden = !live || t >= this.until
    const obj = get('objective'),
      marker = get('waypoint'),
      bearing = get('bearing')
    obj.hidden = marker.hidden = !live || l.briefing || l.exploring
    bearing.hidden = true
    const comet = get('cometMarker')
    comet.hidden = true
    if (!live || l.briefing || l.exploring) return
    if (l.chapter === 0) {
      marker.hidden = true
      text(obj.firstElementChild!, 'PROLOGUE')
      text(obj.lastElementChild!, 'Look up • Hold L')
      return
    }
    if (this.control.physics.sublevel) {
      marker.hidden = true
      text(obj.firstElementChild!, 'MERIDIAN   /   B1')
      text(
        obj.lastElementChild!,
        l.storyMode && this.pin
          ? this.pin.name
          : this.deflection.manual
            ? 'Center • Stay behind   /   X to cancel'
            : l.canShutdown
              ? 'Center • Shutdown   /   Left • Trajectory'
              : 'Center • Log   /   Left • Trajectory',
      )
      return
    }
    const pin = l.final ? undefined : this.pin
    const target = this.objective
    const camera = this.renderer.camera
    camera.updateMatrixWorld()
    const pos =
      this.control.mode === 'driving' ? this.control.vehicle.car.root.position : this.control.physics.feet
    const car = this.control.vehicle.car.root.position
    const range = pos.distanceTo(car)
    if (l.number <= 2 && this.control.mode === 'walk' && range > 3 && range <= 35) {
      this.point.copy(car)
      this.point.y += 2.15
      this.point.project(camera)
      if (Math.abs(this.point.x) < 0.92 && Math.abs(this.point.y) < 0.69 && Math.abs(this.point.z) < 1) {
        comet.hidden = false
        comet.style.left = 50 + 50 * this.point.x + '%'
        comet.style.top = 50 - 50 * this.point.y + '%'
      }
    }
    const distance = Math.round(Math.hypot(pos.x - target.x, pos.z - target.z))
    text(obj.firstElementChild!, l.authorized ? '02    /    SAVE EARTH' : '01    /    DISCOVER THE TRUTH')
    text(obj.lastElementChild!, l.authorized ? 'Coastal Defense' : 'Meridian Research')
    if (pin) {
      text(obj.firstElementChild!, 'JOURNAL   /   LEAD')
      text(obj.lastElementChild!, pin.name)
    }
    if (l.storyMode) text(obj.firstElementChild!, '0' + l.chapter + '   /   ' + chapters[l.chapter]?.title)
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
