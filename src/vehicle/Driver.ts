import * as T from 'three'
import type { Character } from '../player/Character'
import type { Comet } from './Comet'
import { arc } from './Chase'

const { smoothstep: ease, lerp, degToRad } = T.MathUtils
const left = new T.Vector3(1, 0, 0)
const forward = new T.Vector3(0, 0, 1)

// Solve in world space so the hands follow the moving handle and tilted steering rim.
// The pole chooses the direction of the knee or elbow, even at maximum extension.
function reach(
  start: T.Object3D,
  middle: T.Object3D,
  end: T.Object3D,
  target: T.Vector3,
  pole: T.Vector3,
  weight: number,
) {
  if (!weight) return
  const a = middle.position.length(),
    b = end.position.length()
  const origin = start.getWorldPosition(new T.Vector3())
  const dir = target.clone().sub(origin)
  const d = T.MathUtils.clamp(dir.length(), Math.abs(a - b) + 0.001, a + b - 0.001)
  dir.normalize()
  const x = (a * a - b * b + d * d) / (2 * d)
  const bend = pole.addScaledVector(dir, -pole.dot(dir)).normalize()
  const first = bend.multiplyScalar(Math.sqrt(Math.max(0, a * a - x * x))).addScaledVector(dir, x)
  const second = dir.multiplyScalar(d).sub(first)
  const align = (bone: T.Object3D, child: T.Object3D, direction: T.Vector3) => {
    const inv = bone.parent!.getWorldQuaternion(new T.Quaternion()).invert()
    const q = new T.Quaternion().setFromUnitVectors(
      child.position.clone().normalize(),
      direction.applyQuaternion(inv).normalize(),
    )
    bone.quaternion.slerp(q, weight)
  }
  align(start, middle, first)
  align(middle, end, second)
}

