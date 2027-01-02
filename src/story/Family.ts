import { Contact } from '../life/Contact'
import { MathUtils, Object3D, Vector3 } from 'three'
import type { Explorer } from '../core/Explorer'
import type { Simulation, Car } from '../life/Simulation'
import type { Loop } from '../loop/Loop'

const lane = 70.06
const north = 173.4
const door = north + Math.hypot(5, 3.4)
const guide = 'Escort • North to the quay'
const start = 'Family • Residential'
const { smoothstep, clamp } = MathUtils

export class Family {
  readonly group = [0.94, 1.03, 0.65].map((height, i) => ({
    id: 40 + i,
    contact: new Contact(),
    prior: new Vector3(),
    height,
    width: [0.92, 1.07, 0.73][i],
    p: new Vector3(),
    yaw: Math.PI,
    track: { speed: 0, stride: 0 },
  }))
  active = false
  private asked = false
  private called = false
  private distance = 0
  private speed = 0
  private lastContact = 0
  private history = new Float32Array(3602)
  private sample = 0
  get time() {
    return this.game.clock.worldTime
  }
  get ready() {
    return this.active && this.distance >= door - 0.1
  }
  constructor(
    private game: Loop,
    private control: Explorer,
    private life: Simulation,
  ) {
    life.family = this
    this.place()
    game.missions.push({
      name: 'Help the stranded family',
      detail: () => (this.active ? 'Stay together until the vault' : 'Meet them in Residential'),
      select: () => (this.active ? this.guide() : game.track(start, lane, 38)),
    })
    control.interactions.register('family', {
      anchor: new Object3D().translateX(lane).translateZ(38).translateY(1.4),
      radius: 3.25,
      label: () => 'Escort the family',
      available: () =>
        game.clock.allows('family') && !this.active && !game.clock.final && game.clock.state === 'playing',
      activate: () => {
        this.active = true
        this.sample = Math.floor(game.clock.elapsed * 30)
        game.clock.discover('7304')
        game.story.respond('run', 'code')
        this.guide()
        game.notify(
          'NORA, SAM & ELLIE   /   VAULT 7304',
          'Lead them north along this pavement. Turn right at the seawall.',
        )
        control.interactions.hide()
        return false
      },
    })
  }
  private guide() {
    this.game.track(guide, 75.78, -141.42)
  }
  reset() {
    if (this.game.pin?.name === guide) this.game.track(start, lane, 38)
    this.active = this.called = this.asked = false
    this.lastContact = 0
    for (const actor of this.group) actor.contact.reset()
    this.speed = this.sample = this.distance = 0
    this.history.fill(0)
    this.place()
  }
  // Same arc coordinate as Lane.sample, including the bend *before*
  // the westbound car becomes horizontal at the -78 crossing.
  private gap(car: Car) {
    const crossing = car.road - 6 + car.direction * lane
    return MathUtils.euclideanModulo(crossing - car.origin - car.track.distance + 5, 4 * car.side) - 5
  }
  yieldDistance(car: Car) {
    if (car.road < lane || Math.abs(38 - this.distance + car.road) > 25) return Infinity
    const d = this.gap(car)
    return d > 4.35 ? d : Infinity
  }
  // Project the leader onto the continuous west pavement. Detours, including
  // taking the car, can never draw the child diagonally through a city block.
  private follow(dt: number) {
    const leader =
      this.control.mode === 'driving' ? this.control.vehicle.car.root.position : this.control.physics.feet
    const z = 38 - this.distance
    let goal = leader.z < -136 && leader.x >= 73 ? door : Math.min(north, 36 - leader.z)
    // Clear the kerb together. If a driver was already inside the braking
    // distance, let them pass before committing to the crossing.
    for (const cross of [26, -26, -78, -130]) {
      if (z > cross + 6 && z < cross + 13) {
        for (const car of this.life.cars) {
          if (car.road !== -cross || car.road < lane) continue
          const gap = this.gap(car)
          if (gap > -3.6 && gap < 3.6 + car.track.speed ** 2 / 16) goal = Math.min(goal, 38 - cross - 6.3)
        }
      } else if (z <= cross + 6 && z > cross - 6.5) goal = Math.max(goal, 38 - cross + 6.5)
    }
    const left = Math.max(0, goal - this.distance)
    const target = Math.min(6.55, Math.sqrt(19 * left))
    this.speed += clamp(target - this.speed, -12 * dt, 8 * dt)
    this.distance += Math.min(left, this.speed * dt)
    if (!this.called && this.distance > 77) {
      this.called = true
      this.game.story.say('hold')
    }
  }
  update() {
    const l = this.game.clock
    if (l.phase === 'playing') {
      const tick = Math.floor((l.exploring ? l.elapsed % 18 : l.elapsed) * 30 + 1e-7)
      if (
        !this.active &&
        !this.asked &&
        l.allows('family') &&
        !l.final &&
        this.control.mode === 'walk' &&
        this.group[2].p.distanceTo(this.control.physics.feet) < 11
      ) {
        this.asked = true
        this.game.story.respond('family')
      }
      if (l.exploring && tick < this.lastContact) this.lastContact = 0
      while (this.lastContact < tick) {
        const i = ++this.lastContact
        const previous = this.distance
        for (const actor of this.group) actor.prior.copy(actor.p)
        if (this.active) this.follow(1 / 30)
        this.place()
        let held = false
        for (const actor of this.group) {
          this.life.avoidVehicle(actor)
          const { p, prior } = actor
          if (this.life.street && !this.life.street.safePoint(p.x, p.z, prior.x, prior.z)) held = true
        }
        // All three share the same corridor. If one member is pinned,
        // wait as a group instead of dragging them through the blocker.
        if (held) {
          this.speed = 0
          this.distance = previous
          this.place()
          for (const actor of this.group) {
            actor.contact.x = actor.prior.x - actor.p.x
            actor.contact.z = actor.prior.z - actor.p.z
            actor.p.copy(actor.prior)
          }
        }
        for (const actor of this.group) actor.contact.write(i)
        this.history[2 * i] = this.distance
        this.history[2 * i + 1] = this.speed
        this.sample = i + 1
      }
      return
    } else if (l.phase === 'rewinding') {
      const tick = Math.min(this.sample - 1, Math.floor(l.approach * 30))
      for (const actor of this.group) actor.contact.read(tick)
      this.distance = this.history[2 * tick] || 0
      this.speed = this.history[2 * tick + 1] || 0
    }
    this.place()
    if (l.phase === 'rewinding' || l.phase === 'impact') {
      for (const actor of this.group) {
        actor.p.x += actor.contact.x
        actor.p.z += actor.contact.z
      }
    }
  }
  private place() {
    const d = this.distance
    const inside = this.game.clock.ending === 'family'
    const angle = 0.974 * smoothstep(d, north - 1, north + 1)
    const turn = Math.sin(angle),
      forward = Math.cos(angle),
      diagonal = Math.max(0, d - north)
    for (const [i, actor] of this.group.entries()) {
      const side = [-0.59, 0.53, 0][i],
        back = i === 0 ? 0.29 : 0
      const z = 38 - Math.min(north, d) - diagonal * forward + back * forward + side * turn
      const kerb = Math.abs(MathUtils.euclideanModulo(z, 52) - 26)
      // The avenue's tree wells sit 8–9 metres either side of the block
      // centre. Bend inland as a group so the child clears each trunk.
      const tree = Math.abs(Math.abs(MathUtils.euclideanModulo(z + 26, 52) - 26) - 8.5)
      const inland = 1.1 * (1 - smoothstep(tree, 1.4, 2.5))
      actor.p.set(
        lane - inland + diagonal * turn + side * forward - back * turn,
        0.018 + 0.15 * smoothstep(kerb, 5.9, 6.3),
        z,
      )
      actor.yaw = Math.PI - angle + side * 0.61 * (1 - smoothstep(d, 0, 1.5))
      actor.track.speed = this.speed
      actor.track.stride = d / (actor.height * 2.565)
      if (
        (this.game.clock.finale && this.game.clock.sceneTime >= 15) ||
        (this.game.clock.ending === 'sacrifice' && this.game.clock.elapsed >= 11.8)
      ) {
        actor.p.set(73 + side, 0.17, -139 - back)
        actor.yaw = Math.PI - 0.38
        actor.track.speed = 0
      }
      if (inside) {
        actor.p.set(78 + side, -17.966, -146.3 - back)
        actor.yaw = -0.36 - side * 0.53
        actor.track.speed = 0
      }
    }
  }
}
