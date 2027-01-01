import { MathUtils, Vector3, type Camera } from 'three'
import { city } from '../config'
import type { Loop } from '../loop/Loop'
import type { Explorer } from '../core/Explorer'
import type { Character } from '../player/Character'
import type { Kit } from '../world/Kit'

const node = (id: string) => document.getElementById(id)!
const set = (el: Element, attr: string, value: string) => {
  if (el.getAttribute(attr) !== value) el.setAttribute(attr, value)
}
const translate = (x: number, z: number) => 'translate(' + x.toFixed(3) + ' ' + z.toFixed(3) + ')'
const rotate = (a: number) => ' rotate(' + MathUtils.radToDeg(a).toFixed(3) + ')'

// Bake the ground plan once in world metres. Only the view and symbols
// move. Basement geometry never enters this image.
function chart(k: Kit) {
  const paper = document.createElement('canvas')
  paper.width = paper.height = 1200
  const g = paper.getContext('2d')!
  g.translate(600, 600)
  g.scale(3, 3)
  g.fillStyle = '#213039'
  g.fillRect(-150, -150, 300, 300)
  g.fillStyle = '#baa77e'
  g.fillRect(-6, -200, 12, 180)
  for (const x of city.roads) {
    g.fillStyle = '#829298'
    g.fillRect(x - 5, -150, 10, 300)
    g.fillRect(-150, x - 5, 300, 10)
    g.fillStyle = '#a4afb1'
    g.fillRect(x - 0.35, -150, 0.7, 300)
    g.fillRect(-150, x - 0.35, 300, 0.7)
  }
  for (const { x, z, w, d, a } of k.footprints) {
    g.save()
    g.translate(x, z)
    g.rotate(-a)
    g.fillStyle = '#14222a'
    g.fillRect(-w / 2 + 0.8, -d / 2 + 1.3, w, d)
    g.fillStyle = '#42535c'
    g.fillRect(-w / 2, -d / 2, w, d)
    g.restore()
  }
  g.fillStyle = '#386256'
  g.fillRect(-19, -19, 38, 38)
  g.fillStyle = '#92a990'
  g.fillRect(-1, -19, 2, 38)
  g.fillRect(-19, -1, 38, 2)
  g.beginPath()
  g.arc(0, 0, 6, 0, 2 * Math.PI)
  g.fillStyle = '#598a99'
  g.fill()
  g.strokeStyle = '#aac7b6'
  g.lineWidth = 1.7
  g.stroke()
  return paper.toDataURL()
}

export class Minimap {
  private panel = node('radar')
  private world = node('mapWorld')
  private player = node('mapPlayer')
  private target = node('mapTarget')
  private comet = node('mapCar')
  private look = node('mapLook')
  private known = node('mapKnown')
  private streets = node('mapStreets')
  private lab = node('mapLab')
  private direction = new Vector3()
  private overview = false
  private last = ''
  constructor(k: Kit, events: AbortSignal) {
    set(this.streets, 'href', chart(k))
    const toggle = () => {
      if (this.panel.hidden || document.querySelector('dialog[open]')) return
      this.overview = !this.overview
      this.panel.classList.toggle('wide', this.overview)
      this.panel.setAttribute('aria-pressed', String(this.overview))
    }
    this.panel.onclick = toggle
    addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'KeyM' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) toggle()
      },
      { signal: events },
    )
  }
  draw(game: Loop, control: Explorer, hero: Character, camera: Camera, enabled: boolean) {
    const l = game.clock
    this.panel.hidden = l.briefing || !enabled || l.phase !== 'playing' || control.mode === 'free'
    if (this.panel.hidden) return
    const inside = control.physics.sublevel
    const driving = control.mode === 'driving'
    const car = control.vehicle.car.root
    const p = driving ? car.position : control.physics.feet
    const x = this.overview && !inside ? 0 : p.x,
      z = this.overview && !inside ? 0 : p.z
    const scale = inside ? 4 : this.overview ? 0.365 : driving ? 0.79 : 1.22
    set(this.world, 'transform', 'scale(' + scale + ') ' + translate(-x, -z))
    const mark = ' scale(' + 1 / scale + ')'
    const yaw = driving ? -Math.PI / 2 - car.rotation.y : Math.PI - hero.root.rotation.y
    set(this.player, 'transform', translate(p.x, p.z) + rotate(yaw) + mark)
    const view = camera.getWorldDirection(this.direction)
    set(this.look, 'transform', translate(p.x, p.z) + rotate(Math.atan2(view.x, -view.z)) + mark)
    const pin = (el: Element, u: number, v: number, hide = false) => {
      const d = Math.hypot(u - x, v - z) * scale
      const factor = Math.min(1, 68 / Math.max(1, d))
      set(el, 'visibility', hide ? 'hidden' : 'visible')
      set(el, 'transform', translate(x + (u - x) * factor, z + (v - z) * factor) + mark)
    }
    const goal = game.objective
    pin(
      this.target,
      inside && !l.storyMode ? 111 : goal.x,
      inside && !l.storyMode ? -50 : goal.z,
      l.chapter === 0 || l.exploring,
    )
    pin(this.comet, car.position.x, car.position.z, inside || driving)
    set(this.lab, 'visibility', inside ? 'visible' : 'hidden')
    set(this.streets, 'visibility', inside ? 'hidden' : 'visible')
    const key = String(inside) + scale + Array.from(l.clues).join()
    if (key !== this.last) {
      this.last = key
      this.known.replaceChildren()
      if (inside) return
      for (const [id, u, v, label] of [
        ['7304', 75.8, -141.4, 'Vault'],
        ['vale-id', 107.9, -35.5, 'Gate'],
        ['4917', 95, -33.2, 'Meridian'],
      ] as const) {
        if (!l.clues.has(id)) continue
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
        dot.setAttribute('aria-label', label)
        set(dot, 'transform', translate(u, v) + mark)
        set(dot, 'r', '3.5')
        this.known.append(dot)
      }
    }
  }
}
