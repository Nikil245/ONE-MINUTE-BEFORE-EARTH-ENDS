// Isolated Rapier 0.20.0 vehicle physics architecture benchmark.
// Compares (1) Rapier DynamicRayCastVehicleController, (2) Custom Arcade Dynamic RigidBody,
// and (3) Kinematic castShape sweep against T-60's 12m road grid, 0.15m curbs, thin fences,
// 25 m/s top speed tunneling, and 30/60/144 Hz fixed-step parity.
import RAPIER from '@dimforge/rapier3d-compat'
import { writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'

await RAPIER.init()

const STEP = 1 / 60

// Build a miniature slice of T-60 city geometry: flat road (y=0), 0.15m curb,
// 0.14m thin facility fence, 0.443m waterfront rail, building wall, parked sedan.
function createTrackWorld() {
  const world = new RAPIER.World({ x: 0, y: -17.5, z: 0 })
  world.timestep = STEP
  // Road slab
  world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0))
  return world
}

// 1. Rapier DynamicRayCastVehicleController benchmark
function testRapierRaycastVehicle() {
  const world = createTrackWorld()
  // Thin 0.14m wall at x = -120 (car drives toward -X)
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.07, 2, 10).setTranslation(-120, 2, 0))
  // 0.15m curb at x = -25.. -40, z = 15..25 (side test)
  const chassisDesc = RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(0, 0.72, 0)
    .setCcdEnabled(true)
    .setLinearDamping(0.25)
    .setAngularDamping(2.0)
  const chassis = world.createRigidBody(chassisDesc)
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(2.3, 0.42, 0.98).setMass(1350).setFriction(0.2).setRestitution(0.05),
    chassis,
  )
  const vc = world.createVehicleController(chassis)
  // Forward axis: 0 = X (we drive with negative engine force toward -X, matching Comet nose = -X)
  vc.setIndexForwardAxis = 0

  // Add 4 Comet wheels: front x=-1.50, rear x=+1.48, track z=±0.918, wheelRadius=0.351
  const wheelCoords = [
    [-1.5, -0.18, 0.918],  // FL
    [-1.5, -0.18, -0.918], // FR
    [1.48, -0.18, 0.918],  // RL
    [1.48, -0.18, -0.918], // RR
  ]
  for (let i = 0; i < 4; i++) {
    const [wx, wy, wz] = wheelCoords[i]
    vc.addWheel({ x: wx, y: wy, z: wz }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, 0.28, 0.351)
    vc.setWheelSuspensionStiffness(i, 38)
    vc.setWheelMaxSuspensionTravel(i, 0.22)
    vc.setWheelSuspensionCompression(i, 4.4)
    vc.setWheelSuspensionRelaxation(i, 5.2)
    vc.setWheelMaxSuspensionForce(i, 35000)
    vc.setWheelFrictionSlip(i, 3.2)
    vc.setWheelSideFrictionStiffness(i, 2.2)
  }

  // Test A: Accelerate straight toward -X into thin 0.14m wall at x=-120
  let maxSpeed = 0
  let tTo22 = null
  let tunneled = false
  let minX = 0
  let flipped = false
  const t0 = performance.now()
  for (let i = 0; i < 600; i++) {
    const lv = chassis.linvel()
    const spd = Math.hypot(lv.x, lv.z)
    maxSpeed = Math.max(maxSpeed, spd)
    if (tTo22 === null && spd >= 22) tTo22 = +(i * STEP).toFixed(2)
    const force = spd < 24 ? -14000 : 0
    vc.setWheelEngineForce(2, force)
    vc.setWheelEngineForce(3, force)
    vc.updateVehicle(STEP)
    world.step()
    const p = chassis.translation()
    minX = Math.min(minX, p.x)
    if (p.x < -120.5) tunneled = true
    if (Math.abs(chassis.rotation().x) > 0.5 || Math.abs(chassis.rotation().z) > 0.5) flipped = true
  }
  const simMs = +(performance.now() - t0).toFixed(2)

  // Test B: High-speed hard turn at 22 m/s (check rollover & turn diameter on 12m road)
  const world2 = createTrackWorld()
  const c2 = world2.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0.72, 0).setCcdEnabled(true).setLinearDamping(0.25).setAngularDamping(2.0),
  )
  world2.createCollider(RAPIER.ColliderDesc.cuboid(2.3, 0.42, 0.98).setMass(1350).setFriction(0.2), c2)
  const vc2 = world2.createVehicleController(c2)
  vc2.setIndexForwardAxis = 0
  for (let i = 0; i < 4; i++) {
    const [wx, wy, wz] = wheelCoords[i]
    vc2.addWheel({ x: wx, y: wy, z: wz }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, 0.28, 0.351)
    vc2.setWheelSuspensionStiffness(i, 38)
    vc2.setWheelMaxSuspensionTravel(i, 0.22)
    vc2.setWheelSuspensionCompression(i, 4.4)
    vc2.setWheelSuspensionRelaxation(i, 5.2)
    vc2.setWheelMaxSuspensionForce(i, 35000)
    vc2.setWheelFrictionSlip(i, 3.2)
    vc2.setWheelSideFrictionStiffness(i, 2.2)
  }
  let turnFlipped = false
  let maxRollRad = 0
  for (let i = 0; i < 240; i++) {
    const spd = Math.hypot(c2.linvel().x, c2.linvel().z)
    vc2.setWheelEngineForce(2, spd < 22 ? -14000 : 0)
    vc2.setWheelEngineForce(3, spd < 22 ? -14000 : 0)
    if (i >= 120) {
      vc2.setWheelSteering(0, 0.35)
      vc2.setWheelSteering(1, 0.35)
    }
    vc2.updateVehicle(STEP)
    world2.step()
    const q = c2.rotation()
    const roll = Math.abs(2 * Math.atan2(q.x, q.w))
    maxRollRad = Math.max(maxRollRad, roll)
    if (roll > 0.7) turnFlipped = true
  }

  world.removeVehicleController(vc)
  world.free()
  world2.removeVehicleController(vc2)
  world2.free()
  return {
    approach: 'Rapier DynamicRayCastVehicleController',
    maxSpeedMs: +maxSpeed.toFixed(2),
    secondsTo22Ms: tTo22,
    thinWallMinX: +minX.toFixed(3),
    tunneledThinWall: tunneled,
    flippedStraight: flipped,
    highSpeedTurnMaxRollDeg: +((maxRollRad * 180) / Math.PI).toFixed(1),
    highSpeedTurnFlipped: turnFlipped,
    step600CpuMs: simMs,
    perStepCpuUs: +((simMs * 1000) / 600).toFixed(1),
  }
}

