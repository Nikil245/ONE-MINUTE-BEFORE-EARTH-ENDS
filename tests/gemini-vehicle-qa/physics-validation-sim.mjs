// Isolated Rapier 0.20.0 physics simulation suite validating all Phase 2.5 bug-fix
// recommendations and testing for side effects across curbs, stairs, slopes, jumps,
// elevated landings, boundaries, camera collision groups, and fall recovery.
// Runs purely in Node against @dimforge/rapier3d-compat without touching production code.
import RAPIER from '@dimforge/rapier3d-compat'
import { writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'

await RAPIER.init()

// Exact constants from src/config.ts and src/core/Physics.ts
const CFG = {
  walk: 1.8,
  speed: 3.8,
  sprint: 6.8,
  jump: 5.8,
  gravity: 17.5,
  step: 1 / 60,
  boom: 3.73,
  capsuleHalfHeight: 0.56,
  capsuleRadius: 0.32,
  capsuleCenterOffset: 0.88,
  controllerOffset: 0.02,
  autostepMaxHeight: 0.27,
  autostepMinWidth: 0.18,
  snapToGround: 0.24,
  normalNudge: 0.002,
  maxSlopeClimb: Math.PI / 4, // 45 deg
  minSlopeSlide: Math.PI / 3, // 60 deg
  cameraBallRadius: 0.17,
}

// Proposed 16-bit collision group bitmasks for Rapier InteractionGroups: (membership << 16) | filter
const GROUP = {
  WORLD: 1 << 0,          // Static geometry blocking player, camera, vehicles
  PLAYER_BARRIER: 1 << 1, // Invisible tall boundary extensions (blocks player, NOT camera)
  CAMERA_ONLY: 1 << 2,    // Optional camera-only blockers (e.g., fountain spray protection)
  PLAYER: 1 << 3,         // Player kinematic capsule
  VEHICLE: 1 << 4,        // Driveable vehicle rigid body
}
const groups = (membership, filter) => ((membership & 0xffff) << 16) | (filter & 0xffff)

function createSim({
  disableAirborneAutostep = false,
  useCollisionGroups = false,
  raiseWaterfrontBarrier = false,
  raiseFacilityGate = false,
  raiseFountainBarrier = false,
  sedanHeight = 1.22,
} = {}) {
  const world = new RAPIER.World({ x: 0, y: -CFG.gravity, z: 0 })
  world.timestep = CFG.step
  const cc = world.createCharacterController(CFG.controllerOffset)
  cc.setNormalNudgeFactor(CFG.normalNudge)
  cc.enableAutostep(CFG.autostepMaxHeight, CFG.autostepMinWidth, false)
  cc.enableSnapToGround(CFG.snapToGround)
  cc.setMaxSlopeClimbAngle(CFG.maxSlopeClimb)
  cc.setMinSlopeSlideAngle(CFG.minSlopeSlide)

  const playerBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
  const capsuleDesc = RAPIER.ColliderDesc.capsule(CFG.capsuleHalfHeight, CFG.capsuleRadius)
  if (useCollisionGroups) {
    capsuleDesc.setCollisionGroups(groups(GROUP.PLAYER, GROUP.WORLD | GROUP.PLAYER_BARRIER | GROUP.VEHICLE))
  }
  const capsule = world.createCollider(capsuleDesc, playerBody)
  const cameraShape = new RAPIER.Ball(CFG.cameraBallRadius)

  let feet = { x: 0, y: 0.02, z: 0 }
  let vertical = 0
  let grounded = false
  let speed = 0

  function addBox(x, y, z, w, h, d, { angle = 0, membership = GROUP.WORLD } = {}) {
    const desc = RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
      .setTranslation(x, y, z)
      .setRotation({ x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) })
    if (useCollisionGroups) {
      desc.setCollisionGroups(groups(membership, 0xffff))
    }
    return world.createCollider(desc)
  }

  function addSlope(x, y, z, w, thickness, length, pitchRad) {
    // Pitch around X axis so moving toward -Z climbs upward when pitchRad > 0
    const desc = RAPIER.ColliderDesc.cuboid(w / 2, thickness / 2, length / 2)
      .setTranslation(x, y, z)
      .setRotation({ x: Math.sin(pitchRad / 2), y: 0, z: 0, w: Math.cos(pitchRad / 2) })
    if (useCollisionGroups) {
      desc.setCollisionGroups(groups(GROUP.WORLD, 0xffff))
    }
    return world.createCollider(desc)
  }

  function place(x, y, z) {
    feet = { x, y, z }
    vertical = 0
    grounded = false
    speed = 0
    playerBody.setTranslation({ x, y: y + CFG.capsuleCenterOffset, z }, true)
    world.step()
    // Settle 2 ticks to establish grounded contact
    for (let i = 0; i < 2; i++) step(0, 0, false)
  }

  function step(vx, vz, jump = false) {
    if (disableAirborneAutostep) {
      if (grounded) cc.enableAutostep(CFG.autostepMaxHeight, CFG.autostepMinWidth, false)
      else cc.disableAutostep()
    }
    if (jump && grounded) vertical = CFG.jump
    vertical -= CFG.gravity * CFG.step

    const playerFilterGroups = useCollisionGroups
      ? groups(GROUP.PLAYER, GROUP.WORLD | GROUP.PLAYER_BARRIER | GROUP.VEHICLE)
      : undefined

    cc.computeColliderMovement(
      capsule,
      {
        x: vx * CFG.step,
        y: grounded && vertical < 0 ? -0.0002 : vertical * CFG.step,
        z: vz * CFG.step,
      },
      undefined,
      playerFilterGroups,
    )
    const move = cc.computedMovement()
    grounded = cc.computedGrounded()
    if (grounded && vertical < 0) vertical = 0
    speed = Math.hypot(move.x, move.z) / CFG.step
    feet = { x: feet.x + move.x, y: feet.y + move.y, z: feet.z + move.z }
    playerBody.setNextKinematicTranslation({ x: feet.x, y: feet.y + CFG.capsuleCenterOffset, z: feet.z })
    world.step()
    const fell = feet.y < -4
    return { feet: { ...feet }, grounded, speed, vertical, fell }
  }

  function cameraBoom(origin, dir) {
    const camFilterGroups = useCollisionGroups
      ? groups(0xffff, GROUP.WORLD | GROUP.CAMERA_ONLY | GROUP.VEHICLE)
      : undefined
    const hit = world.castShape(
      origin,
      { x: 0, y: 0, z: 0, w: 1 },
      dir,
      cameraShape,
      0.015,
      CFG.boom,
      true,
      undefined,
      camFilterGroups,
      capsule,
    )
    return hit ? Math.max(0.02, hit.time_of_impact - 0.02) : CFG.boom
  }

  function run(ticks, fn) {
    let maxY = -Infinity
    let minY = Infinity
    let groundedTicks = 0
    let ungroundedTicks = 0
    let fellAt = -1
    let last = null
    for (let i = 0; i < ticks; i++) {
      const { vx = 0, vz = 0, jump = false } = fn(i, last)
      last = step(vx, vz, jump)
      maxY = Math.max(maxY, last.feet.y)
      minY = Math.min(minY, last.feet.y)
      if (last.grounded) groundedTicks++
      else ungroundedTicks++
      if (last.fell && fellAt === -1) fellAt = i
    }
    return {
      end: [+(last.feet.x.toFixed(4)), +(last.feet.y.toFixed(4)), +(last.feet.z.toFixed(4))],
      maxY: +maxY.toFixed(4),
      minY: +minY.toFixed(4),
      grounded: last.grounded,
      groundedTicks,
      ungroundedTicks,
      endSpeed: +last.speed.toFixed(3),
      fellAt,
    }
  }

  function dispose() {
    world.free()
  }

  // Base flat road slab
  addBox(0, -1, 0, 300, 2, 300)

  return { world, addBox, addSlope, place, step, run, cameraBoom, dispose, opts: { raiseWaterfrontBarrier, raiseFacilityGate, sedanHeight } }
}

