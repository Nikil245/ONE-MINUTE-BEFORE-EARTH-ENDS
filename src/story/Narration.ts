import type { Preferences } from '../config'
import type { Story, Cue } from './Story'

const caption = document.getElementById('speech')!
// One dialogue channel, shared by Vale, the field recordings and mission NPCs.
export class Narration {
  private bank?: AudioBuffer
  private source?: AudioBufferSourceNode
  private last?: Cue
  private start = 0
  private volume: GainNode
  private tape: BiquadFilterNode
  readonly ready: Promise<void>
  constructor(private ctx: BaseAudioContext) {
    this.volume = ctx.createGain()
    this.tape = ctx.createBiquadFilter()
    this.tape.type = 'bandpass'
    this.tape.frequency.value = 1350
    this.tape.Q.value = 0.42
    this.tape.connect(this.volume)
    this.volume.connect(ctx.destination)
    this.ready = fetch('./story.ogg')
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((b) => {
        this.bank = b
      })
      .catch(() => {
        /* Caption fallback */
      })
  }
  stop(at = this.ctx.currentTime) {
    this.source?.stop(at)
    this.source = undefined
    this.last = undefined
    caption.hidden = true
  }
  update(story: Story, prefs: Preferences, at = this.ctx.currentTime) {
    const cue = story.line
    if (!cue) {
      if (this.last) this.stop(at)
      return false
    }
    const age = story.age
    if (this.last !== cue || (this.source && Math.abs(at - this.start - age) > 0.13)) this.stop(at)
    this.last = cue
    caption.hidden = !prefs.subtitles
    if (caption.lastElementChild!.textContent !== cue.text) {
      caption.firstElementChild!.textContent =
        cue.speaker === 'Vale' && !story.memories.has('badge') ? 'You' : cue.speaker
      caption.lastElementChild!.textContent = cue.text
    }
    if (this.bank && prefs.sound && !this.source && age < cue.duration) {
      const src = (this.source = this.ctx.createBufferSource())
      src.buffer = this.bank
      const tape = cue.key.startsWith('tape') || cue.key === 'path'
      src.connect(tape ? this.tape : this.volume)
      this.volume.gain.setValueAtTime(prefs.voiceVolume * (tape ? 1.4 : 0.92), at)
      this.start = at - age
      src.onended = () => src.disconnect()
      src.start(at, cue.offset + age, cue.duration - age)
    }
    return true
  }
}