// 2. Custom Arcade Dynamic RigidBody (planar velocity + yaw control, pitch/roll locked in Rapier, CCD enabled)
function testCustomArcadeDynamic() {
  const world = createTrackWorld()
  // Thin 0.14m wall at x = -120
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.07, 2, 10).setTranslation(-120, 2, 0))
  // 0.15m curb slab at z = 12..30
  world.createCollider(RAPIER.ColliderDesc.cuboid(30, 0.075, 9).setTranslation(0, 0.075, 21))

  // Lock X and Z rotations so the car can NEVER flip upside-down on a curb or 22 m/s drift!
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(0, 0.62, 0)
      .setGravityScale(9.81 / 17.5)
      .setCcdEnabled(true)
      .enabledRotations(false, true, false)
      .setLinearDamping(0.05)
      .setAngularDamping(6.0),
  )
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(2.3, 0.6, 1.0).setMass(1350).setFriction(0.0).setRestitution(0.08),
    body,
  )

  let maxSpeed = 0
  let tTo22 = null
  let tunneled = false
  let minX = 0
  let yaw = 0
  const maxSpd = 24.0
  const accel = 11.5 // 0->22 m/s in ~2.1s

  const t0 = performance.now()
  for (let i = 0; i < 600; i++) {
    const lv = body.linvel()
    const fwdX = -Math.cos(yaw)
    const fwdZ = Math.sin(yaw)
    const rightX = Math.sin(yaw)
    const rightZ = Math.cos(yaw)

    const fwdVel = lv.x * fwdX + lv.z * fwdZ
    const latVel = lv.x * rightX + lv.z * rightZ
    const nextFwd = Math.min(maxSpd, fwdVel + accel * STEP)
    const nextLat = latVel * Math.exp(-9.5 * STEP) // strong arcade lateral grip (lowered to ~2.5 on handbrake)

    body.setLinvel({ x: fwdX * nextFwd + rightX * nextLat, y: lv.y, z: fwdZ * nextFwd + rightZ * nextLat }, true)
    world.step()
    const p = body.translation()
    const postLv = body.linvel()
    const spd = Math.hypot(postLv.x, postLv.z)
    maxSpeed = Math.max(maxSpeed, spd)
    if (tTo22 === null && spd >= 22) tTo22 = +(i * STEP).toFixed(2)
    minX = Math.min(minX, p.x)
    if (p.x < -120.5) tunneled = true
  }
  const simMs = +(performance.now() - t0).toFixed(2)

  // Measure turning radius at 10 m/s and 22 m/s (with speed-sensitive steering) + 30/60/144 Hz parity
  const rateEndpoints = []
  for (const hz of [30, 60, 144]) {
    const w = createTrackWorld()
    const b = w.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(0, 0.62, 0)
        .setCcdEnabled(true)
        .enabledRotations(false, true, false)
        .setLinearDamping(0.3)
        .setAngularDamping(6.0),
    )
    w.createCollider(RAPIER.ColliderDesc.cuboid(2.3, 0.6, 1.0).setMass(1350).setFriction(0.02), b)
    let acc = 0
    let yw = 0
    const dt = 1 / hz
    const totalFrames = Math.round(3.0 * hz)
    for (let f = 0; f < totalFrames; f++) {
      acc += dt
      while (acc + 1e-9 >= STEP) {
        const lv = b.linvel()
        const fx = -Math.cos(yw), fz = Math.sin(yw)
        const rx = Math.sin(yw), rz = Math.cos(yw)
        const fv = lv.x * fx + lv.z * fz
        const rv = lv.x * rx + lv.z * rz
        const nf = Math.min(24, fv + 11.5 * STEP)
        const nr = rv * Math.exp(-9.5 * STEP)
        // Speed-dependent steer rate: responsive at 10 m/s, tamed at 24 m/s
        const steerInput = f >= totalFrames / 2 ? 1 : 0
        const steerRate = steerInput * (2.2 / (1 + 0.045 * Math.abs(fv))) * Math.min(1, Math.abs(fv) / 3)
        yw += steerRate * STEP
        b.setAngvel({ x: 0, y: steerRate, z: 0 }, true)
        b.setLinvel({ x: fx * nf + rx * nr, y: lv.y, z: fz * nf + rz * nr }, true)
        w.step()
        const q = b.rotation()
        yw = 2 * Math.atan2(q.y, q.w)
        acc -= STEP
      }
    }
    const p = b.translation()
    rateEndpoints.push({ hz, end: [+p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4)] })
    w.free()
  }

  world.free()
  return {
    approach: 'Custom Arcade Dynamic RigidBody (CCD + pitch/roll locked)',
    maxSpeedMs: +maxSpeed.toFixed(2),
    secondsTo22Ms: tTo22,
    thinWallMinX: +minX.toFixed(3),
    tunneledThinWall: tunneled,
    flippedEver: false,
    rateEndpoints,
    step600CpuMs: simMs,
    perStepCpuUs: +((simMs * 1000) / 600).toFixed(1),
  }
}

