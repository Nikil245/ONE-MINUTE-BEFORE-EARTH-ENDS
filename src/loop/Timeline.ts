import { epilogueDelay, rescueDuration } from './Interception'
import { campaignKey, chapters, permits } from './Campaign'
import { clues, endings, type Clue, type Ending } from './Endings'
// Seconds of active simulation. A frame that crosses a boundary contributes
// only its unused portion to the next shot.
export const lengths = { playing: 60, impact: 3.6, rewinding: 6.4, respawning: 2, victory: rescueDuration }
export type Phase = 'intro' | keyof typeof lengths
function ease(time: number, start: number, end: number) {
  const u = Math.max(0, Math.min(1, (time - start) / (end - start)))
  return u * u * (3 - 2 * u)
}
const saveKey = 't60.progress.v1'

export class Timeline {
  phase: Phase = 'intro'
  paused = false
  briefing = false
  elapsed = 0
  number = 1
  impacts = 0
  launchTime = 0
  final = false
  ending?: Ending
  trackLoop?: number
  get hasBaseline() {
    return !!this.trackLoop && this.total > this.trackLoop
  }
  observe() {
    if (this.state !== 'playing' || this.final || this.trackLoop || !this.clues.has('vale-id')) return
    this.trackLoop = this.total
    this.save()
  }
  get damaged() {
    return this.hasBaseline && this.endings.has('second') && this.endings.has('family')
  }
  stabilize() {
    return this.damaged && this.complete('sacrifice')
  }
  deflect() {
    return this.hasBaseline && this.complete('second')
  }
  total = 1
  readonly clues = new Set<Clue>()
  readonly endings = new Set<Ending>()
  private pending = false
  chapter = -1
  get storyMode() {
    return this.chapter >= 0
  }
  get intercepting() {
    return this.phase === 'victory' && (this.ending === 'humanity' || this.ending === 'break-loop')
  }
  get sceneTime() {
    return this.ending === 'break-loop' ? this.elapsed - epilogueDelay : this.elapsed
  }
  get finale() {
    return this.storyMode && this.ending === 'break-loop'
  }
  get exploring() {
    return this.chapter === chapters.length && this.phase === 'playing'
  }
  allows(action: string) {
    return permits(this.chapter, action)
  }
  constructor(restore = true) {
    if (restore) this.load(false)
  }
  load(story: boolean, reset = false) {
    if (this.phase !== 'intro') return
    this.pending = false
    this.chapter = story ? 0 : -1
    this.trackLoop = undefined
    this.clues.clear()
    this.endings.clear()
    this.number = this.total = 1
    if (reset) {
      this.save()
      return
    }
    try {
      const saved = JSON.parse(localStorage.getItem(story ? campaignKey : saveKey) || 'null')
      if (Array.isArray(saved?.endings))
        for (const id of Object.keys(endings) as Ending[])
          if (saved.endings.includes(id)) this.endings.add(id)
      if (Array.isArray(saved?.clues))
        for (const id of Object.keys(clues) as Clue[]) if (saved.clues.includes(id)) this.clues.add(id)
      if (Number.isSafeInteger(saved?.number) && saved.number > 0) this.number = saved.number
      this.total = Number.isSafeInteger(saved?.total) ? Math.max(this.number, saved.total) : this.number
      if (
        this.clues.has('vale-id') &&
        Number.isSafeInteger(saved?.trackLoop) &&
        saved.trackLoop > 0 &&
        saved.trackLoop <= this.total
      )
        this.trackLoop = saved.trackLoop
      if (story && saved?.chapter > 0) {
        this.chapter = 1
        for (const ch of chapters.slice(1)) {
          if (!ch.ending || !this.endings.has(ch.ending)) break
          this.chapter++
        }
        this.pending = !!saved.pending && this.chapter < chapters.length
      }
      if (
        saved &&
        saved.version === undefined &&
        Array.isArray(saved.clues) &&
        Array.isArray(saved.endings)
      )
        this.save()
    } catch {
      /* Play in memory without storage. */
    }
  }
  private save() {
    try {
      localStorage.setItem(
        this.storyMode ? campaignKey : saveKey,
        JSON.stringify({
          version: 2,
          ...(this.storyMode ? { chapter: this.chapter, pending: !!this.ending } : {}),
          trackLoop: this.trackLoop,
          total: this.total,
          number: this.number,
          clues: [...this.clues],
          endings: [...this.endings],
        }),
      )
    } catch {
      /* The session still retains knowledge. */
    }
  }
  get worldTime() {
    switch (this.phase) {
      case 'impact':
        return 60 + this.elapsed
      case 'rewinding':
        return this.elapsed < 4.05 ? 60 + this.damage : this.approach
      case 'respawning':
        return 0
      case 'victory':
        return this.launchTime + this.elapsed
      default:
        return this.elapsed
    }
  }
  get damage() {
    if (this.ending === 'bunker') return Math.min(3.6, Math.max(0, this.elapsed - 3))
    return this.phase === 'impact'
      ? this.elapsed
      : this.phase === 'rewinding'
        ? lengths.impact * (1 - ease(this.elapsed, 0.45, 4.05))
        : 0
  }
  get approach() {
    if (this.exploring) return 0
    switch (this.phase) {
      case 'impact':
        return 60
      case 'rewinding':
        return 60 * (1 - ease(this.elapsed, 4.05, lengths.rewinding))
      case 'victory':
        if (this.ending === 'scientist') return 0
        if (this.ending === 'sacrifice') return this.launchTime * (1 - ease(this.elapsed, 6, 11))
        if (this.ending === 'second') return this.launchTime * (1 - ease(this.elapsed, 2, 7))
        if (this.ending === 'bunker') return 60
        if (this.ending === 'family')
          return Math.max(this.launchTime, 36) * (1 - ease(this.elapsed, 4.45, 6.4))
        return Math.max(this.launchTime, 36) * (1 - ease(this.elapsed, 6, 10))
      case 'playing':
        return this.elapsed
      default:
        return 0
    }
  }
  get state() {
    return this.paused ? 'paused' : this.phase
  }
  recall() {
    if (this.endings.has('humanity') && !this.authorized) {
      this.clues.add('4917')
      this.save()
    }
  }
  get authorized() {
    return this.clues.has('4917')
  }
  get duration() {
    if (this.finale) return 23 + epilogueDelay
    return this.ending ? endings[this.ending].duration : lengths.victory
  }
  get failed() {
    return this.final && this.phase === 'impact' && this.elapsed >= lengths.impact
  }
  get finished() {
    if (this.failed) return true
    return this.phase === 'victory' && this.elapsed >= this.duration
  }
  get remaining() {
    return this.phase === 'playing' ? 60 - this.elapsed : 0
  }
  change = (_phase: Phase) => {}
  private enter(phase: Phase) {
    this.elapsed = 0
    this.phase = phase
    if (phase === 'impact') this.impacts++
    if (phase === 'respawning') {
      if (this.chapter === 0) this.chapter = 1
      this.number++
      this.total++
      this.save()
    }
    this.change(phase)
  }
  begin() {
    if (this.phase !== 'intro') return
    if (this.pending) {
      this.total++
      this.number++
      this.pending = false
      this.save()
    }
    this.enter('playing')
  }
  discover(id: Clue = '4917') {
    if (this.clues.has(id) || this.state !== 'playing') return
    this.clues.add(id)
    this.save()
  }
  launch() {
    return this.authorized && this.complete(this.final ? 'break-loop' : 'humanity')
  }
  get canShutdown() {
    return (
      (!this.storyMode || this.chapter === 7) &&
      this.authorized &&
      this.clues.has('chronos-shutdown') &&
      this.clues.has('vale-id')
    )
  }
  shutdown() {
    if (!this.canShutdown || this.final || this.state !== 'playing' || this.remaining <= 0) return false
    this.final = true
    return true
  }
  identify() {
    return this.clues.has('vale-id') && this.complete('scientist')
  }
  rescue() {
    return this.clues.has('7304') && this.complete('family')
  }
  shelter() {
    return this.clues.has('7304') && this.complete('bunker')
  }
  private complete(id: Ending) {
    if (this.state !== 'playing' || this.remaining <= 0) return false
    if (this.final && id !== 'break-loop') return false
    if (this.storyMode) {
      if (chapters[this.chapter]?.ending !== id) return false
      this.chapter++
    }
    this.ending = id
    if (id === 'scientist') this.clues.add('chronos-shutdown')
    if (id === 'bunker' || id === 'family') this.clues.add('blueprint')
    this.endings.add(id)
    this.save()
    this.launchTime = this.elapsed
    this.enter('victory')
    return true
  }
  skip() {
    if (this.state === 'rewinding' && this.number > 1) this.enter('respawning')
  }
  fresh() {
    if (this.storyMode) return
    this.trackLoop = undefined
    this.clues.clear()
    this.endings.clear()
    this.total = this.number = 1
    this.impacts = 0
    this.final = false
    this.ending = undefined
    this.save()
    if (this.phase !== 'intro') this.enter('playing')
  }
  replay(continueStory = false) {
    if (this.paused || !this.finished) return
    if (this.storyMode) continueStory = true
    if (this.chapter !== chapters.length) this.total++
    this.number = this.chapter === chapters.length ? this.number : continueStory ? this.number + 1 : 1
    this.impacts = 0
    if (!continueStory && this.ending === 'humanity') this.clues.delete('4917')
    this.final = false
    this.ending = undefined
    this.save()
    this.enter('playing')
  }
  advance(dt: number, play: (dt: number) => void) {
    if (this.paused || this.phase === 'intro' || !Number.isFinite(dt)) return
    if (this.exploring) {
      play(dt)
      this.elapsed += dt
      return
    }
    while (dt > 0 && !this.finished && !this.briefing) {
      const phase = this.phase
      const duration = phase === 'victory' ? this.duration : lengths[phase]
      const step = Math.min(duration - this.elapsed, dt)
      if (phase === 'playing') play(step)
      this.elapsed += step
      dt -= step
      if (this.elapsed + 1e-9 < duration) break
      if (phase === 'victory' || (phase === 'impact' && this.final)) {
        this.elapsed = duration
      } else
        this.enter(
          phase === 'playing'
            ? 'impact'
            : phase === 'impact'
              ? 'rewinding'
              : phase === 'rewinding'
                ? 'respawning'
                : 'playing',
        )
    }
  }
}