export class Driver {
  private bones: Record<string, T.Bone> = {}
  private rest: { bone: T.Bone; q: T.Quaternion; p: T.Vector3; s: T.Vector3 }[] = []
  private from = new T.Vector3()
  private heading = 0
  private stand = new T.Vector3()
  private side = 1
  constructor(
    private hero: Character,
    private car: Comet,
  ) {
    hero.root.traverse((b) => {
      if (b instanceof T.Bone) this.bones[b.name] = b
    })
  }
  start(landing: T.Vector3, side: number, entering: boolean) {
    const root = this.hero.root
    this.from.copy(root.position)
    this.heading = root.rotation.y
    this.stand.copy(landing)
    this.stand.y -= 0.009
    this.side = side
    if (entering) {
      root.visible = true
      this.rest = Object.values(this.bones).map((bone) => ({
        bone,
        q: bone.quaternion.clone(),
        p: bone.position.clone(),
        s: bone.scale.clone(),
      }))
    }
  }
  private restore() {
    for (const { bone, q, p, s } of this.rest) {
      bone.quaternion.copy(q)
      bone.position.copy(p)
      bone.scale.copy(s)
    }
  }
  reset() {
    this.restore()
    this.rest = []
    for (const door of this.car.doors) door.rotation.y = 0
    this.hero.root.quaternion.identity()
    this.hero.motion.reset()
  }
  // Exit runs the same path backwards. The passenger route crosses the console
  // while crouched before moving through the opposite aperture.
  pose(t: number, entering: boolean, dt: number) {
    const { hero, car, side, bones: b } = this
    const root = hero.root
    const open = ease(t, 0.25, 0.47) * (1 - ease(t, 0.79, 0.97))
    car.doors[side > 0 ? 0 : 1].rotation.y = (-side * open * Math.PI) / 3
    const facing = car.root.rotation.y + (side > 0 ? -Math.PI : 0)
    const align = ease(t, 0, 0.22)
    this.restore()
    if (entering && t < 0.24) {
      const speed = (this.from.distanceTo(this.stand) * (1 - ease(t, 0.09, 0.22))) / 0.36
      hero.motion.update(dt, speed, true, 0, 0, false)
      for (const { bone, q, p, s } of this.rest) {
        q.copy(bone.quaternion)
        p.copy(bone.position)
        s.copy(bone.scale)
      }
    }
    if (!entering && t < 0.15) {
      root.rotation.set(0, facing, 0)
      root.position.copy(this.stand)
      return
    }
    const bend = ease(t, 0.15, 0.26) * (1 - ease(t, 0.31, 0.47))
    const turn = ease(t, 0.36, 0.63)
    const sit = ease(t, 0.405, 0.68)
    const slide = ease(t, 0.49, 0.76)
    const tuck = Math.sin(Math.PI * ease(t, 0.4, 0.76))
    const settle = ease(t, 0.63, 0.79)
    const swing = ease(t, 0.25, 0.37) * (1 - ease(t, 0.415, 0.62))
    const across = car.anchors.SeatDriver.getWorldPosition(new T.Vector3())
    if (side < 0)
      across.lerp(car.anchors.SeatPassenger.getWorldPosition(new T.Vector3()), 1 - ease(t, 0.69, 0.86))
    root.rotation.set(0, this.heading + arc(facing - this.heading) * align + ((side * Math.PI) / 2) * turn, 0)
    if (!entering) root.rotation.set(0, facing + ((side * Math.PI) / 2) * turn, 0)
    const rotation = root.quaternion.clone()
    root.quaternion.slerp(car.anchors.SeatDriver.getWorldQuaternion(new T.Quaternion()), settle)
    root.position.copy(entering ? this.from : this.stand).lerp(this.stand, align)
    root.position.addScaledVector(left.clone().applyQuaternion(car.root.quaternion), 0.54 * swing)
    // Step off the raised paving to meet the low handle, then clear the door arc.
    const pull = ease(t, 0.15, 0.25) * (1 - ease(t, 0.255, 0.34))
    const inward = forward.clone().applyQuaternion(car.root.quaternion)
    const stepDown = T.MathUtils.clamp(this.stand.y - car.root.position.y - 0.02, 0, 0.13) * pull
    const gap = this.stand.clone().sub(car.root.position).dot(inward) * side
    root.position.addScaledVector(inward, -side * pull * (gap - 1.37))
    const hips = b.Hips
    const offset = hips.position.clone().applyQuaternion(root.quaternion)
    root.position.add(offset)
    root.position.x = lerp(root.position.x, across.x, ease(t, 0.42, 0.67))
    root.position.z = lerp(root.position.z, across.z, ease(t, 0.42, 0.67))
    // Shift across the sill in car space, after ducking below the roof rail.
    const outward = inward
    const span = this.stand.clone().sub(across).dot(outward)
    root.position.addScaledVector(outward, span * (ease(t, 0.42, 0.67) - slide))
    root.position.y = lerp(root.position.y - 0.12 * bend - stepDown, across.y, sit) - 0.035 * tuck
    root.position.sub(offset)
    if (t < 0.15) return
    const pose = (name: string, x: number, y = 0, z = 0, weight = turn) => {
      b[name].quaternion.slerp(
        new T.Quaternion().setFromEuler(new T.Euler(degToRad(x), degToRad(y), degToRad(z), 'ZYX')),
        weight,
      )
    }
    const pack = b.Pack
    pack.scale.setScalar(1 - 0.999 * ease(t, 0.415, 0.59))
    pose('Hips', -12, 0, 0, sit)
    pose('Spine02', -3, 0, 0, sit)
    b.Spine02.rotateX(0.79 * bend + 0.56 * tuck)
    pose('Spine01', -2, 0, 0, sit)
    pose('Spine', 5, 0, 0, sit)
    pose('neck', 8, 0, 0, sit)
    pose('Head', 4, 0, 0, sit)
    b.Head.rotateX(0.19 * tuck)
    // The GLB supplies one handle anchor. The opposite handle is mirrored in
    // hinge-local space, so it must follow Door_R rather than the closed Door_L.
    const handle = car.anchors.HandleDriver.position.clone()
    handle.z *= side
    car.doors[side > 0 ? 0 : 1].localToWorld(handle)
    for (const sign of [1, -1]) {
      const limb = sign > 0 ? 'Left' : 'Right'
      const inner = side * sign < 0
      const world = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyQuaternion(rotation)
      const foot = b[limb + 'Foot']
      const lift = ease(t, inner ? 0.4 : 0.5, inner ? 0.645 : 0.755)
      if (lift || bend || t >= 0.39) {
        const goal = this.stand.clone().add(world(0.145 * sign, 0.102, 0))
        goal.addScaledVector(left.clone().applyQuaternion(car.root.quaternion), 0.54 * swing)
        goal.addScaledVector(inward, -side * pull * (gap - 1.37))
        goal.y -= stepDown
        goal.lerp(
          across.clone().add(new T.Vector3(-0.7, -0.065, 0.14 * sign).applyQuaternion(car.root.quaternion)),
          lift,
        )
        goal.y += 0.24 * Math.sin(Math.PI * lift)
        const weight = Math.max(bend, ease(t, 0.39, 0.52))
        reach(b[limb + 'UpLeg'], b[limb + 'Leg'], foot, goal, world(0.08 * sign, 1, 1 - lift), weight)
        const flat = foot.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(root.quaternion)
        foot.quaternion.slerp(flat, weight)
      }
      const arm = b[limb + 'Arm'],
        forearm = b[limb + 'ForeArm'],
        hand = b[limb + 'Hand']
      pose(limb + 'Shoulder', 0, -sign * 5, -sign * 5)
      pose(limb + 'Arm', -32, -sign * 12, -sign * 24)
      pose(limb + 'ForeArm', -24, -sign * 8, -sign * 6)
      pose(limb + 'Hand', 6, -sign * 8)
      if (inner && bend) reach(arm, forearm, hand, handle, world(-0.4 * side, -1, -0.3), bend)
      const rim = car.steering.localToWorld(new T.Vector3(0.085, 0, 0.153 * sign))
      reach(arm, forearm, hand, rim, world(sign * 0.5, -1, 0), settle)
    }
  }
}
