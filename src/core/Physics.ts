import * as T from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { controls as cfg } from '../config'

export class Physics {
  static init = RAPIER.init
  private world = new RAPIER.World({ x: 0, y: -cfg.gravity, z: 0 })
  private character = this.world.createCharacterController(0.02)
  private player = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
  private capsule = this.world.createCollider(RAPIER.ColliderDesc.capsule(0.56, 0.32), this.player)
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
  box(x: number, y: number, z: number, w: number, h: number, d: number, a = 0) {
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setTranslation(x, y, z)
        .setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }),
    )
  }
  cylinder(x: number, y: number, z: number, r: number, h: number) {
    this.world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, r).setTranslation(x, y, z))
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
    this.character.computeColliderMovement(this.capsule, {
      x: direction.x * cfg.step,
      // A small downward probe retains ground snap without pushing into flat slabs.
      y: this.grounded && this.vertical < 0 ? -0.0002 : this.vertical * cfg.step,
      z: direction.z * cfg.step,
    })
    const move = this.character.computedMovement()
    this.grounded = this.character.computedGrounded()
    if (this.grounded && this.vertical < 0) this.vertical = 0
    this.speed = Math.hypot(move.x, move.z) / cfg.step
    this.feet.add(move)
    this.player.setNextKinematicTranslation({ x: this.feet.x, y: this.feet.y + 0.88, z: this.feet.z })
    this.world.step()
    if (this.feet.y < -4) this.reset()
  }
  sample(alpha: number, out: T.Vector3) {
    return out.copy(this.previous).lerp(this.feet, alpha)
  }
  boom(origin: T.Vector3, direction: T.Vector3) {
    const hit = this.world.castShape(
      origin,
      { x: 0, y: 0, z: 0, w: 1 },
      direction,
      this.cameraShape,
      0.015,
      cfg.boom,
      true,
      undefined,
      undefined,
      this.capsule,
    )
    return hit ? Math.max(0.02, hit.time_of_impact - 0.02) : cfg.boom
  }
  dispose() {
    this.world.free()
  }
}
