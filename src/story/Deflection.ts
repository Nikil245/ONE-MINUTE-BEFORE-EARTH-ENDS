import { MathUtils, Object3D } from 'three'
import type { Loop } from '../loop/Loop'
import type { Explorer } from '../core/Explorer'

const panel = document.getElementById('tidal')!
const plot = panel.querySelector('path')!
const status = panel.querySelector('strong')!
const instruction = panel.querySelector('span')!

// Only the first measurement travels with Vale. The phase setting and
// energized coils belong to this particular minute and cannot be saved.
export class Deflection {
  manual = false
  private angle = 0
  private active = false
  private armed = Infinity
  private incorrect = false
  private anchor = new Object3D()
  constructor(
    private game: Loop,
    private control: Explorer,
  ) {
    const l = game.clock
    this.anchor.position.set(108.9, -16.57, -51.5)
    control.interactions.register('tidal', {
      anchor: this.anchor,
      radius: 1.96,
      available: () => l.allows('tidal') && l.state === 'playing' && !l.final && control.physics.sublevel,
      label: () => this.prompt,
      activate: () => {
        this.inspect()
        return false
      },
    })
    game.missions.push({
      name: 'Investigate another defense',
      detail: () =>
        !l.clues.has('vale-id')
          ? 'Find a Meridian staff pass'
          : l.trackLoop
            ? l.hasBaseline
              ? 'Compare tracks in B1'
              : 'Return in another loop'
            : 'Inspect the left screen in B1',
      select: () =>
        l.clues.has('vale-id')
          ? game.track('Meridian • B1 left screen', 107.89, -35.49)
          : game.track('Find the briefcase', 99, 71.5),
    })
  }
  reset() {
    this.manual = false
    this.armed = Infinity
    this.angle = 0
    this.active = this.incorrect = false
    panel.hidden = true
  }
  private get prompt() {
    const l = this.game.clock
    if (this.manual) return 'Cancel manual override'
    if (!l.trackLoop) return 'Examine trajectory'
    if (!l.hasBaseline) return 'Review trajectory'
    if (!this.active) return 'Compare trajectories'
    if (this.armed === Infinity) return this.angle === 3 ? 'Activate deflector' : 'Check alignment'
    if (l.chapter === 6 && l.elapsed - this.armed >= 1) return 'Press X for manual stabilization'
    return this.armed + 1 > l.elapsed ? 'Charging…' : 'Confirm deflection'
  }
  private inspect() {
    const { clock: l, story } = this.game
    if (l.state !== 'playing' || l.final) return
    if (this.manual) {
      this.manual = false
      this.game.dismiss()
      return
    }
    this.game.dismiss()
    if (!l.hasBaseline) {
      this.active = true
      if (!l.trackLoop) {
        l.observe()
        this.game.track('Compare tracks • B1', 107.89, -35.49)
        story.say('path')
      }
    } else if (!this.active) {
      this.active = true
      story.say('sync')
    } else if (this.angle !== 3) this.incorrect = true
    else if (!Number.isFinite(this.armed)) this.armed = l.elapsed
    else if (l.chapter !== 6 && l.elapsed - this.armed >= 1) l.deflect()
  }
  private get nearby() {
    const feet = this.control.physics.feet
    return (
      this.control.physics.sublevel &&
      Math.hypot(feet.x - this.anchor.position.x, feet.z - this.anchor.position.z) < 2.24
    )
  }
  key(code: string) {
    const l = this.game.clock
    if (
      code === 'KeyX' &&
      l.damaged &&
      this.control.physics.sublevel &&
      (this.nearby || this.manual) &&
      l.elapsed - this.armed >= 1
    ) {
      this.manual = !this.manual
      if (this.manual) {
        this.game.story.say('warning')
        this.game.notify(
          'CHRONOS   /   CONTAINMENT FAILURE',
          'Move to the central console to stay behind. Press X to cancel.',
        )
      } else this.game.dismiss()
      return
    }
    if (!this.active || !this.nearby || !this.game.clock.hasBaseline || Number.isFinite(this.armed)) return
    if (code !== 'KeyQ' && code !== 'KeyF') return
    this.incorrect = false
    this.angle = MathUtils.clamp(this.angle + (code === 'KeyF' ? 1 : -1), -5, 5)
  }
  draw() {
    const l = this.game.clock
    panel.hidden = !(this.active && this.nearby && l.phase === 'playing')
    if (panel.hidden) return
    const tuned = this.angle === 3
    const armed = Number.isFinite(this.armed)
    const hint = !l.hasBaseline
      ? 'Observation saved. Return here next loop.'
      : armed
        ? l.elapsed - this.armed < 1
          ? 'Charging field…'
          : this.manual
            ? 'Central console • Hold the anchor   /   X to cancel'
            : l.chapter === 6
              ? 'Anchor cracked. Press X for manual stabilization.'
              : l.damaged
                ? 'Anchor cracked. E to deflect only   /   X for manual stabilization'
                : 'Field stable. Press E to commit.'
        : this.incorrect
          ? 'Impact predicted. Match +3° with Q / F.'
          : tuned
            ? 'Clear of Earth. Press E to activate.'
            : 'Q −   /   F +     ·     Match +3° to clear Earth'
    const title = !l.hasBaseline
      ? '01   /   Impact track'
      : armed
        ? 'Field online'
        : '02   /   Phase   ' + (this.angle > 0 ? '+' : '') + this.angle + '°'
    if (status.textContent !== title) {
      status.textContent = title
      panel.dataset.clear = String(tuned)
      const response = this.angle <= 0 ? this.angle / 6 : 3 / (1 + (this.angle - 3) ** 2)
      plot.setAttribute('d', 'M12 9 Q100 27 149 57 T286 ' + (114 - 18 * response))
      plot.setAttribute('transform', 'rotate(' + -response * 3 + ' 12 9)')
    }
    if (instruction.textContent !== hint) instruction.textContent = hint
  }
}
