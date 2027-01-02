import { Narration } from '../story/Narration'
import { Voices } from '../life/Voices'
import { StreetSound } from '../life/StreetSound'
import { Warnings } from '../loop/Warnings'
import { MotorSound } from '../vehicle/MotorSound'
import type { Vector3 } from 'three'

// Two bands of filtered noise for spray and distant surf. No audio until a user gesture.
export class Ambience {
  street?: StreetSound
  voices?: Voices
  narration?: Narration
  warnings?: Warnings
  private vehicleSound?: MotorSound
  get motor() {
    return this.enabled ? this.vehicleSound : undefined
  }
  private noise?: AudioBuffer
  private enabled = false
  private audio?: AudioContext
  get context() {
    return this.audio!
  }
  private spray?: GainNode
  private surf?: GainNode
  private paused = false
  setPaused(paused: boolean) {
    this.paused = paused
    if (paused) {
      this.voices?.stop()
      this.narration?.stop()
    }
    if (!this.enabled || !this.audio) return
    if (paused) void this.audio.suspend()
    else void this.audio.resume()
  }
  enable(on: boolean) {
    this.enabled = on
    // Enter City is a user gesture. Keep subtitles on the same clock
    // even if the user starts muted and enables the mix mid-loop.
    if (!this.audio) {
      this.audio = new AudioContext()
      this.connect(this.audio)
    }
    if (!on) {
      this.vehicleSound?.stop()
      this.warnings?.stop()
      this.street?.stop()
      this.voices?.stop()
      this.narration?.stop()
      void this.audio?.suspend()
      return
    }
    if (this.paused) void this.audio.suspend()
    else void this.audio.resume()
  }
  connect(ctx: BaseAudioContext) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    this.noise = buffer
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const band = (frequency: number) => {
      const source = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        gain = ctx.createGain()
      filter.type = 'bandpass'
      filter.frequency.value = frequency
      filter.Q.value = 0.42
      source.buffer = buffer
      source.loop = true
      gain.gain.value = 0
      source.connect(filter).connect(gain).connect(ctx.destination)
      source.start()
      return gain
    }
    this.street = new StreetSound(ctx)
    this.voices = new Voices(ctx)
    this.narration = new Narration(ctx)
    this.warnings = new Warnings(ctx, buffer)
    this.vehicleSound = new MotorSound(ctx, buffer)
    this.spray = band(1870)
    this.surf = band(198)
    return this.vehicleSound
  }
  cue(kind: 'step' | 'land' | 'takeoff', speed: number) {
    const ctx = this.audio
    if (!this.enabled || !ctx || ctx.state !== 'running' || !this.noise) return
    this.play(ctx, ctx.currentTime, kind, speed)
  }
  play(ctx: BaseAudioContext, t: number, kind: 'step' | 'land' | 'takeoff', speed: number) {
    const force = kind === 'land' ? 1.45 : kind === 'takeoff' ? 0.76 : 0.46 + speed * 0.092
    // A short low thump followed by a quieter, higher sole scuff.
    const hit = (hz: number, level: number, delay: number, length: number) => {
      const src = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        gain = ctx.createGain()
      src.buffer = this.noise!
      filter.type = 'bandpass'
      filter.frequency.value = hz * (0.94 + Math.random() * 0.12)
      filter.Q.value = 0.81
      const at = t + delay
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(level * force, at + 0.007)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
      src.connect(filter).connect(gain).connect(ctx.destination)
      src.start(at, Math.random() * 3, length)
    }
    hit(kind === 'land' ? 112 : 162, 1.42, 0, kind === 'land' ? 0.26 : 0.17)
    hit(kind === 'takeoff' ? 1790 : 1140, 0.19, 0.025, 0.132)
  }
  update(p: Vector3, quiet = false) {
    if (!this.audio || this.audio.state !== 'running') return
    this.levels(p, this.audio.currentTime, quiet)
  }
  levels(p: Vector3, t: number, quiet = false) {
    if (quiet || p.y < -4) {
      this.spray?.gain.setTargetAtTime(0, t, 0.09)
      this.surf?.gain.setTargetAtTime(0, t, 0.09)
      return
    }
    this.spray?.gain.setTargetAtTime(0.097 / (1 + p.lengthSq() * 0.023), t, 0.19)
    const shore = Math.max(Math.abs(p.x), Math.abs(p.z)) - 150
    this.surf?.gain.setTargetAtTime(
      0.014 + (0.066 + 0.023 * Math.sin(t * 1.32)) / (1 + 0.003 * shore * shore),
      t,
      0.4,
    )
  }
  dispose() {
    this.warnings?.stop()
    this.narration?.stop()
    this.voices?.stop()
    void this.audio?.close()
  }
}
