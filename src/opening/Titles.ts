import { MathUtils } from 'three'
import type { Preferences } from '../config'
import cues from './cues.json'
const s = MathUtils.smoothstep

// Draw at presentation resolution. The exporter composites this exact layer
// with the WebGL canvas, leaving transport controls out of the movie.
export class Titles {
  readonly canvas = document.querySelector<HTMLCanvasElement>('#titles')!
  private ctx = this.canvas.getContext('2d')!
  private last = ''
  draw(t: number, flash: number, prefs: Preferences) {
    const cue = prefs.subtitles ? cues.find((line) => t >= line.start && t < line.end + 0.12) : undefined
    const fade = Math.max(1 - s(t, 0, 1.2), s(t, 42.25, 43.1) * 0.96, s(t, 44.55, 45))
    const glow = prefs.reduceFlash
      ? 0
      : Math.max(0.7 * flash, Math.abs(t - 31.75) < 0.8 ? 0.91 * Math.exp(-Math.abs(t - 31.75) * 10) : 0)
    const count = s(t, 25.34, 25.96) * (1 - s(t, 27.52, 27.9))
    const title = s(t, 42.55, 43.12) * (1 - s(t, 44.58, 45))
    const lid = s(t, 35.28, 35.5) * (1 - s(t, 35.52, 35.88))
    const key = [cue?.start, fade, glow, count, title, lid, innerWidth, innerHeight, devicePixelRatio].join('/')
    if (this.last === key) return
    this.last = key
    if (this.canvas.getAttribute('aria-label') !== (cue?.text ?? ''))
      this.canvas.setAttribute('aria-label', cue?.text ?? '')
    const c = this.ctx,
      w = innerWidth,
      h = innerHeight,
      ratio = Math.min(2, devicePixelRatio)
    if (this.canvas.width !== Math.round(w * ratio) || this.canvas.height !== Math.round(h * ratio)) {
      this.canvas.width = Math.round(w * ratio)
      this.canvas.height = Math.round(h * ratio)
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.clearRect(0, 0, w, h)
    const bar = h * 0.102,
      unit = Math.min(w / 1920, h / 1080)
    c.fillStyle = '#ffdfa3'
    c.globalAlpha = glow
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#04070b'
    c.globalAlpha = fade
    c.fillRect(0, 0, w, h)
    c.globalAlpha = 1
    c.fillStyle = '#020407'
    c.fillRect(0, 0, w, bar)
    c.fillRect(0, h - bar, w, bar)
    if (lid) {
      c.fillRect(0, 0, w, h * lid * 0.51)
      c.fillRect(0, h * (1 - lid * 0.51), w, h * lid * 0.51)
    }
    c.translate(w / 2, h / 2)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const type = (str: string, size: number, y: number, spacing: number, gold = false, heavy = false) => {
      c.font = '800 ' + size * unit + 'px "' + (heavy ? 'Barlow Condensed' : 'Manrope Variable') + '"'
      c.letterSpacing = spacing * unit + 'px'
      c.fillStyle = gold ? '#ffc26a' : '#fff7e7'
      c.fillText(str, (spacing * unit) / 2, y * unit)
    }
    if (count) {
      c.globalAlpha = count
      c.shadowBlur = 20
      c.shadowColor = '#241000'
      const shade = c.createRadialGradient(0, 0, 0, 0, 0, 350 * unit)
      shade.addColorStop(0, '#180900df')
      shade.addColorStop(1, '#18090000')
      c.fillStyle = shade
      c.fillRect(-w / 2, -h / 2, w, h)
      type('60', 182, -46, 3, false, true)
      type('SECONDS REMAIN', 29, 45, 8, true)
    }
    c.shadowBlur = 0
    if (title) {
      c.globalAlpha = title
      type('T−60', 258, -54, 6, false, true)
      type('ONE MINUTE BEFORE EARTH ENDS', 28, 87, 9, true)
      type('One minute. Infinite possibilities.', 27, 170, 1)
    }
    if (cue) {
      c.globalAlpha = 1
      c.letterSpacing = '0px'
      c.font = '600 ' + Math.max(14, 34 * unit) + 'px "Manrope Variable"'
      c.fillStyle = '#fff9eb'
      const parts = cue.text.length > 66 ? cue.text.replace(', ', ',\n').split('\n') : [cue.text]
      parts.forEach((line, i) =>
        c.fillText(
          line,
          0,
          h / 2 - bar / 2 + (i - (parts.length - 1) / 2) * Math.max(16, 40 * unit),
          w * 0.93,
        ),
      )
    }
    c.globalAlpha = 1
  }
}
