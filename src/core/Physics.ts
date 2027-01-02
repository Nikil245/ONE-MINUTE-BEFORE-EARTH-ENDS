import { StreetGrid } from './StreetGrid'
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
const barrierGroups = (PLAYER_BARRIER << 16) | PLAYER | VEHICLE

export class Physics {
  street?: import('../life/Street').Street
  private grid = new StreetGrid()
  private sedan = new RAPIER.Cuboid(2.24, 0.52, 0.92)
  private walker = new RAPIER.Ball(0.275)
  // Sweep the solid street layer above kerb height. Vehicles are tested
  // separately at their current poses, even before the next Rapier step.
  streetClear(x: number, z: number, toX: number, toZ: number, angle?: number) {
    if (this.grid.empty(x, z, toX, toZ, angle)) return true
    const shape = angle === undefined ? this.walker : this.sedan
    const q =
      angle === undefined ? identity : { x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) }
    const origin = { x, y: 0.8, z },
      motion = { x: toX - x, y: 0, z: toZ - z }
    const solid = (c: RAPIER.Collider) => !(c.collisionGroups() & (VEHICLE << 16))
    if (
      this.world.intersectionWithShape(
        { x: toX, y: 0.8, z: toZ },
        q,
        shape,
        undefined,
        playerGroups,
        this.capsule,
        undefined,
        solid,
      )
    )
      return false
    return !this.world.castShape(
      origin,
      q,
      motion,
      shape,
      0.001,
      1,
      false,
      undefined,
      playerGroups,
      this.capsule,
      undefined,
      solid,
    )
  }
  static init = RAPIER.init
  readonly world = new RAPIER.World({ x: 0, y: -cfg.gravity, z: 0 })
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
  sublevel = false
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
    if (groups === worldGroups || groups === barrierGroups) this.grid.mark(x, y, z, w, h, d, a)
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
    this.grid.mark(x, y, z, r * 2, h, r * 2, 0)
    this.world.createCollider(
      RAPIER.ColliderDesc.cylinder(h / 2, r)
        .setCollisionGroups(worldGroups)
        .setTranslation(x, y, z),
    )
  }
  // Query the same walls and continuous guards as walking, excluding the target itself.
  clearPath(from: T.Vector3, to: T.Vector3, own?: RAPIER.Collider) {
    const dir = this.probe.subVectors(to, from)
    const length = dir.length()
    return (
      length < 0.01 ||
      !this.world.castRay(
        new RAPIER.Ray(from, dir.normalize()),
        length - 0.01,
        true,
        undefined,
        playerGroups,
        this.capsule,
        own?.parent() ?? undefined,
      )
    )
  }
  chassis() {
    // Constrain the dynamic solver to the street plane. Wheel probes handle the 15 cm
    // change of level at kerbs independently of impact impulses and yaw.
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .enabledTranslations(true, false, true)
        .enabledRotations(false, true, false)
        .setCcdEnabled(true)
        .setGravityScale(0),
    )
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(2.345, 0.538, 1.028)
        .setTranslation(0, 0.718, 0)
        .setMass(1350)
        .setFriction(0)
        .setRestitution(0)
        .setCollisionGroups(((VEHICLE | WORLD) << 16) | WORLD | PLAYER | PLAYER_BARRIER | CAMERA),
      body,
    )
    return { body, collider }
  }
  ground(x: number, z: number, own: RAPIER.Collider) {
    Object.assign(this.support.origin, { x, y: 0.26, z })
    const hit = this.world.castRay(
      this.support,
      0.32,
      true,
      undefined,
      playerGroups,
      this.capsule,
      own.parent()!,
    )
    return hit ? 0.26 - hit.timeOfImpact : -Infinity
  }
  // A door needs both room to swing and a continuous, unobstructed route to the sill.
  landing(point: T.Vector3, own: RAPIER.Collider, yaw: number, side: number) {
    const { x, z } = point
    if (Math.abs(x) > 148.4 || z > 148.4 || (z < -148.4 && (Math.abs(x) > 8 || z < -304))) return false
    if (this.street && !this.street.door(point, yaw, side)) return false
    const floor = this.ground(x, z, own)
    if (floor < -0.04 || floor > 0.19) return false
    point.y = floor + 0.021
    const center = point.clone()
    center.y += 0.88
    if (
      this.world.intersectionWithShape(
        center,
        identity,
        this.capsule.shape,
        undefined,
        playerGroups,
        this.capsule,
      )
    )
      return false
    const origin = own.translation()
    const swing = new T.Vector3(-0.09, 0, side * 1.62)
      .applyAxisAngle(new T.Vector3(0, 1, 0), yaw)
      .add(origin)
    const rotation = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }
    return !this.world.intersectionWithShape(
      swing,
      rotation,
      new RAPIER.Cuboid(0.87, 0.5, 0.68),
      undefined,
      playerGroups,
      this.capsule,
      own.parent()!,
    )
  }
  suspend() {
    this.capsule.setEnabled(false)
    this.speed = 0
    this.grounded = false
  }
  reset(at?: T.Vector3) {
    this.capsule.setEnabled(true)
    if (at) this.feet.copy(at)
    else this.feet.set(...cfg.spawn)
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
    if (this.feet.y < 1.49 && this.feet.y > -0.5) this.street?.walk(this.feet, delta, true)
    this.character.computeColliderMovement(this.capsule, delta, undefined, playerGroups)
    const move = this.character.computedMovement()
    if (this.feet.y < 1.49 && this.feet.y > -0.5) this.street?.walk(this.feet, move)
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
    return this.feet.y < (this.sublevel ? -20 : -4)
  }
  sample(alpha: number, out: T.Vector3) {
    return out.copy(this.previous).lerp(this.feet, alpha)
  }
  boom(origin: T.Vector3, direction: T.Vector3, length = cfg.boom, ignore?: RAPIER.Collider) {
    const hit = this.world.castShape(
      origin,
      identity,
      direction,
      this.cameraShape,
      0.015,
      length,
      true,
      undefined,
      cameraGroups,
      this.capsule,
      ignore?.parent() ?? undefined,
    )
    return hit ? Math.max(0.02, hit.time_of_impact - 0.02) : length
  }
  dispose() {
    this.world.free()
  }
}
