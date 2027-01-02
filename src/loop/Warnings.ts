import { contactTime, rescueDuration } from './Interception'
import type { Timeline } from './Timeline'

const ramp = (x: number) => Math.min(1, Math.max(0, x))
const decay = (t: number, rate: number) => (t < 0 ? 0 : Math.exp(-rate * t))

// Six continuous procedural sources and one seekable stereo victory cue.
export class Warnings {
  readonly ready: Promise<void>
  private stem?: AudioBuffer
  private source?: AudioBufferSourceNode
  private epoch = 0
  private siren: OscillatorNode
  private low: OscillatorNode
  private ping: OscillatorNode
  private sweep: BiquadFilterNode
  readonly buses: GainNode[] = []
  constructor(
    private ctx: BaseAudioContext,
    noise: AudioBuffer,
  ) {
    this.ready = fetch('./interception.ogg')
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((buffer) => {
        this.stem = buffer
      })
      .catch(() => {
        /* Keep the procedural launch and impact as an offline fallback. */
      })
    const bus = () => {
      const b = ctx.createGain()
      b.gain.value = 0
      b.connect(ctx.destination)
      this.buses.push(b)
      return b
    }
    const tone = (type: OscillatorType) => {
      const o = ctx.createOscillator()
      o.type = type
      o.connect(bus())
      o.start()
      return o
    }
    const wind = (freq: number, quality: number) => {
      const n = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter()
      n.buffer = noise
      n.loop = true
      filter.type = 'bandpass'
      filter.frequency.value = freq
      filter.Q.value = quality
      n.connect(filter).connect(bus())
      n.start()
      return filter
    }
    this.siren = tone('triangle')
    this.low = tone('sine')
    this.ping = tone('sine')
    wind(84, 0.68)
    wind(1670, 0.85)
    this.sweep = wind(480, 3.8)
  }
  private cancel(at: number) {
    this.source?.stop(at)
    this.source = undefined
  }
  stop(at = this.ctx.currentTime) {
    this.cancel(at)
    for (const b of this.buses) b.gain.setTargetAtTime(0, at, 0.014)
  }
  update(l: Timeline, at = this.ctx.currentTime) {
    if (l.exploring || l.paused || l.phase === 'intro' || l.phase === 'respawning' || l.finished)
      return this.stop(at)
    const t = l.elapsed
    if (l.intercepting && this.stem) {
      if (t >= rescueDuration) return this.stop(at)
      if (this.source && Math.abs(at - this.epoch - t) < 0.075) return
      this.stop(at)
      const src = (this.source = this.ctx.createBufferSource())
      src.buffer = this.stem
      src.connect(this.ctx.destination)
      this.epoch = at - t
      src.onended = () => src.disconnect()
      src.start(at, t)
      return
    }
    this.cancel(at)
    let alarm = 0,
      bass = 0,
      tick = 0,
      rumble = 0,
      hiss = 0,
      sweep = 0,
      lowHz = 56,
      sweepHz = 520
    if (l.phase === 'playing') {
      alarm = 0.032 * ramp((t - 20) / 3) * (0.68 + 0.32 * Math.sin(2 * t)) * ramp((60 - t) / 5)
      const approach = ramp((t - 47) / 13)
      const blast = t >= 40 ? decay((t - 40) % 4.4, 2.85) : 0
      bass = 0.067 * approach + 0.064 * blast
      lowHz = 46 + 7 * Math.sin(2.6 * t) + approach * 19
      tick = t >= 50 ? 0.098 * decay(t % 1, 18) : 0
      rumble = 0.68 * approach + 0.71 * blast
      hiss = 0.064 * blast + 0.14 * approach ** 3
      sweep = 0.115 * approach ** 2
      sweepHz = 210 + 1200 * approach
    } else if (l.ending === 'scientist') {
      bass = 0.086 * (0.7 + 0.3 * Math.cos(t * 3))
      sweep = 0.043 + 0.1 * decay(t % 4, 2)
      sweepHz = 356 + 170 * Math.sin(t * 1.5)
    } else if (l.ending === 'sacrifice' && t < 5.4) {
      const power = 1 - ramp((t - 3.7) / 1.7)
      bass = 0.08 * power
      sweep = 0.074 * power
      sweepHz = 110 + 452 * power
      rumble = 0.45 * decay(t - 1.32, 3)
    } else if (l.ending === 'second' || l.ending === 'sacrifice') {
      const t = l.ending === 'sacrifice' ? l.elapsed - 5.4 : l.elapsed
      const arc = Math.exp(-0.29 * (t - 3.55) ** 2)
      sweepHz = 1260 - 1090 * ramp((t - 1) / 5)
      sweep = 0.18 * arc
      rumble = 0.53 * arc
      bass = 0.12 * arc + 0.068 * decay(t, 2)
      hiss = 0.052 * arc
      lowHz = 74 - 37 * ramp(t / 6)
    } else if (l.ending === 'family') {
      rumble = 0.32 * decay(t - 4.85, 4) + 0.87 * decay(t - 6.3, 0.77)
      bass = 0.14 * decay(t - 4.85, 3) + 0.17 * decay(t - 6.3, 0.82)
      hiss = 0.056 * decay(t - 4, 2)
      lowHz = 39
    } else if (l.ending === 'bunker') {
      const seal = decay(t - 0.9, 4)
      rumble = 0.26 * seal + 1.42 * decay(t - 3, 0.64) + 0.32 * decay(t - 6.2, 1.1)
      bass = 0.16 * seal + 0.21 * decay(t - 3, 0.54)
      lowHz = 39
      hiss = t < 6.2 ? 0.21 * decay(t - 3, 2) : 0.032 * decay(t - 6.2, 0.6)
    } else if (l.phase === 'rewinding') {
      const pulse = t % 1.18
      bass = 0.244 * (decay(pulse, 10) + 0.7 * decay(pulse - 0.235, 14))
      lowHz = 48 + 41 * decay(pulse, 13)
      sweepHz = 134 + 1360 * (t / 6.4) ** 2
      sweep = 0.23 * Math.sin((Math.PI * t) / 6.4)
      rumble = 0.73 * Math.exp(-Math.abs(t - 3.98) * 1.68)
      hiss = 0.13 * rumble
    } else {
      const win = l.phase === 'victory'
      const hit = win ? t - contactTime : t
      const blast = decay(hit, 1.23),
        launch = win ? ramp(t * 3) * ramp(contactTime - 0.3 - t) : 0
      const debris = win ? 0 : decay(hit - 0.67, 1.15) * (0.42 + 0.25 * Math.sin(t * 35))
      rumble = 1.7 * blast + 0.77 * launch + debris
      hiss = 0.32 * decay(hit, 3) + 0.14 * launch + 0.13 * debris
      bass = 0.24 * blast + 0.064 * launch
      lowHz = 39 + 64 * decay(hit, 8) + 17 * launch
      sweep = 0.32 * blast + 0.21 * launch
      sweepHz = 240 + 430 * launch + 880 * decay(hit, 5)
    }
    this.siren.frequency.setTargetAtTime(491 - 142 * Math.cos(2 * t), at, 0.045)
    this.low.frequency.setTargetAtTime(lowHz, at, 0.018)
    this.ping.frequency.setTargetAtTime(t >= 57 ? 1180 : 900, at, 0.01)
    this.sweep.frequency.setTargetAtTime(sweepHz, at, 0.024)
    const b = this.buses
    b[0].gain.setTargetAtTime(alarm, at, 0.04)
    b[1].gain.setTargetAtTime(bass, at, 0.011)
    b[2].gain.setTargetAtTime(tick, at, 0.007)
    b[3].gain.setTargetAtTime(rumble, at, 0.018)
    b[4].gain.setTargetAtTime(hiss, at, 0.014)
    b[5].gain.setTargetAtTime(sweep, at, 0.021)
  }
}
