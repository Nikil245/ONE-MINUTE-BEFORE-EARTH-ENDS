import * as T from 'three'
import type { Collider } from '@dimforge/rapier3d-compat'
import type { Physics } from './Physics'

interface Target {
  anchor: T.Object3D
  label: () => string
  own?: Collider
  radius?: number
  sightHeight?: number
  available?: () => boolean
  // Return true to reserve focus until finish() or a world reset.
  activate: () => boolean
}

export class Interactions {
  private targets = new Map<string, Target>()
  private focused?: Target
  private busy = false
  private origin = new T.Vector3()
  private point = new T.Vector3()
  private prompt = document.querySelector<HTMLElement>('#interact')!
  private label = this.prompt.querySelector('span')!
  constructor(private physics: Physics) {}
  register(id: string, target: Target) {
    this.targets.set(id, target)
    return () => {
      this.targets.delete(id)
      if (this.focused === target) this.hide()
    }
  }
  update(enabled: boolean) {
    const p = this.physics
    if (!enabled || this.busy || !p.grounded) return this.hide()
    this.origin.copy(p.feet)
    this.origin.y += 1.2
    let best: Target | undefined
    let score = Infinity
    for (const target of this.targets.values()) {
      target.anchor.getWorldPosition(this.point)
      this.point.y += target.sightHeight ?? 0
      const sticky = this.focused === target
      const d = Math.hypot(this.point.x - p.feet.x, this.point.z - p.feet.z)
      if (d > (target.radius ?? 2.6) + (sticky ? 0.25 : 0) || Math.abs(this.point.y - this.origin.y) > 1.6)
        continue
      const rank = d - (sticky ? 0.15 : 0)
      if (
        rank >= score ||
        target.available?.() === false ||
        !p.clearPath(this.origin, this.point, target.own)
      )
        continue
      best = target
      score = rank
    }
    if (!best) return this.hide()
    this.focused = best
    const label = best.label()
    if (this.label.textContent !== label) this.label.textContent = label
    if (this.prompt.hidden) this.prompt.hidden = false
  }
  trigger() {
    if (!this.busy && this.focused && this.focused.activate()) {
      this.busy = true
      this.hide()
    }
  }
  hide() {
    this.focused = undefined
    if (!this.prompt.hidden) this.prompt.hidden = true
  }
  finish() {
    this.busy = false
    this.hide()
  }
}
