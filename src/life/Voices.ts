import { Vector3, type Camera } from 'three'
import { city, type Preferences } from '../config'
import type { Timeline } from '../loop/Timeline'
import type { Simulation } from './Simulation'
import { remember } from './Overheard'
import lines from './dialogue.json'

type Line = (typeof lines)[number]
const speakers = city.roads.flatMap((x) => city.roads.map((z) => new Vector3(x - 7, 4.65, z + 7)))
const caption = document.getElementById('speech')!

// One shared bank, spatializer and mixer. Only the Web Audio one-shot
// source is replaced between cues. Offline captures use the same graph.
export class Voices {
  private point = new Vector3()
  private local = new Vector3()
  private actor = -1
  private cue?: Line
  private source?: AudioBufferSourceNode
  private heard = 0
  private start = 0
  private pan: PannerNode
  private dry: GainNode
  private radio: GainNode
  private volume: GainNode
  private bank?: AudioBuffer
  private last = 0
  private loop = 0
  readonly ready: Promise<void>
  constructor(private ctx: BaseAudioContext) {
    this.pan = ctx.createPanner()
    this.pan.panningModel = 'equalpower'
    this.pan.distanceModel = 'inverse'
    this.pan.refDistance = 7
    this.dry = ctx.createGain()
    this.radio = ctx.createGain()
    this.volume = ctx.createGain()
    const low = ctx.createBiquadFilter(),
      high = ctx.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.value = 3450
    high.type = 'highpass'
    high.frequency.value = 420
    const echo = ctx.createDelay(0.2),
      reflection = ctx.createGain()
    echo.delayTime.value = 0.092
    reflection.gain.value = 0.24
    this.pan.connect(this.dry).connect(this.volume)
    this.pan.connect(high).connect(low).connect(this.radio).connect(this.volume)
    low.connect(echo).connect(reflection).connect(this.radio)
    this.volume.connect(ctx.destination)
    this.ready = fetch('./voices.ogg')
      .then((r) => r.arrayBuffer())
      .then((raw) => ctx.decodeAudioData(raw))
      .then((bank) => {
        this.bank = bank
      })
      .catch(() => {
        /* Captions remain usable without a decoder. */
      })
  }
  stop(at = this.ctx.currentTime) {
    if (this.source) {
      this.source.stop(at)
      this.source = undefined
    }
    this.volume.gain.setValueAtTime(0, at)
    this.cue = undefined
    caption.hidden = true
  }
  update(sim: Simulation, clock: Timeline, camera: Camera, prefs: Preferences, at = this.ctx.currentTime) {
    const t = sim.time,
      ear = camera.position
    if (clock.state !== 'playing' || ear.y < -4 || (clock.exploring && clock.elapsed >= 15)) {
      if (this.cue) this.stop(at)
      return
    }
    const cue = lines.find((line) => t >= line.time && t < line.time + line.duration + 0.24)
    if (this.loop !== clock.number || t < this.last || this.cue !== cue) {
      if (this.cue) this.stop(at)
      this.loop = clock.number
      this.cue = cue
      this.heard = 0
      if (cue) {
        this.actor = cue.id
        let range = Infinity
        if (cue.id === -1) {
          for (const p of speakers) {
            const d = p.distanceToSquared(ear)
            if (d < range) {
              range = d
              this.point.copy(p)
            }
          }
        } else if (cue.id === -2) {
          for (let i = 0; i < sim.count; i++) {
            const d = sim.people[i].p.distanceToSquared(ear)
            if (d < range) {
              range = d
              this.actor = i
            }
          }
        }
      }
    }
    const dt = t - this.last
    this.last = t
    if (!cue) return
    const pa = cue.id === -1
    if (!pa) {
      this.point.copy(sim.people[this.actor].p)
      this.point.y += 1.56 - 0.36 * sim.people[this.actor].sit
    }
    const d = this.point.distanceTo(ear)
    const near = pa || d < 23
    const age = t - cue.time
    if (
      cue.hint &&
      d < 14 &&
      age < cue.duration &&
      (prefs.subtitles || (this.bank && prefs.sound && prefs.voiceVolume > 0))
    ) {
      this.heard += Math.min(0.1, Math.max(0, dt))
      if (this.heard > cue.duration * 0.7) remember(cue.hint)
    }
    caption.hidden = !near || !prefs.subtitles
    if (!caption.hidden) {
      const label = pa
        ? 'City alert'
        : cue.id === 0
          ? 'Milo'
          : cue.id === 7
            ? 'Finn'
            : cue.id === 3
              ? 'Arthur'
              : 'Passerby'
      if (caption.lastElementChild!.textContent !== cue.text) {
        caption.firstElementChild!.textContent = label
        caption.lastElementChild!.textContent = cue.text
      }
    }
    const volume = prefs.voiceVolume * (pa ? 1.12 : Math.min(1, Math.max(0, (23 - d) / 6)))
    if (!this.bank || age >= cue.duration || !prefs.sound || !near) {
      if (!near && prefs.sound) this.volume.gain.setTargetAtTime(0, at, 0.015)
      return
    }
    // Transform the source to listener space, keeping the global listener
    // at identity so the rest of the mix is independent of this bus.
    const pos = this.local.copy(this.point).applyMatrix4(camera.matrixWorldInverse)
    if (pa) pos.setLength(7.2 + Math.min(d, 80) * 0.075)
    this.pan.positionX.setTargetAtTime(pos.x, at, 0.018)
    this.pan.positionY.setTargetAtTime(pos.y, at, 0.018)
    this.pan.positionZ.setTargetAtTime(pos.z, at, 0.018)
    this.volume.gain.setTargetAtTime(volume, at, 0.014)
    if (this.source && Math.abs(at - this.start - age) > 0.12) {
      this.source.stop(at)
      this.source = undefined
    }
    if (!this.source) {
      this.dry.gain.setValueAtTime(pa ? 0 : 1, at)
      this.radio.gain.setValueAtTime(pa ? 1.3 : 0, at)
      const source = this.ctx.createBufferSource()
      this.source = source
      this.start = at - age
      source.buffer = this.bank
      source.connect(this.pan)
      source.onended = () => source.disconnect()
      source.start(at, cue.offset + age, cue.duration - age)
    }
  }
}
