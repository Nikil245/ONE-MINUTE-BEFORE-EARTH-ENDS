import type { Vector3 } from 'three'

// Two bands of filtered noise for spray and distant surf. No audio until a user gesture.
export class Ambience {
  private audio?: AudioContext
  private spray?: GainNode
  private surf?: GainNode
  enable(on: boolean) {
    if (!on) {
      void this.audio?.suspend()
      return
    }
    if (this.audio) {
      void this.audio.resume()
      return
    }
    const ctx = (this.audio = new AudioContext())
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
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
    this.spray = band(1870)
    this.surf = band(198)
  }
  update(p: Vector3) {
    if (!this.audio || this.audio.state !== 'running') return
    const t = this.audio.currentTime
    this.spray?.gain.setTargetAtTime(0.097 / (1 + p.lengthSq() * 0.023), t, 0.19)
    const shore = Math.max(Math.abs(p.x), Math.abs(p.z)) - 150
    this.surf?.gain.setTargetAtTime(
      0.014 + (0.066 + 0.023 * Math.sin(t * 1.32)) / (1 + 0.003 * shore * shore),
      t,
      0.4,
    )
  }
  dispose() {
    void this.audio?.close()
  }
}