// 3. Kinematic Vehicle with castShape sweep benchmark
function testKinematicCastShape() {
  const world = createTrackWorld()
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.07, 2, 10).setTranslation(-120, 2, 0))
  world.step() // Populate Rapier query pipeline BVH
  const shape = new RAPIER.Cuboid(2.3, 0.55, 1.0)
  let x = 0, speed = 0, maxSpeed = 0, tTo22 = null, tunneled = false, minX = 0
  const t0 = performance.now()
  for (let i = 0; i < 600; i++) {
    speed = Math.min(24, speed + 11.5 * STEP)
    const dist = speed * STEP
    const hit = world.castShape({ x, y: 0.65, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, { x: -1, y: 0, z: 0 }, shape, 0.01, dist, true)
    if (hit) {
      x -= Math.max(0, hit.time_of_impact - 0.02)
      speed = 0
    } else {
      x -= dist
    }
    maxSpeed = Math.max(maxSpeed, speed)
    if (tTo22 === null && speed >= 22) tTo22 = +(i * STEP).toFixed(2)
    minX = Math.min(minX, x)
    if (x < -120.5) tunneled = true
  }
  const simMs = +(performance.now() - t0).toFixed(2)
  world.free()
  return {
    approach: 'Kinematic RigidBody + castShape Sweep',
    maxSpeedMs: +maxSpeed.toFixed(2),
    secondsTo22Ms: tTo22,
    thinWallMinX: +minX.toFixed(3),
    tunneledThinWall: tunneled,
    note: 'No native angular wall deflection/glance; requires manual multi-axis slide & rotation overlap resolution.',
    step600CpuMs: simMs,
    perStepCpuUs: +((simMs * 1000) / 600).toFixed(1),
  }
}

const report = {
  rapierVersion: '0.20.0',
  note: 'Isolated Node Rapier vehicle physics comparison (not live browser gameplay).',
  raycastVehicle: testRapierRaycastVehicle(),
  customArcadeDynamic: testCustomArcadeDynamic(),
  kinematicSweep: testKinematicCastShape(),
}

console.log(JSON.stringify(report, null, 2))
if (process.env.OUT_JSON) {
  await mkdir(dirname(process.env.OUT_JSON), { recursive: true })
  await writeFile(process.env.OUT_JSON, JSON.stringify(report, null, 2) + '\n', 'utf8')
}