function runSuite(label, opts) {
  const out = { label, opts, scenarios: {} }

  // 1. Curb step-up (0 -> 0.15 m) at Walk, Jog, Sprint + Jump landing short of curb
  {
    const sim = createSim(opts)
    sim.addBox(0, 0.075, -10, 20, 0.15, 10) // sidewalk spans z=[-15, -5], top=0.15
    const walkCurb = (() => { sim.place(0, 0.02, -2); return sim.run(140, () => ({ vz: -CFG.walk })) })()
    const jogCurb = (() => { sim.place(0, 0.02, -2); return sim.run(80, () => ({ vz: -CFG.speed })) })()
    const sprintCurb = (() => { sim.place(0, 0.02, -2); return sim.run(60, () => ({ vz: -CFG.sprint })) })()
    // Jump while sprinting toward curb so player lands right near vertical curb face
    const jumpOntoCurb = (() => { sim.place(0, 0.02, -1.5); return sim.run(80, (i) => ({ vz: -CFG.sprint, jump: i === 5 })) })()
    // Step down off curb
    const stepDownCurb = (() => { sim.place(0, 0.17, -7); return sim.run(60, () => ({ vz: CFG.speed })) })()
    out.scenarios.curb = { walkCurb, jogCurb, sprintCurb, jumpOntoCurb, stepDownCurb }
    sim.dispose()
  }

  // 2. Small stairs: 5 steps of 0.18m rise x 0.32m tread, AND 5 steps of 0.24m rise x 0.30m tread (long top landing)
  {
    const sim = createSim(opts)
    for (let s = 0; s < 5; s++) {
      const h = (s + 1) * 0.18
      sim.addBox(-5, h / 2, -5 - s * 0.32 - 0.16, 4, h, 0.32)
    }
    sim.addBox(-5, 0.45, -16.6, 4, 0.9, 20) // long top landing at y=0.90 (z=-6.6..-26.6)
    const stairs18Walk = (() => { sim.place(-5, 0.02, -3.5); return sim.run(180, () => ({ vz: -CFG.walk })) })()
    const stairs18Sprint = (() => { sim.place(-5, 0.02, -3.5); return sim.run(70, () => ({ vz: -CFG.sprint })) })()
    const stairs18Down = (() => { sim.place(-5, 0.92, -7.2); return sim.run(100, () => ({ vz: CFG.speed })) })()

    for (let s = 0; s < 5; s++) {
      const h = (s + 1) * 0.24
      sim.addBox(5, h / 2, -5 - s * 0.30 - 0.15, 4, h, 0.30)
    }
    sim.addBox(5, 0.6, -16.5, 4, 1.2, 20) // long top landing at y=1.20 (z=-6.5..-26.5)
    const stairs24Jog = (() => { sim.place(5, 0.02, -3.5); return sim.run(110, () => ({ vz: -CFG.speed })) })()
    const stairs24Sprint = (() => { sim.place(5, 0.02, -3.5); return sim.run(70, () => ({ vz: -CFG.sprint })) })()
    out.scenarios.stairs = { stairs18Walk, stairs18Sprint, stairs18Down, stairs24Jog, stairs24Sprint }
    sim.dispose()
  }

  // 3. Elevated surface landings (0.60m, 0.85m, 0.95m, 1.15m, 1.35m platforms — stop once past z=-5.5)
  {
    const sim = createSim(opts)
    const platforms = {}
    for (const [idx, h] of [0.6, 0.85, 0.95, 1.15, 1.35].entries()) {
      const px = (idx - 2) * 8
      sim.addBox(px, h / 2, -9, 4, h, 10) // front edge at z = -4, deep 10m
      sim.place(px, 0.02, -2.0)
      platforms[`h_${h}`] = sim.run(75, (i, prev) => ({
        vz: prev && prev.feet.z < -5.5 ? 0 : -CFG.sprint,
        jump: i === 6,
      }))
    }
    out.scenarios.elevatedLandings = platforms
    sim.dispose()
  }

  // 4. Jumping next to a tall building wall (verify no wall sticking / phantom steps)
  {
    const sim = createSim(opts)
    sim.addBox(0, 5, -6, 10, 10, 4) // wall face at z = -4
    sim.place(0, 0.02, -3.0)
    const jumpIntoWall = sim.run(75, (i) => ({ vz: -CFG.sprint, jump: i === 5 }))
    const jumpAlongWall = (() => {
      sim.place(-2, 0.02, -3.65)
      return sim.run(75, (i) => ({ vx: CFG.sprint, vz: -1.0, jump: i === 5 }))
    })()
    out.scenarios.buildingJump = { jumpIntoWall, jumpAlongWall }
    sim.dispose()
  }

  // 5. Slopes: 15°, 30°, 42° (climbable <= 45°), and 52°, 65° (steep > 45°)
  {
    const sim = createSim(opts)
    const slopes = {}
    for (const [idx, deg] of [15, 30, 42, 52, 65].entries()) {
      const rad = (deg * Math.PI) / 180
      const sx = (idx - 2) * 12
      const len = 10
      const cy = (Math.sin(rad) * len) / 2 - 0.15
      sim.addSlope(sx, cy, -8, 6, 0.3, len, rad)
      // Approach from flat floor (z=-2) up the ramp toward -Z
      sim.place(sx, 0.02, -2.0)
      const upSprint = sim.run(120, () => ({ vz: -CFG.sprint }))
      // Also test walking DOWN a 30° and 42° slope
      let downSprint = null
      if (deg <= 42) {
        sim.place(sx, Math.sin(rad) * 6 + 0.1, -9)
        downSprint = sim.run(90, () => ({ vz: CFG.sprint }))
      }
      slopes[`deg_${deg}`] = { upSprint, downSprint }
    }
    out.scenarios.slopes = slopes
    sim.dispose()
  }

  // 6. Fountain basin (top 1.1355m on 0.15m park slab + optional PLAYER_BARRIER upper extension + camera boom check)
  {
    const sim = createSim(opts)
    sim.addBox(0, 0.075, 0, 40, 0.15, 40) // Park slab top 0.15
    sim.addBox(0, 0.599, 0, 2.765, 1.073, 6.707, { membership: GROUP.WORLD }) // Basin top 1.1355
    if (opts.raiseFountainBarrier) {
      // Invisible upper ring barrier (blocks player from sliding over rim, ignored by camera!)
      sim.addBox(0, 1.75, 0, 2.765, 1.3, 6.707, { membership: GROUP.PLAYER_BARRIER })
    }
    sim.place(0, 0.171, 5.2)
    const fountainJump = sim.run(80, (i) => ({ vz: -CFG.sprint, jump: i === 6 }))
    // Camera at spawn looking north (-Z) or standing north of fountain looking south across rim
    const camBoomAcrossRim = +sim.cameraBoom({ x: 0, y: 1.65, z: -4.2 }, { x: 0, y: 0.105, z: 0.994 }).toFixed(3)
    out.scenarios.fountain = { fountainJump, camBoomAcrossRim }
    sim.dispose()
  }

  // 7. Vehicles: Comet (1.24m) & Sedan (1.22m current vs 1.48m fixed) from road (0) & sidewalk (0.15)
  {
    const sim = createSim(opts)
    sim.addBox(0, 0.075, 3, 20, 0.15, 6) // Sidewalk ending at z=0
    sim.addBox(-5, 0.62, -2.0, 4.6, 1.24, 2.0) // Comet top 1.24 at z=[-3, -1]
    sim.addBox(5, opts.sedanHeight / 2, -2.0, 4.6, opts.sedanHeight, 2.0) // Sedan at z=[-3, -1]

    const cometFromRoad = (() => { sim.place(-5, 0.02, 0.5); return sim.run(60, (i) => ({ vz: -CFG.sprint, jump: i === 4 })) })()
    const cometFromCurb = (() => { sim.place(-5, 0.17, 0.5); return sim.run(60, (i) => ({ vz: -CFG.sprint, jump: i === 4 })) })()
    const sedanFromRoad = (() => { sim.place(5, 0.02, 0.5); return sim.run(60, (i) => ({ vz: -CFG.sprint, jump: i === 4 })) })()
    const sedanFromCurb = (() => { sim.place(5, 0.17, 0.5); return sim.run(60, (i) => ({ vz: -CFG.sprint, jump: i === 4 })) })()
    out.scenarios.vehicles = { cometFromRoad, cometFromCurb, sedanFromRoad, sedanFromCurb }
    sim.dispose()
  }

  // 8. Waterfront railing (1.345m current vs 1.345m visual + 2.8m PLAYER_BARRIER) + Bench-assisted jump + Camera boom!
  {
    const sim = createSim(opts)
    sim.addBox(0, 0.077, 143, 60, 0.158, 14) // Promenade top 0.156, ends at z=150
    // Visual railing collider (WORLD: top 1.345m)
    sim.addBox(0, 0.67, 149, 60, 1.35, 0.443, { membership: GROUP.WORLD })
    if (opts.raiseWaterfrontBarrier) {
      // Invisible upper extension (PLAYER_BARRIER only -> blocks player, ignored by camera!)
      sim.addBox(0, 2.15, 149, 60, 1.7, 0.443, { membership: GROUP.PLAYER_BARRIER })
    }
    // Waterfront bench at z=144.92 (top 1.029m)
    sim.addBox(10, 0.584, 144.92, 2.02, 0.89, 0.64, { membership: GROUP.WORLD })

    // 8a. Direct sprint + jump at railing
    sim.place(0, 0.176, 146.5)
    const directRailJump = sim.run(130, (i) => ({ vz: CFG.sprint, jump: i === 10 }))

    // 8b. Jump onto waterfront bench, then jump from bench toward railing!
    sim.place(10, 0.176, 143.2)
    const mountBench = sim.run(55, (i) => ({ vz: CFG.sprint, jump: i === 5 }))
    const jumpFromBenchToRail = sim.run(130, (i) => ({ vz: CFG.sprint, jump: i === 6 }))

    // 8c. Camera boom test: player stands near railing at z=147.8 facing North (-Z), camera looks from +Z over railing
    const camOrigin = { x: 0, y: 0.176 + 1.476, z: 147.8 } // y=1.652
    const camBack = { x: 0, y: Math.sin(0.105), z: Math.cos(0.105) } // pitching slightly down, boom rises over rail
    const boomOverRail = +sim.cameraBoom(camOrigin, camBack).toFixed(3)

    out.scenarios.waterfront = { directRailJump, mountBench, jumpFromBenchToRail, boomOverRail }
    sim.dispose()
  }

  // 9. Research / Military Security Gate (1.247m current vs 2.6m fixed) + Camera boom
  {
    const sim = createSim(opts)
    sim.addBox(0, 0.075, -40, 40, 0.15, 40) // Facility slab top 0.15
    if (opts.raiseFacilityGate) {
      sim.addBox(0, 0.642, -36, 9.02, 1.21, 0.24, { membership: GROUP.WORLD })
      sim.addBox(0, 1.92, -36, 9.02, 1.45, 0.24, { membership: GROUP.PLAYER_BARRIER })
    } else {
      sim.addBox(0, 0.642, -36, 9.02, 1.21, 0.24, { membership: GROUP.WORLD })
    }
    sim.place(0, 0.171, -33.5)
    const gateDirectJump = sim.run(90, (i) => ({ vz: -CFG.sprint, jump: i === 10 }))

    // Also test jumping from a parked car (1.24m) right next to the gate!
    sim.addBox(0, 0.62, -33.5, 4.6, 1.24, 2.0, { membership: GROUP.WORLD })
    sim.place(0, 1.26, -33.5)
    const gateFromCarRoofJump = sim.run(90, (i) => ({ vz: -CFG.sprint, jump: i === 4 }))

    const boomThroughGate = +sim.cameraBoom({ x: 0, y: 1.65, z: -34.8 }, { x: 0, y: 0.1, z: -0.995 }).toFixed(3)
    out.scenarios.facilityGate = { gateDirectJump, gateFromCarRoofJump, boomThroughGate }
    sim.dispose()
  }

  // 10. Fall recovery below Y = -4
  {
    const sim = createSim(opts)
    sim.place(0, 0.17, 152) // outside 300x300 slab (which ends at z=150)
    const fallToVoid = sim.run(90, () => ({ vz: CFG.sprint }))
    out.scenarios.fallRecovery = { fallToVoid }
    sim.dispose()
  }

  return out
}

