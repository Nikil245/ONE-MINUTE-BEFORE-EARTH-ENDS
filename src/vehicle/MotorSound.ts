// A single persistent graph shares Ambience's context, noise buffer and sound switch.
export class MotorSound {
  private engine: GainNode
  private horn: GainNode
  private skid: GainNode
  private impact: GainNode
  private knock: BiquadFilterNode
  private filter: BiquadFilterNode
  private bass: OscillatorNode
  private buzz: OscillatorNode
  private started = -10
  constructor(
    private ctx: BaseAudioContext,
    noise: AudioBuffer,
  ) {
    const bus = () => {
      const gain = ctx.createGain()
      gain.gain.value = 0
      gain.connect(ctx.destination)
      return gain
    }
    const tone = (type: OscillatorType, hz: number, output: AudioNode) => {
      const source = ctx.createOscillator()
      source.type = type
      source.frequency.value = hz
      source.connect(output)
      source.start()
      return source
    }
    const band = (hz: number, output: AudioNode) => {
      const source = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter()
      source.buffer = noise
      source.loop = true
      filter.type = 'bandpass'
      filter.frequency.value = hz
      filter.Q.value = 2
      source.connect(filter).connect(output)
      source.start()
      return filter
    }
    this.engine = bus()
    this.filter = ctx.createBiquadFilter()
    this.filter.frequency.value = 240
    this.filter.connect(this.engine)
    this.bass = tone('triangle', 52, this.filter)
    this.buzz = tone('sawtooth', 104, this.filter)
    this.horn = bus()
    tone('triangle', 415, this.horn)
    tone('triangle', 523, this.horn)
    this.skid = bus()
    band(1640, this.skid)
    this.impact = bus()
    this.knock = band(120, this.impact)
  }
  door(open: boolean, t = this.ctx.currentTime) {
    const gain = this.impact.gain
    gain.cancelScheduledValues(t)
    this.knock.frequency.setValueAtTime(open ? 940 : 156, t)
    gain.setValueAtTime(0, t)
    gain.linearRampToValueAtTime(open ? 0.32 : 1.55, t + 0.007)
    gain.exponentialRampToValueAtTime(0.001, t + 0.075)
    this.knock.frequency.setValueAtTime(open ? 310 : 89, t + 0.078)
    gain.linearRampToValueAtTime(open ? 0.26 : 1.1, t + 0.086)
    gain.exponentialRampToValueAtTime(0.0001, t + 0.23)
  }
  ignite(t = this.ctx.currentTime) {
    this.started = t
  }
  update(speed: number, load: boolean, slip: number, horn: boolean, t = this.ctx.currentTime) {
    const v = Math.abs(speed)
    const revs = 51 + 7 * v - 22 * (Number(v > 8) + Number(v > 16))
    const rpm = revs + 59 * Math.exp(-(((t - this.started - 0.16) / 0.135) ** 2)) + (load ? 12 : 0)
    this.bass.frequency.setTargetAtTime(rpm, t, 0.06)
    this.buzz.frequency.setTargetAtTime(2.015 * rpm, t, 0.055)
    this.filter.frequency.setTargetAtTime((load ? 490 : 150) + v * 29, t, 0.08)
    this.engine.gain.setTargetAtTime(load ? 0.076 : 0.041, t, 0.045)
    this.horn.gain.setTargetAtTime(horn ? 0.105 : 0, t, 0.009)
    this.skid.gain.setTargetAtTime(Math.min(0.25, Math.max(0, Math.abs(slip) - 1.65) * 0.075), t, 0.04)
  }
  stop(t = this.ctx.currentTime) {
    for (const node of [this.engine, this.horn, this.skid, this.impact]) {
      node.gain.cancelScheduledValues(t)
      node.gain.setTargetAtTime(0, t, 0.012)
    }
    this.started = -10
    this.bass.frequency.setTargetAtTime(52, t, 0.02)
    this.buzz.frequency.setTargetAtTime(104, t, 0.02)
  }
}
