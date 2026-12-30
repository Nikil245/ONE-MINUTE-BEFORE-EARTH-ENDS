// Seconds of active simulation. A frame that crosses a boundary contributes
// only its unused portion to the next shot.
export const lengths = { playing: 60, impact: 3.6, rewinding: 6.4, respawning: 2, victory: 8 }
export type Phase = 'intro' | keyof typeof lengths
function ease(time: number, start: number, end: number) {
  const u = Math.max(0, Math.min(1, (time - start) / (end - start)))
  return u * u * (3 - 2 * u)
}
const saveKey = 't60.progress.v1'

export class Timeline {
  phase: Phase = 'intro'
  paused = false
  elapsed = 0
  number = 1
  impacts = 0
  launchTime = 0
  readonly clues = new Set<string>()
  readonly endings = new Set<string>()
  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(saveKey) || 'null')
      if (saved?.endings?.includes('humanity')) this.endings.add('humanity')
      if (saved?.clues?.includes('4917')) this.clues.add('4917')
      if (Number.isSafeInteger(saved?.number) && saved.number > 0) this.number = saved.number
    } catch {
      /* Play in memory without storage. */
    }
  }
  private save() {
    try {
      localStorage.setItem(
        saveKey,
        JSON.stringify({ number: this.number, clues: [...this.clues], endings: [...this.endings] }),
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
    return this.phase === 'impact'
      ? this.elapsed
      : this.phase === 'rewinding'
        ? lengths.impact * (1 - ease(this.elapsed, 0.45, 4.05))
        : 0
  }
  get approach() {
    switch (this.phase) {
      case 'impact':
        return 60
      case 'rewinding':
        return 60 * (1 - ease(this.elapsed, 4.05, lengths.rewinding))
      case 'victory':
        return Math.max(this.launchTime, 36) * (1 - ease(this.elapsed, 4.45, 6.4))
      case 'playing':
        return this.elapsed
      default:
        return 0
    }
  }
  get state() {
    return this.paused ? 'paused' : this.phase
  }
  get authorized() {
    return this.clues.has('4917')
  }
  get finished() {
    return this.phase === 'victory' && this.elapsed >= lengths.victory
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
      this.number++
      this.save()
    }
    this.change(phase)
  }
  begin() {
    if (this.phase === 'intro') this.enter('playing')
  }
  discover() {
    if (this.state !== 'playing') return
    this.clues.add('4917')
    this.save()
  }
  launch() {
    if (!this.authorized || this.state !== 'playing' || this.remaining <= 0) return false
    this.launchTime = this.elapsed
    this.enter('victory')
    return true
  }
  skip() {
    if (this.state === 'rewinding' && this.number > 1) this.enter('respawning')
  }
  replay() {
    if (this.paused || !this.finished) return
    this.number = 1
    this.impacts = 0
    this.clues.clear()
    this.save()
    this.enter('playing')
  }
  advance(dt: number, play: (dt: number) => void) {
    if (this.paused || this.phase === 'intro' || !Number.isFinite(dt)) return
    while (dt > 0 && !this.finished) {
      const phase = this.phase
      const duration = lengths[phase]
      const step = Math.min(duration - this.elapsed, dt)
      if (phase === 'playing') play(step)
      this.elapsed += step
      dt -= step
      if (this.elapsed + 1e-9 < duration) break
      if (phase === 'victory') {
        this.elapsed = duration
        this.endings.add('humanity')
        this.save()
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
