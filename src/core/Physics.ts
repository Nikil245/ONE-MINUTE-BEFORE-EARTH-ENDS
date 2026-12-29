import * as T from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { controls as cfg } from '../config'

// Rapier stores membership in the high half and the interaction filter in the low half.
const WORLD = 1,
  PLAYER_BARRIER = 2,
  PLAYER = 4,
  CAMERA = 8,
  CAMERA_ONLY = 16,
  VEHICLE = 32
const playerGroups = (PLAYER << 16) | WORLD | PLAYER_BARRIER
const cameraGroups = (CAMERA << 16) | WORLD | CAMERA_ONLY
const vehiclesOnly = (PLAYER << 16) | VEHICLE
const identity = { x: 0, y: 0, z: 0, w: 1 }
const worldGroups = (WORLD << 16) | 0xffff
const barrierGroups = (PLAYER_BARRIER << 16) | PLAYER

export class Physics {
  static init = RAPIER.init
  private world = new RAPIER.World({ x: 0, y: -cfg.gravity, z: 0 })
  private character = this.world.createCharacterController(0.02)
  private player = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
  private capsule = this.world.createCollider(
    RAPIER.ColliderDesc.capsule(0.56, 0.32).setCollisionGroups(playerGroups),
    this.player,
  )
  private sole = new RAPIER.Cylinder(0.04, 0.32)
  private support = new RAPIER.Ray(new T.Vector3(), new T.Vector3(0, -1, 0))
  private probe = new T.Vector3()
  private delta = new T.Vector3()
  private cameraShape = new RAPIER.Ball(0.17)
  private vertical = 0
  private previous = new T.Vector3()
  grounded = false
  speed = 0
  feet = new T.Vector3()
  constructor() {
    this.world.timestep = cfg.step
    // Keep the capsule clear of the contact surface on long, flat pavements.
    this.character.setNormalNudgeFactor(0.002)
    this.character.enableAutostep(0.27, 0.18, false)
    this.character.enableSnapToGround(0.24)
    this.character.setMaxSlopeClimbAngle(Math.PI / 4)
    this.character.setMinSlopeSlideAngle(Math.PI / 3)
    this.box(0, -1, 0, 300, 2, 300)
    this.reset()
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, a = 0, groups = worldGroups) {
    return this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setCollisionGroups(groups)
        .setTranslation(x, y, z)
        .setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }),
    )
  }
  vehicle(x: number, z: number, yaw: number, body: { length: number; width: number; height: number }) {
    return this.box(
      x,
      body.height / 2,
      z,
      body.length,
      body.height,
      body.width,
      yaw,
      worldGroups | (VEHICLE << 16),
    )
  }
  // The capsule must see one continuous wall. Stacking an upper guard on the
  // visible rail leaves a lower edge that Rapier can treat as a landing.
  barrier(x: number, y: number, z: number, w: number, h: number, d: number, top: number, angle: number) {
    const camera = this.box(x, y, z, w, h, d, angle, (CAMERA_ONLY << 16) | CAMERA)
    const bottom = y - h / 2
    const wall = this.box(x, (bottom + top) / 2, z, w, top - bottom, d, angle, barrierGroups)
    return (enabled: boolean) => {
      camera.setEnabled(enabled)
      wall.setEnabled(enabled)
    }
  }
  cylinder(x: number, y: number, z: number, r: number, h: number) {
    this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(h / 2, r)
        .setCollisionGroups(worldGroups)
        .setTranslation(x, y, z),
    )
  }
  reset() {
    this.feet.set(...cfg.spawn)
    this.previous.copy(this.feet)
    this.player.setTranslation(this.feet.clone().add(new T.Vector3(0, 0.88, 0)), true)
    this.vertical = 0
    this.speed = 0
    this.grounded = false
    this.world.step()
  }
  step(direction: T.Vector3, jump: boolean) {
    this.previous.copy(this.feet)
    if (jump && this.grounded) this.vertical = cfg.jump
    this.vertical -= cfg.gravity * cfg.step
    const delta = this.delta.set(direction.x * cfg.step, 0, direction.z * cfg.step)
    // At a roof edge the capsule's hemisphere can turn horizontal sprint speed
    // into lift. Sweep a flat sole against vehicles until the feet clear the roof.
    if (this.feet.y > 0.5 && delta.lengthSq() > 0) {
      this.probe.copy(this.feet)
      this.probe.y += 0.04
      const hit = this.world.castShape(
        this.probe,
        identity,
        delta,
        this.sole,
        0.021,
        1,
        false,
        undefined,
        vehiclesOnly,
      )
      if (hit) {
        const n = hit.normal1
        const into = Math.min(0, delta.x * n.x + delta.z * n.z) * (1 - hit.time_of_impact)
        delta.x -= n.x * into
        delta.z -= n.z * into
      }
    }
    // A small downward probe retains ground snap without pushing into flat slabs.
    delta.y = this.grounded && this.vertical < 0 ? -0.0002 : this.vertical * cfg.step
    this.character.computeColliderMovement(this.capsule, delta, undefined, playerGroups)
    const move = this.character.computedMovement()
    const wasGrounded = this.grounded
    this.grounded = this.vertical <= 0 && this.character.computedGrounded()
    // Near a roof the rounded capsule can register a side contact as ground.
    // Don't land or rearm jumping without support under the soles.
    if (this.grounded && !wasGrounded && this.feet.y + move.y > 0.5) {
      const origin = this.support.origin
      origin.x = this.feet.x + move.x
      origin.y = this.feet.y + move.y + 0.05
      origin.z = this.feet.z + move.z
      this.grounded = !!this.world.castRay(this.support, 0.2, true, undefined, playerGroups, this.capsule)
    }
    if (this.grounded && this.vertical < 0) this.vertical = 0
    this.speed = Math.hypot(move.x, move.z) / cfg.step
    this.feet.add(move)
    this.player.setNextKinematicTranslation({ x: this.feet.x, y: this.feet.y + 0.88, z: this.feet.z })
    this.world.step()
    return this.feet.y < -4
  }
  sample(alpha: number, out: T.Vector3) {
    return out.copy(this.previous).lerp(this.feet, alpha)
  }
  boom(origin: T.Vector3, direction: T.Vector3) {
    const hit = this.world.castShape(
      origin,
      identity,
      direction,
      this.cameraShape,
      0.015,
      cfg.boom,
      true,
      undefined,
      cameraGroups,
      this.capsule,
    )
    return hit ? Math.max(0.02, hit.time_of_impact - 0.02) : cfg.boom
  }
  dispose() {
    this.world.free()
  }
}
