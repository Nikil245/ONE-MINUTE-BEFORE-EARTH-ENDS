import { MathUtils, Quaternion, Object3D } from 'three'
import type { Loop } from '../loop/Loop'
import type { Explorer } from '../core/Explorer'
import type { Character } from '../player/Character'
import type { Simulation } from '../life/Simulation'
import lines from './lines.json'

const key = 't60.memories.v1'
const bank = new Map(lines.map((l) => [l.key, l]))
export type Cue = (typeof lines)[number]
const flashback = document.getElementById('flashback')!
const s = MathUtils.smoothstep

// Dialogue follows simulation time. Input never waits for a line to finish.
export class Story {
  readonly memories = new Set<string>()
  private head: Object3D
  private pose = new Quaternion()
  private active = false
  private queue: Cue[] = []
  private phase = 'intro'
  private previous = 0
  private serial = 0
  age = 0
  get line() {
    return this.queue[0] as Cue | undefined
  }
  constructor(
    private game: Loop,
    private control: Explorer,
    hero: Character,
    life: Simulation,
  ) {
    this.head = hero.root.getObjectByName('Head')!
    this.load()
    const witness = life.people[0]
    control.interactions.register('milo', {
      anchor: new Object3D().translateX(3.95).translateZ(6.18).translateY(1.25),
      label: () => (this.memories.has('milo') ? 'Ask Milo again' : 'Talk to the man on the bench'),
      radius: 2.85,
      available: () =>
        game.clock.allows('milo') &&
        game.clock.state === 'playing' &&
        witness.sit > 0.8 &&
        this.line?.key !== 'milo',
      activate: () => {
        this.say('milo', 'question', 'reply')
        const has = game.clock.clues.has('vale-id')
        game.track(has ? 'Meridian gate' : 'Lost property', has ? 107.89 : 99, has ? -35.49 : 71.5)
        game.notify(
          'MILO   /   NIGHT BUS',
          has
            ? 'He remembers my last stop. Meridian.'
            : 'He knows me. Check the lost property stand in Residential.',
        )
        return false
      },
    })
  }
  private get storage() {
    return this.game.clock.storyMode ? 't60.story.memories.v1' : key
  }
  load() {
    this.memories.clear()
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(this.storage) ?? '[]')
      if (Array.isArray(saved)) for (const id of saved) if (bank.has(id)) this.memories.add(id)
    } catch {
      /* session only */
    }
  }
  suspend() {
    const { phase, previous, queue, age } = this
    this.rewatch()
    return () => {
      this.phase = phase
      this.previous = previous
      this.queue = queue
      this.age = age
    }
  }
  rewatch() {
    this.previous = 0
    this.phase = 'intro'
    this.queue = []
  }
  clear() {
    this.memories.clear()
    this.queue = []
    try {
      localStorage.removeItem(this.storage)
    } catch {
      /* session only */
    }
  }
  say(...keys: string[]) {
    this.queue = keys.map((k) => bank.get(k)!)
    this.age = 0
    this.remember()
  }
  // Speakers can answer over movement. In particular, a sprint directly
  // to Residential reaches Nora during the first sighting reaction.
  respond(...keys: string[]) {
    if (this.line) this.queue.push(...keys.map((k) => bank.get(k)!))
    else this.say(...keys)
  }
  once(id: string) {
    if (!this.memories.has(id)) this.say(id)
  }
  private remember() {
    if (!this.line || this.memories.has(this.line.key)) return
    this.memories.add(this.line.key)
    try {
      localStorage.setItem(this.storage, JSON.stringify([...this.memories]))
    } catch {
      /* session only */
    }
  }
  update() {
    const l = this.game.clock,
      t = l.elapsed
    const changed = this.phase !== l.phase || this.serial !== l.total
    const delta = changed ? t : Math.max(0, t - this.previous)
    if (changed) {
      this.phase = l.phase
      this.serial = l.total
      if (l.phase === 'playing' && this.line?.key === 'again') this.age = 2
      else if (l.ending !== 'scientist' || this.line?.key !== 'lab') {
        this.queue = []
        this.age = 0
      }
      if (l.phase === 'respawning') this.once('again')
      if (l.ending === 'break-loop' || l.ending === 'humanity') this.once('last')
      if (l.ending === 'sacrifice') this.say('promise')
      if (l.ending === 'family') this.say('thanks', 'safe')
      if (l.ending === 'scientist') this.queue.push(bank.get('tape')!, bank.get('tape2')!)
    }
    if (changed && this.line) this.remember()
    this.age += delta
    while (this.line && this.age >= this.line.duration + 0.16) {
      this.age -= this.line.duration + 0.16
      this.queue.shift()
      this.remember()
    }
    if (l.ending === 'sacrifice') {
      if (t >= 4.36 && this.previous < 4.36) this.say('adrian')
      if (t >= 12.08 && this.previous < 12.08) this.say('stars')
    }
    if (l.ending === 'second' && t >= 6.12 && this.previous < 6.12) this.say('clear', 'home')
    if (l.finished) this.queue = []
    if (
      !l.exploring &&
      l.phase === 'playing' &&
      t >= 13.6 &&
      t < 16 &&
      !this.line &&
      !this.control.physics.sublevel
    )
      this.once('sight')
    this.previous = t
  }
  poseHead(reduced: boolean) {
    const cue = this.line
    const amount = cue ? s(this.age, 0, 0.28) * (1 - s(this.age, cue.duration - 0.31, cue.duration)) : 0
    const memory = cue?.key === 'badge' || cue?.key === 'again'
    flashback.hidden = !memory || !amount || reduced
    if (!flashback.hidden) flashback.style.opacity = String(0.5 * amount)
    if (this.control.mode !== 'walk' || !amount || !cue || cue.speaker !== 'Vale') return
    this.active = true
    this.pose.copy(this.head.quaternion)
    this.head.rotateX(
      amount * ((cue.key === 'sight' ? -0.41 : memory ? 0.23 : -0.075) + 0.045 * Math.sin(9 * this.age)),
    )
    this.head.rotateY(0.22 * amount * Math.sin(this.age * 3))
  }
  restore() {
    if (this.active) this.head.quaternion.copy(this.pose)
    this.active = false
  }
}