const results = {
  rapierVersion: '0.20.0',
  note: 'Isolated Node Rapier simulation (not live browser gameplay). Compares baseline vs candidate fixes.',
  baseline: runSuite('Baseline (Current Production Physics.ts)', {
    disableAirborneAutostep: false,
    useCollisionGroups: false,
    raiseWaterfrontBarrier: false,
    raiseFacilityGate: false,
    sedanHeight: 1.22,
  }),
  airborneAutostepOnly: runSuite('Candidate A: Disable Airborne Autostep ONLY', {
    disableAirborneAutostep: true,
    useCollisionGroups: false,
    raiseWaterfrontBarrier: false,
    raiseFacilityGate: false,
    sedanHeight: 1.48,
  }),
  fullRecommended: runSuite('Candidate B: Disable Airborne Autostep + CollisionGroups + Player-Only Barriers (Waterfront/Gate/Fountain) + Sedan 1.48m', {
    disableAirborneAutostep: true,
    useCollisionGroups: true,
    raiseWaterfrontBarrier: true,
    raiseFacilityGate: true,
    raiseFountainBarrier: true,
    sedanHeight: 1.48,
  }),
}

console.log(JSON.stringify(results, null, 2))
if (process.env.OUT_JSON) {
  await mkdir(dirname(process.env.OUT_JSON), { recursive: true })
  await writeFile(process.env.OUT_JSON, JSON.stringify(results, null, 2) + '\n', 'utf8')
}
