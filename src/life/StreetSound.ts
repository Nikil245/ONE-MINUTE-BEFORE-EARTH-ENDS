import type { Vector3 } from 'three'
import type { Simulation } from './Simulation'
import type { Timeline } from '../loop/Timeline'

// Persistent oscillators, no per-vehicle AudioNodes and no one-shot queues.
export class StreetSound {
  private gains: GainNode[] = []
  private voices: OscillatorNode[] = []
  constructor(private ctx: BaseAudioContext) {
    for (const type of [
      'triangle',
      'sine',
      'sawtooth',
      'triangle',
      'sine',
      'triangle',
      'sawtooth',
    ] as const) {
      const voice = ctx.createOscillator(),
        gain = ctx.createGain()
      gain.gain.value = 0
      voice.type = type
      voice.connect(gain).connect(ctx.destination)
      voice.start()
      this.voices.push(voice)
      this.gains.push(gain)
    }
  }
  stop(at = this.ctx.currentTime) {
    for (const g of this.gains) g.gain.setTargetAtTime(0, at, 0.016)
  }
  update(sim: Simulation, clock: Timeline, ear: Vector3, at = this.ctx.currentTime) {
    if (clock.state !== 'playing' || ear.y < -4) return this.stop(at)
    const t = sim.time
    let near = 0,
      frequency = 0,
      horn = 0,
      knock = sim.impact
    for (let i = 0; i < sim.carCount; i++) {
      const car = sim.cars[i]
      if (car.parked) continue
      const x = ear.x - car.x,
        z = ear.z - car.z
      const d = Math.hypot(x, z)
      const volume = 1 / (1 + 0.006 * d * d)
      const speed = car.track.speed
      const { hit, blocked } = car.contact
      if (hit > 0.7) knock = Math.max(knock, Math.sqrt(volume) * Math.exp(-18 * (1 - hit)))
      if (blocked > 0.95 && (blocked - 0.95) % 4.5 < 0.31) horn = Math.max(horn, Math.sqrt(volume))
      if (volume > near) {
        near = volume
        frequency =
          (39 + speed * 4 + (i % 4) * 2) * (1 + (speed * (x * car.dx + z * car.dz)) / (343 * (1 + d)))
      }
      const beat = (t + i * 7.29) % (t < 40 ? 33 : 9.4)
      if (t > 2 && (beat < 0.21 || (beat > 0.36 && beat < 0.49 && t > 40)))
        horn = Math.max(horn, Math.sqrt(volume))
    }
    const tone = (i: number, hz: number, level: number) => {
      this.voices[i].frequency.setTargetAtTime(hz, at, 0.052)
      this.gains[i].gain.setTargetAtTime(level, at, i >= 5 ? 0.007 : i === 2 || i === 3 ? 0.018 : 0.12)
    }
    // A short metallic attack over the longer, lower chassis thump.
    tone(5, 54 + knock * 62, 0.28 * knock)
    tone(6, 164 + knock * 472, 0.088 * knock ** 4)
    tone(0, frequency, 0.053 * near)
    tone(1, frequency * 2.01, 0.024 * near)
    tone(2, 382, 0.018 * horn)
    tone(3, 474, 0.039 * horn)
    tone(4, 815 + 247 * Math.sin(t * 4.7), t >= 40 ? 0.016 * (1 + 0.52 * Math.sin(1.24 * t)) : 0)
  }
}
