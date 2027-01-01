import type { Preferences } from '../config'

// Decode on first use only. Both stems share one start time and offset.
export class Mix {
  ready = false
  private context?: AudioContext
  private tracks: { buffer: AudioBuffer; gain: GainNode; volume: 'musicVolume' | 'narratorVolume' }[] = []
  private sources: AudioBufferSourceNode[] = []
  private epoch = 0
  async load(ctx: AudioContext) {
    if (this.context) return
    this.context = ctx
    const tracks = await Promise.allSettled(
      (['score', 'voice'] as const).map(async (name) => {
        const response = await fetch('./opening-' + name + '.ogg')
        const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
        const gain = ctx.createGain()
        gain.connect(ctx.destination)
        this.tracks.push({ buffer, gain, volume: name === 'score' ? 'musicVolume' : 'narratorVolume' })
      }),
    )
    if (tracks.some((track) => track.status === 'rejected'))
      console.warn('Opening audio unavailable. Continuing with captions.')
    this.ready = true
  }
  sync(t: number, prefs: Preferences, paused: boolean) {
    const ctx = this.context
    if (!ctx || !this.ready || paused || !prefs.sound) return this.stop()
    const now = ctx.currentTime
    if (this.sources.length && Math.abs(now - this.epoch - t) > 0.12) this.stop()
    for (const track of this.tracks) track.gain.gain.setTargetAtTime(prefs[track.volume], now, 0.018)
    if (this.sources.length) return
    this.epoch = now - t
    for (const { gain, buffer } of this.tracks) {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.connect(gain)
      src.start(now, t)
      this.sources.push(src)
    }
  }
  stop() {
    for (const src of this.sources) {
      src.stop()
      src.disconnect()
    }
    this.sources.length = 0
  }
}
