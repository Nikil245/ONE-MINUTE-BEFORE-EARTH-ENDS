import { peaceTime, rescueDuration } from './Interception'
import { reach } from '../player/reach'
import { Assembly, steel, ink } from '../world/Sublevel'
import * as T from 'three'
import type { Explorer } from '../core/Explorer'
import type { Character } from '../player/Character'
import type { Renderer } from '../core/Renderer'
import type { Loop } from './Loop'
import type { lab } from '../world/Lab'
import type { facilities } from '../world/Facilities'
import type { vault } from '../world/Vault'

const s = T.MathUtils.smoothstep
export class Secrets {
  private terrace: Assembly
  private gate = Infinity
  private shutter = Infinity
  private unlocked = Infinity
  constructor(
    private game: Loop,
    private control: Explorer,
    private shelter: ReturnType<typeof vault>,
    private hero: Character,
    private research: ReturnType<typeof lab>,
    private site: ReturnType<typeof facilities>,
  ) {
    const terrace = (this.terrace = new Assembly(shelter.room.parent!, -4.4, 19.1, 37.6))
    terrace.part(0, -0.94, 2, 8, 1.88, 6, steel)
    for (let i = -4; i <= 4; i++) terrace.part(i, 0.54, -0.93, 0.045, 1.07, 0.045, ink)
    for (const y of [0.19, 0.53, 1.02]) terrace.part(0, y, -0.93, 8, 0.047, 0.06, ink)
    terrace.seal()
    const l = game.clock
    const use = (
      id: string,
      x: number,
      z: number,
      label: () => string,
      action: () => void,
      available = () => true,
      radius = 2.9,
      y = 1.4,
    ) => {
      const anchor = new T.Object3D()
      anchor.position.set(x, y, z)
      control.interactions.register(id, {
        anchor,
        radius,
        label,
        available: () =>
          l.allows(id) &&
          (l.chapter !== 2 || game.family.active) &&
          (l.chapter !== 6 || id !== 'console' || game.deflection.manual) &&
          l.state === 'playing' &&
          available(),
        activate: () => {
          game.pin = undefined
          action()
          control.interactions.hide()
          return false
        },
      })
    }
    use(
      'order',
      35.45,
      -85.11,
      () => 'Read evacuation order',
      () => {
        l.discover('7304')
        game.pin = { name: 'Northeast quay', position: new T.Vector3(75.78, 1.4, -141.42) }
        game.notify(
          'CIVIL DEFENSE   /   OVERRIDE 7304',
          'Continuity Vault • Northeast quay. Follow the red lights at the seawall.',
        )
      },
      () => !l.clues.has('7304'),
    )
    use(
      'panel',
      75.78,
      -141.42,
      () => (l.clues.has('7304') ? 'Unlock blast doors · 7304' : 'Check access panel'),
      () => {
        if (!l.clues.has('7304'))
          return game.notify(
            'VAULT LOCKED',
            'Find the civil defense order at the first crossroads northeast of the park.',
          )
        this.unlocked = l.elapsed
        game.notify('OVERRIDE ACCEPTED', 'Move to the opening and press E to take shelter.')
      },
      () => !l.final && !Number.isFinite(this.unlocked),
    )
    use(
      'vault',
      78,
      -141.46,
      () =>
        game.family.active
          ? game.family.ready
            ? 'Bring everyone inside'
            : 'Wait for the family'
          : 'Enter bunker',
      () => {
        if (!game.family.active) l.shelter()
        else if (game.family.ready) l.rescue()
        else game.notify('STAY TOGETHER', 'Wait here until everyone reaches the door. Press E to go inside.')
      },
      () => !l.final && l.elapsed - this.unlocked >= 1,
      2.1,
    )
    use(
      'badge',
      99,
      71.5,
      () => 'Inspect lost briefcase',
      () => {
        l.discover('vale-id')
        game.story.once('badge')
        game.pin = { name: 'Meridian gate', position: new T.Vector3(107.89, 1.4, -35.49) }
        game.notify(
          'MERIDIAN   /   DR. ADRIAN VALE',
          'My photograph. My clearance. The east gate reader will recognize me.',
        )
      },
      () => !l.clues.has('vale-id'),
    )
    const lock = site.gates.get('research')!
    use(
      'reader',
      107.89,
      -35.49,
      () => (l.clues.has('vale-id') ? 'Scan Meridian ID' : 'Inspect gate reader'),
      () => {
        if (!l.clues.has('vale-id'))
          return game.notify(
            'STAFF ONLY',
            'Lost ID reported in the southeast residential district. Look for a briefcase.',
          )
        this.gate = l.elapsed
        lock(false)
        game.notify('ACCESS GRANTED', 'Use the orange reader at the B1 shutter.')
      },
      () => !Number.isFinite(this.gate),
      3.5,
    )
    use(
      'shutter',
      107.72,
      -43.72,
      () => 'Open B1 shutter',
      () => {
        this.shutter = l.elapsed
        game.notify('MERIDIAN   /   B1', 'The lift is ready. Press E to descend.')
      },
      () => !l.final && Number.isFinite(this.gate) && !Number.isFinite(this.shutter),
    )
    use(
      'lift',
      109.67,
      -43.72,
      () => 'Take lift to B1',
      () => {
        control.lift(research.feet, true)
        game.story.once('lab')
        game.dismiss()
      },
      () => !l.final && l.elapsed - this.shutter >= 0.87,
      3.4,
    )
    use(
      'return',
      111,
      -45.8,
      () => 'Return to courtyard',
      () => {
        game.deflection.manual = false
        control.lift(research.exit, false)
      },
      () => control.physics.sublevel,
      1.6,
      -16.6,
    )
    use(
      'console',
      111,
      -51.78,
      () =>
        game.deflection.manual
          ? 'Stay behind • Stabilize anchor'
          : l.canShutdown
            ? 'Disable anchor · No rewind'
            : 'Read personal log',
      () => {
        if (game.deflection.manual) {
          l.stabilize()
          return
        }
        if (l.shutdown()) {
          control.lift(research.exit, false)
          game.notify('FINAL LOOP   /   REWIND DISABLED', 'Launch at Coastal Defense before impact.')
        } else l.identify()
      },
      () => control.physics.sublevel,
      2.55,
      -16.6,
    )
    use(
      'archive',
      112.29,
      -51.7,
      () => 'Replay personal log',
      () => {
        l.identify()
      },
      () => control.physics.sublevel && l.canShutdown && !game.deflection.manual,
      1.43,
      -16.6,
    )
    control.onReset = () => {
      game.dismiss()
      game.family.reset()
      game.deflection.reset()
      lock(true)
      this.unlocked = this.gate = this.shutter = Infinity
    }
  }
  // The two inspection lights need shader variants that are never used above ground.
  // Upload the interior textures and compile those variants before the clock starts.
  prepare(r: Renderer) {
    const target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType })
    const camera = r.camera.clone()
    const visible = this.hero.root.visible
    const previous = r.gl.getRenderTarget()
    try {
      r.gl.setRenderTarget(target)
      this.hero.root.visible = true
      for (const room of [this.shelter.room, this.research.room]) {
        room.visible = true
        room.aim(camera, 0, 1.94, 4.81, 0, 1.87, -3)
        r.gl.render(r.scene, camera)
        room.visible = false
      }
    } finally {
      this.hero.root.visible = visible
      this.shelter.room.visible = this.research.room.visible = false
      r.gl.setRenderTarget(previous)
      target.dispose()
    }
  }
  private guide() {
    const game = this.game,
      l = game.clock
    switch (l.chapter) {
      case 1:
      case 2:
        if (l.chapter === 2 && !game.family.active) return game.track('Meet Nora • Residential', 70.06, 38)
        if (!l.clues.has('7304')) return game.track('Read evacuation order', 35.45, -85.11)
        if (Number.isFinite(this.unlocked)) return game.track('Enter vault', 78, -141.46)
        return game.track(game.family.active ? 'Escort • North quay' : 'Unlock vault • Quay', 75.78, -141.42)
      case 3:
      case 5:
      case 6:
      case 7:
        if (l.final) break
        if (!l.clues.has('vale-id')) return game.track('Lost property • ID', 99, 71.5)
        if (!Number.isFinite(this.gate)) return game.track('Scan ID • Meridian', 107.89, -35.49)
        if (!Number.isFinite(this.shutter)) return game.track('Open B1 shutter', 107.72, -43.72)
        if (!this.control.physics.sublevel) return game.track('Take lift to B1', 109.67, -43.72)
        if (l.chapter === 3) return game.track('Center • Personal log', 111, -51.78)
        if (l.chapter === 7) return game.track('Center • Shut down', 111, -51.78)
        if (game.deflection.manual) return game.track('Center • Stay behind', 111, -51.78)
        return game.track(
          l.trackLoop && !l.hasBaseline ? 'Return next loop' : 'Left • Trajectory',
          108.9,
          -51.5,
        )
    }
    game.pin = undefined
  }
  sample(r: Renderer) {
    const l = this.game.clock,
      t = l.sceneTime
    const active = l.phase === 'playing'
    if (active && l.storyMode) this.guide()
    this.site.arm.rotation.z = 1.49 * s(t - this.gate, 0, 0.69)
    const lift = s(t - this.shutter, 0, 0.87)
    this.site.shutter.position.y = 0.15 + lift * 3.53
    this.site.shutter.scale.y = Math.max(0.001, 1 - lift)
    const scientist = l.ending === 'scientist'
    const lab = this.research.room
    const ending = l.ending === 'break-loop'
    const relief =
      l.intercepting && l.elapsed >= peaceTime && (l.elapsed < rescueDuration || l.ending === 'humanity')
    this.terrace.visible = relief || (ending && t >= 10)
    if (this.terrace.visible) {
      const u = relief ? s(l.elapsed, 9.7, 12.6) : s(t, 10, 15)
      this.hero.root.visible = true
      this.hero.motion.reset()
      this.hero.motion.intro(relief ? l.elapsed : t)
      this.hero.place(this.terrace.position, Math.PI - 0.12)
      if (relief) {
        r.camera.position.set(-2.6 - u * 1.01, 20.34 + 0.72 * u, 39.04 + 1.95 * u)
        r.camera.lookAt(-4.84, 20.82 - 0.32 * u, 36.8)
      } else {
        r.camera.position.set(-5.73 + u * 1.74, 20.49 + u * 1.41, 39.88 + u * 2.01)
        r.camera.lookAt(-3.68, 20.41 - u * 0.72, 36.5)
      }
      r.sun.intensity = 5.42 + 0.8 * u
    }
    const fade = ending && t >= 6.45 && t < 10
    const holding = l.ending === 'sacrifice' && t < 5.4
    lab.visible = holding || fade || scientist || (active && this.control.physics.sublevel)
    if (lab.visible) {
      this.research.spin(t, fade ? 1 - s(t, 6.8, 9.64) : 1)
      if (fade) lab.aim(r.camera, 1.6 - (t - 6.45) * 0.51, 2.03, 1.23, 0, 2.2, -2.73)
      r.sun.intensity = 0.12
      r.scene.environmentIntensity = 0.23
      if (holding) {
        this.hero.root.visible = true
        this.hero.motion.reset()
        this.hero.motion.intro(t)
        this.hero.place(new T.Vector3(110.53, -17.966, -51.44), Math.PI)
        const bone = (name: string) => this.hero.root.getObjectByName(name)!
        bone('Head').rotateX(0.34 - 0.42 * s(t, 2.1, 3.9))
        for (const sign of [-1, 1]) {
          const side = sign === 1 ? 'Left' : 'Right'
          reach(
            bone(side + 'Arm'),
            bone(side + 'ForeArm'),
            bone(side + 'Hand'),
            new T.Vector3(110.53 - sign * 0.28, -16.74, -51.97),
            new T.Vector3(sign * -1, -1, 0),
            s(t, 0.1, 1.28),
          )
        }
        this.research.spin(t, 1 - 0.94 * s(t, 3.6, 5.4))
        if (t < 2.1) lab.aim(r.camera, 0.9 - t * 0.33, 1.82, 1.03, -0.36, 1.35, -1.22)
        else lab.aim(r.camera, -1.91 + (t - 2.1) * 0.15, 1.8, -1.31, -0.46, 1.57, -0.54)
      }
      if (scientist) {
        this.hero.root.visible = true
        this.hero.motion.reset()
        this.hero.motion.intro(t)
        this.hero.place(new T.Vector3(110.18, -17.966, -50.78), Math.PI - 0.42)
        if (t < 4) lab.aim(r.camera, 0.26 - t * 0.08, 1.55, -0.52 - t * 0.071, 0, 1.43, -1.33)
        else if (t < 8) lab.aim(r.camera, 1.97 - (t - 4) * 0.56, 2.08, 1.11, 0, 2.04, -2.6)
        else
          lab.aim(
            r.camera,
            -1.81 + (t - 8) * 0.59,
            1.57 + (t - 8) * 0.28,
            2.51 + (t - 8) * 0.45,
            0,
            1.83,
            -2.13,
          )
      }
    }
    if (l.finale && t >= 19) {
      r.camera.position.set(1.55 + (t - 19) * 0.16, 1.72, 10)
      r.camera.lookAt(2.1, 1.47, 4)
    }
    if ((l.ending === 'sacrifice' && t >= 11.8) || (l.finale && t >= 15 && t < 19)) {
      const end = l.finale ? s(t, 15, 19) : s(t, 11.8, 16.8)
      r.camera.position.set(72 + end * 1.7, 1.47 - end * 0.46, -135 - end * 0.64)
      r.camera.lookAt(73, 1.52 + end * 0.84, -140)
    }
    if (l.ending === 'family') {
      const room = this.shelter.room
      room.visible = true
      this.shelter.sample(t - 3.95)
      this.shelter.open(1 - s(t, 3.95, 4.95))
      this.hero.root.visible = true
      this.hero.motion.reset()
      this.hero.motion.intro(t)
      this.hero.place(new T.Vector3(77.18, -17.966, -145.08), Math.PI - 0.57)
      if (t < 4) room.aim(r.camera, 0.24 - t * 0.13, 1.43 - t * 0.07, 0.17 - t * 0.12, 0, 1.29, -2.37)
      else room.aim(r.camera, 1.76 - (t - 4) * 0.3, 1.39 + t * 0.107, 1.1 + (t - 4) * 0.48, 0, 1.36, -2.5)
      r.sun.intensity = 0.35
      r.scene.environmentIntensity = 0.44
      return
    }
    const bunker = l.ending === 'bunker'
    this.shelter.open(bunker ? 1 - s(t, 0, 1) : s(t - this.unlocked, 0, 1))
    const inside = bunker && (t < 3 || t >= 6.2)
    this.shelter.room.visible = inside
    if (inside) {
      this.hero.root.visible = true
      this.hero.motion.reset()
      this.hero.motion.intro(t)
      this.hero.place(this.shelter.feet, Math.PI - 0.32)
      this.shelter.shoot(t, r.camera)
      r.sun.intensity = 0.2
      r.scene.environmentIntensity = 0.2
    }
  }
}
