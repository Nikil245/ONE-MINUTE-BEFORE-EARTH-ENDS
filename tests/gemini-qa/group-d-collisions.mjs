// TEST GROUP D — Collisions, world boundaries, sprint clipping, jumping onto obstacles/vehicles, stuck probes.
import assert from 'node:assert/strict'
import {
  DEFAULT_URL,
  launchBrowser,
  createSession,
  getEnvironmentInfo,
  enterCityAndSkipIntro,
  createSuite,
  writeJsonReport,
} from './harness.mjs'

export async function runGroupD({ url = DEFAULT_URL } = {}) {
  const suite = createSuite('Group D: Collisions & Boundaries')
  const browser = await launchBrowser()
  let envInfo = null

  try {
    const { page, telemetry } = await createSession(browser)
    await enterCityAndSkipIntro(page, url)
    envInfo = await getEnvironmentInfo(page)

    // Inject deterministic helper utilities on the test page only (never modifying app source)
    await page.evaluate(() => {
      window.__qa = {
        place(x, z, groundY = 0.15) {
          const { control: c, physics: p } = window.review
          window.review.pause(true)
          c.reset()
          p.feet.set(x, groundY + 0.021, z)
          p.previous.copy(p.feet)
          p.player.setTranslation({ x, y: p.feet.y + 0.88, z }, true)
          p.world.step()
          c.focus.set(x, p.feet.y + 1.476, z)
          c.update(1 / 60, 0)
        },
        drive(codes, ticks, { jumpAt = [] } = {}) {
          const { control: c, physics: p } = window.review
          c.keys.clear()
          for (const k of codes) c.keys.add(k)
          let maxY = p.feet.y
          let minY = p.feet.y
          let resetDetected = false
          const jumpSet = new Set(jumpAt)
          for (let i = 0; i < ticks; i++) {
            const prevZ = p.feet.z
            const prevX = p.feet.x
            if (jumpSet.has(i)) c.jump = true
            c.update(1 / 60, i / 60)
            maxY = Math.max(maxY, p.feet.y)
            minY = Math.min(minY, p.feet.y)
            if (Math.hypot(p.feet.x - prevX, p.feet.z - prevZ) > 5) resetDetected = true
          }
          c.keys.clear()
          return {
            end: p.feet.toArray().map((n) => +n.toFixed(4)),
            grounded: p.grounded,
            speed: +p.speed.toFixed(3),
            maxY: +maxY.toFixed(4),
            minY: +minY.toFixed(4),
            resetDetected,
          }
        },
      }
    })

    await suite.test('D1', 'Fountain basin blocks walk/sprint from all sides and tests jump-on-rim behavior', async () => {
      const res = await page.evaluate(() => {
        const qa = window.__qa
        qa.place(0, 6.9, 0.15)
        const southSprint = qa.drive(['ShiftLeft', 'KeyW'], 120)
        qa.place(0, -6.9, 0.15)
        const northSprint = qa.drive(['ShiftLeft', 'KeyS'], 120)
        qa.place(6.9, 0, 0.15)
        const eastSprint = qa.drive(['ShiftLeft', 'KeyA'], 120)
        qa.place(-6.9, 0, 0.15)
        const westSprint = qa.drive(['ShiftLeft', 'KeyD'], 120)

        // Probe: Can player jump up onto the octagonal fountain basin (top y ≈ 1.135m)?
        qa.place(0, 5.4, 0.15)
        const jumpOnFountain = qa.drive(['ShiftLeft', 'KeyW'], 120, { jumpAt: [12] })
        // If mounted, can player walk back off cleanly?
        const dismount = qa.drive(['KeyS'], 90)
        return { southSprint, northSprint, eastSprint, westSprint, jumpOnFountain, dismount }
      })

      assert.ok(res.southSprint.end[2] > 3.5, `Passed into fountain from south: Z=${res.southSprint.end[2]}`)
      assert.ok(res.northSprint.end[2] < -3.5, `Passed into fountain from north: Z=${res.northSprint.end[2]}`)
      assert.ok(res.eastSprint.end[0] > 3.5, `Passed into fountain from east: X=${res.eastSprint.end[0]}`)
      assert.ok(res.westSprint.end[0] < -3.5, `Passed into fountain from west: X=${res.westSprint.end[0]}`)
      // Record whether player could mount the fountain rim (investigative assertion: should not stand inside water basin!)
      assert.ok(
        res.jumpOnFountain.end[1] < 0.5,
        `Player jumped onto fountain basin/water rim (Y=${res.jumpOnFountain.end[1]}, Z=${res.jumpOnFountain.end[2]})`,
      )
      return res
    })

    await suite.test('D2', 'Benches, trees, pines, palms, lanterns, streetlamps, traffic poles, hydrants, and bins collide', async () => {
      const res = await page.evaluate(() => {
        const qa = window.__qa
        // Park bench at (3.95, 6.18), rotated by PI+0.567 -> approach perpendicular to its face
        const benchStartX = 3.95 - 2.0 * Math.sin(0.567)
        const benchStartZ = 6.18 - 2.0 * Math.cos(0.567)
        qa.place(benchStartX, benchStartZ, 0.15)
        const yawToBench = Math.atan2(-(3.95 - benchStartX), -(6.18 - benchStartZ))
        window.review.control.yaw = yawToBench
        window.review.control.desired.x = yawToBench
        const benchSprint = qa.drive(['ShiftLeft', 'KeyW'], 70)
        const benchCenterDist = +Math.hypot(benchSprint.end[0] - 3.95, benchSprint.end[2] - 6.18).toFixed(3)
        // Park tree at (6.56, 12.39)
        qa.place(6.56, 10.0, 0.15)
        const treeSprint = qa.drive(['ShiftLeft', 'KeyS'], 70)
        // Park pine at (11.22, 14.98)
        qa.place(11.22, 12.5, 0.15)
        const pineSprint = qa.drive(['ShiftLeft', 'KeyS'], 70)
        // Park lantern at (2.329, 7.836)
        qa.place(2.329, 5.8, 0.15)
        const lanternSprint = qa.drive(['ShiftLeft', 'KeyS'], 70)
        // Streetlamp on Bridge Ave at (6.8, -117) -> z = -130 + 13 = -117
        qa.place(6.8, -115.0, 0.15)
        const streetLampSprint = qa.drive(['ShiftLeft', 'KeyW'], 70)
        // Traffic light pole at (-7, -33) -> Bridge Ave z = -26, local (-7, z-7) = (-7, -33)
        qa.place(-7.0, -31.0, 0.15)
        const trafficPoleSprint = qa.drive(['ShiftLeft', 'KeyW'], 70)
        // Park bin at (2.96, 18.051)
        qa.place(2.96, 16.2, 0.15)
        const binSprint = qa.drive(['ShiftLeft', 'KeyS'], 70)
        // Waterfront palm at (18 - 5.8 = 12.2, 139.22)
        qa.place(12.2, 137.0, 0.15)
        const palmSprint = qa.drive(['ShiftLeft', 'KeyS'], 70)

        return {
          benchSprint,
          benchCenterDist,
          treeSprint,
          pineSprint,
          lanternSprint,
          streetLampSprint,
          trafficPoleSprint,
          binSprint,
          palmSprint,
        }
      })

      assert.ok(res.benchCenterDist > 0.6 && res.benchCenterDist < 0.85, `Bench perpendicular clearance anomaly: ${res.benchCenterDist} m`)
      assert.ok(res.treeSprint.end[2] < 12.2, `Walked through park tree: ${JSON.stringify(res.treeSprint.end)}`)
      assert.ok(res.pineSprint.end[2] < 14.7, `Walked through pine: ${JSON.stringify(res.pineSprint.end)}`)
      assert.ok(res.lanternSprint.end[2] < 7.6, `Walked through park lantern: ${JSON.stringify(res.lanternSprint.end)}`)
      assert.ok(res.streetLampSprint.end[2] > -116.8, `Walked through streetlamp: ${JSON.stringify(res.streetLampSprint.end)}`)
      assert.ok(res.trafficPoleSprint.end[2] > -32.8, `Walked through traffic pole: ${JSON.stringify(res.trafficPoleSprint.end)}`)
      assert.ok(res.binSprint.end[2] < 17.8, `Walked through bin: ${JSON.stringify(res.binSprint.end)}`)
      assert.ok(res.palmSprint.end[2] < 139.0, `Walked through waterfront palm: ${JSON.stringify(res.palmSprint.end)}`)
      return res
    })

    await suite.test('D3', 'Buildings, shop planters, and residential houses collide (and check porch/fence colliders)', async () => {
      const res = await page.evaluate(() => {
        const qa = window.__qa
        // Downtown hero building east side: x=13, z=-41.85, w=8.48, d=12.8 -> west face collider at 13 - (8.48+0.37)/2 = 8.575
        qa.place(6.0, -41.85, 0)
        const downtownWall = qa.drive(['ShiftLeft', 'KeyD'], 90)
        // Residential house at x=104 + 8.67 = 112.67, z=52 + 8.87 = 60.87 (facing +Z, yaw=0)
        // Fence at local z = +7.32 -> world z = 68.19; porch pillar at local (±1.328, 4.864) -> world (112.67 ± 1.328, 65.734)
        // Front wall at local z = -0.99 + 4.92 = 3.93 -> world z = 64.80
        qa.place(112.67, 67.5, 0.15) // walk straight into house entrance gap between fences
        const houseWall = qa.drive(['ShiftLeft', 'KeyW'], 90)
        qa.place(112.67 + 1.328, 67.5, 0.15) // walk straight at porch column (114.0, 65.734)
        const porchColumn = qa.drive(['KeyW'], 60)
        qa.place(112.67 + 3.0, 70.0, 0.15) // walk straight into residential fence (z = 68.19)
        const houseFenceWalk = qa.drive(['ShiftLeft', 'KeyW'], 80)
        qa.place(112.67 + 3.0, 70.0, 0.15) // jump over residential fence (top y = 1.154m)
        const houseFenceJump = qa.drive(['ShiftLeft', 'KeyW'], 80, { jumpAt: [12] })
        return { downtownWall, houseWall, porchColumn, houseFenceWalk, houseFenceJump }
      })

      assert.ok(res.downtownWall.end[0] > 7.8 && res.downtownWall.end[0] < 8.5, `Downtown building collision anomaly: X=${res.downtownWall.end[0]}`)
      assert.ok(res.houseWall.end[2] > 64.9, `Walked into residential house body: Z=${res.houseWall.end[2]}`)
      assert.ok(res.houseFenceWalk.end[2] > 68.3, `Walked through residential fence: Z=${res.houseFenceWalk.end[2]}`)
      assert.ok(
        res.porchColumn.end[2] > 65.85,
        `Walked straight through residential front porch column (at Z=65.734) until house wall (Z=${res.porchColumn.end[2]})`,
      )
      return res
    })

    await suite.test('D4', 'Red sports car (Comet) and parked sedans block sprint & test jump-onto-vehicle behavior', async () => {
      const res = await page.evaluate(() => {
        const qa = window.__qa
        // Comet coupe at (0, -21.62), yaw=0.025, box 4.6 x 1.255 x 2 -> Z spans roughly -22.62..-20.62, X spans -2.3..2.3
        qa.place(0, -18.5, 0)
        const cometDriverSide = qa.drive(['ShiftLeft', 'KeyW'], 90)
        qa.place(0, -24.8, 0)
        const cometPassSide = qa.drive(['ShiftLeft', 'KeyS'], 90)
        qa.place(-4.5, -21.62, 0)
        const cometNose = qa.drive(['ShiftLeft', 'KeyD'], 90)
        qa.place(4.5, -21.62, 0)
        const cometTail = qa.drive(['ShiftLeft', 'KeyA'], 90)

        // Preserve the original curb-side start and check the entire jump through landing.
        qa.place(0, -19.0, 0)
        const cometJumpRoad = qa.drive(['ShiftLeft', 'KeyW'], 70, { jumpAt: [10] })
        const cometDismount = qa.drive(['KeyS'], 90)

        // Parked sedan on Bridge Ave: z = -78 + 19 = -59, x = 4.68 (roof and collider top 1.482m)
        qa.place(2.0, -59, 0)
        const sedanSprint = qa.drive(['ShiftLeft', 'KeyD'], 90)
        // Attempt jump onto parked sedan from road (y=0)
        qa.place(2.0, -59, 0)
        const sedanJumpRoad = qa.drive(['ShiftLeft', 'KeyD'], 70, { jumpAt: [10] })
        const sedanDismount = qa.drive(['KeyA'], 90)

        return {
          cometDriverSide,
          cometPassSide,
          cometNose,
          cometTail,
          cometJumpRoad,
          cometDismount,
          sedanSprint,
          sedanJumpRoad,
          sedanDismount,
        }
      })

      assert.ok(res.cometDriverSide.end[2] > -20.5 && res.cometDriverSide.end[2] < -20.1, `Comet driver-side clip: ${res.cometDriverSide.end[2]}`)
      assert.ok(res.cometPassSide.end[2] < -22.7 && res.cometPassSide.end[2] > -23.1, `Comet passenger-side clip: ${res.cometPassSide.end[2]}`)
      assert.ok(res.cometNose.end[0] < -2.45, `Comet nose clip: ${res.cometNose.end[0]}`)
      assert.ok(res.cometTail.end[0] > 2.45, `Comet tail clip: ${res.cometTail.end[0]}`)
      assert.ok(res.sedanSprint.end[0] < 3.6, `Parked sedan clip: ${res.sedanSprint.end[0]}`)
      // Verify player never gets stuck after jumping onto either vehicle
      assert.ok(res.cometDismount.end[1] < 0.2 && res.cometDismount.grounded, `Stuck after Comet jump: ${JSON.stringify(res.cometDismount)}`)
      assert.ok(res.sedanDismount.end[1] < 0.2 && res.sedanDismount.grounded, `Stuck after Sedan jump: ${JSON.stringify(res.sedanDismount)}`)
      // Tick 45 is only 27 ticks after takeoff. Verify peak, side clearance and actual landing.
      for (const jump of [res.cometJumpRoad, res.sedanJumpRoad]) {
        assert.ok(jump.maxY > 0.8 && jump.maxY < 1.15, JSON.stringify(jump))
        assert.ok(jump.grounded && jump.end[1] < 0.2 && !jump.resetDetected, JSON.stringify(jump))
      }
      assert.ok(res.sedanJumpRoad.end[0] < 3.6 && res.cometJumpRoad.end[2] > -20.5)
      return res
    })

    await suite.test('D5', 'Park boundaries, corners, and road-to-pavement curb transitions behave cleanly', async () => {
      const res = await page.evaluate(() => {
        const qa = window.__qa
        // Park stone wall at z=17.39, x=4
        qa.place(4.0, 15.0, 0.15)
        const parkWall = qa.drive(['ShiftLeft', 'KeyS'], 90)
        // Park hedge row at z=16.94, x=10.58
        qa.place(10.58, 14.5, 0.15)
        const parkHedgeWalk = qa.drive(['ShiftLeft', 'KeyS'], 90)
        // Park hedge row height is only 0.54 (top y=0.722m) - can player jump right over it?
        qa.place(10.58, 14.5, 0.15)
        const parkHedgeJump = qa.drive(['ShiftLeft', 'KeyS'], 90, { jumpAt: [10] })
        // Park diagonal corner gap probe around x=16.5, z=16.5 heading SE
        qa.place(14.5, 14.5, 0.15)
        const parkCornerSE = qa.drive(['ShiftLeft', 'KeyS', 'KeyD'], 90)

        // Curb step-up from road (y=0, z=-20.5, x=5.5) onto north park sidewalk (z=-20..+20, y=0.15)
        qa.place(8.0, -24.0, 0) // on Park North road (z=-26..-20 is road)
        const curbUpSprint = qa.drive(['ShiftLeft', 'KeyS'], 90) // crosses z=-20 curb up onto park
        // Step down from park sidewalk onto road
        qa.place(8.0, -18.5, 0.15)
        const curbDownJog = qa.drive(['KeyW'], 60)

        // Grass bed visual vs collider check in Central Park: grass visual top is y=0.165, floor collider y=0.15
        qa.place(6.0, 10.0, 0.15)
        const grassFeetY = window.review.physics.feet.y

        // South Park main pedestrian exit gate centerline (x=0, z=18 -> z=23)
        qa.place(0, 18.0, 0.15)
        const southParkExit = qa.drive(['KeyS'], 90)

        return {
          parkWall,
          parkHedgeWalk,
          parkHedgeJump,
          parkCornerSE,
          curbUpSprint,
          curbDownJog,
          grassFeetY: +grassFeetY.toFixed(4),
          southParkExit,
        }
      })

      assert.ok(res.parkWall.end[2] < 17.0, `Walked through park stone wall: Z=${res.parkWall.end[2]}`)
      assert.ok(res.parkHedgeWalk.end[2] < 16.4, `Walked through park hedge: Z=${res.parkHedgeWalk.end[2]}`)
      assert.ok(res.curbUpSprint.end[1] > 0.15 && res.curbUpSprint.end[2] > -18, `Failed to step up curb: ${JSON.stringify(res.curbUpSprint)}`)
      assert.ok(res.curbDownJog.end[1] < 0.05 && res.curbDownJog.grounded, `Curb step-down failed: ${JSON.stringify(res.curbDownJog)}`)
      assert.ok(
        res.southParkExit.end[2] > 22.0,
        `Central Park south pedestrian exit centerline blocked at Z=${res.southParkExit.end[2]} by parked sedan at (2.095, 21.31)`,
      )
      return res
    })

    await suite.test('D6', 'Secured facilities (Meridian Research & Coastal Defense) perimeter and gate security check', async () => {
      const res = await page.evaluate(() => {
        const qa = window.__qa
        // Meridian Research at (104, -52): gate bar at world (104, -36), top y = 0.642 + 0.605 = 1.247m
        // Fence at world x=104-16=88, z=-52 (height 2.6m)
        qa.place(104, -33.5, 0.15)
        const researchGateWalk = qa.drive(['ShiftLeft', 'KeyW'], 90)
        // Jump attempt at restricted gate barrier!
        qa.place(104, -33.5, 0.15)
        const researchGateJump = qa.drive(['ShiftLeft', 'KeyW'], 110, { jumpAt: [14] })
        // Sprint diagonally into thin 0.14m security fence at x=88, z=-52
        qa.place(85.5, -52, 0.15)
        const researchFenceSprint = qa.drive(['ShiftLeft', 'KeyD'], 90)

        // Coastal Defense at (-104, -52): gate bar at world (-104, -36)
        qa.place(-104, -33.5, 0.15)
        const militaryGateWalk = qa.drive(['ShiftLeft', 'KeyW'], 90)
        qa.place(-104, -33.5, 0.15)
        const militaryGateJump = qa.drive(['ShiftLeft', 'KeyW'], 110, { jumpAt: [14] })

        return {
          researchGateWalk,
          researchGateJump,
          researchFenceSprint,
          militaryGateWalk,
          militaryGateJump,
        }
      })

      assert.ok(res.researchGateWalk.end[2] > -35.8, `Walked through Meridian gate: Z=${res.researchGateWalk.end[2]}`)
      assert.ok(res.researchFenceSprint.end[0] < 87.8, `Clipped through thin facility fence: X=${res.researchFenceSprint.end[0]}`)
      assert.ok(res.militaryGateWalk.end[2] > -35.8, `Walked through Military gate: Z=${res.militaryGateWalk.end[2]}`)
      // Check whether jumping allows breaching the locked gates!
      assert.ok(
        res.researchGateJump.end[2] > -35.8,
        `Player vaulted over Meridian Research restricted gate barrier into compound! (Z=${res.researchGateJump.end[2]})`,
      )
      assert.ok(
        res.militaryGateJump.end[2] > -35.8,
        `Player vaulted over Coastal Defense military gate barrier into compound! (Z=${res.militaryGateJump.end[2]})`,
      )
      return res
    })

    await suite.test('D7', 'Waterfront boundaries, bridge rails, road closure, and out-of-bounds escape probes', async () => {
      const res = await page.evaluate(() => {
        const qa = window.__qa
        // 1. Direct sprint into South, East, West, North waterfront railings (|coord| = 149, top y = 1.345m)
        qa.place(30, 145, 0.156)
        const southRailWalk = qa.drive(['ShiftLeft', 'KeyS'], 90)
        qa.place(145, 30, 0.156)
        const eastRailWalk = qa.drive(['ShiftLeft', 'KeyD'], 90)
        qa.place(-145, 30, 0.156)
        const westRailWalk = qa.drive(['ShiftLeft', 'KeyA'], 90)
        qa.place(30, -145, 0.156)
        const northRailWalk = qa.drive(['ShiftLeft', 'KeyW'], 90)

        // 2. Direct sprint + jump at waterfront railing from promenade (y ≈ 0.156)
        qa.place(30, 146.5, 0.156)
        const directJumpOverRail = qa.drive(['ShiftLeft', 'KeyS'], 150, { jumpAt: [12] })

        // 3. Bench-assisted jump over waterfront railing! (South promenade bench at x=18, z=144.92, top y=1.029m)
        qa.place(18, 143.2, 0.156)
        const mountBench = qa.drive(['ShiftLeft', 'KeyS'], 60, { jumpAt: [6] })
        const jumpFromBenchOverRail = qa.drive(['ShiftLeft', 'KeyS'], 180, { jumpAt: [8] })

        // 4. Bridge side rail (x = ±8.66, top y = 1.70m) & road closure (z = -305)
        qa.place(4, -200, 0)
        const bridgeRail = qa.drive(['ShiftLeft', 'KeyD'], 90)
        qa.place(0, -300, 0)
        const bridgeEnd = qa.drive(['ShiftLeft', 'KeyW'], 120)

        // 5. Bridge-promenade corner seam at (x = 8.85, z = -148.5)
        qa.place(8.4, -146.5, 0)
        const bridgeCorner = qa.drive(['ShiftLeft', 'KeyW', 'KeyD'], 120)

        // 6. Test physics.reset() out-of-bounds fallback behavior when falling below y = -4
        qa.place(0, 160, 0.15) // outside city slab (ocean void)
        const voidFall = qa.drive(['ShiftLeft', 'KeyS'], 180)
        const postFallState = {
          feet: window.review.physics.feet.toArray().map((n) => +n.toFixed(3)),
          explorerVelocity: window.review.control.velocity.toArray().map((n) => +n.toFixed(3)),
          explorerHeading: +window.review.control.heading.toFixed(3),
          heroState: window.review.hero.motion.state,
        }

        return {
          southRailWalk,
          eastRailWalk,
          westRailWalk,
          northRailWalk,
          directJumpOverRail,
          mountBench,
          jumpFromBenchOverRail,
          bridgeRail,
          bridgeEnd,
          bridgeCorner,
          voidFall,
          postFallState,
        }
      })

      assert.ok(res.southRailWalk.end[2] < 148.7, `Walked through south railing: Z=${res.southRailWalk.end[2]}`)
      assert.ok(res.eastRailWalk.end[0] < 148.7, `Walked through east railing: X=${res.eastRailWalk.end[0]}`)
      assert.ok(res.westRailWalk.end[0] > -148.7, `Walked through west railing: X=${res.westRailWalk.end[0]}`)
      assert.ok(res.northRailWalk.end[2] > -148.7, `Walked through north railing: Z=${res.northRailWalk.end[2]}`)
      assert.ok(res.bridgeRail.end[0] < 8.4, `Walked through bridge rail: X=${res.bridgeRail.end[0]}`)
      assert.ok(res.bridgeEnd.end[2] > -304.8, `Walked past bridge ROAD CLOSED barrier: Z=${res.bridgeEnd.end[2]}`)
      assert.ok(res.voidFall.resetDetected, 'Falling below Y=-4 should respawn rather than fall indefinitely')

      assert.deepEqual(res.postFallState.explorerVelocity, [0, 0, 0])
      assert.equal(res.postFallState.heroState, 'IDLE')
      assert.equal(res.postFallState.explorerHeading, 3.142)
      assert.ok(Math.abs(res.postFallState.feet[2] - 6.9) < 0.001)
      // Boundary escape checks!
      const escapedDirect = res.directJumpOverRail.end[2] > 149.2 || res.directJumpOverRail.resetDetected
      const escapedViaBench = res.jumpFromBenchOverRail.end[2] > 149.2 || res.jumpFromBenchOverRail.resetDetected
      assert.equal(
        escapedDirect,
        false,
        `Player escaped playable area by jumping directly over waterfront railing! (${JSON.stringify(res.directJumpOverRail)})`,
      )
      assert.equal(
        escapedViaBench,
        false,
        `Player escaped playable area over waterfront railing via waterfront bench! (mountBench=${JSON.stringify(res.mountBench)}, overRail=${JSON.stringify(res.jumpFromBenchOverRail)})`,
      )
      return res
    })

    await suite.test('D8', 'No player trapping in tight geometry gaps or parked-car/curb corridors', async () => {
      const res = await page.evaluate(() => {
        const qa = window.__qa
        // Wedge between parked car on Bridge Ave (x=4.68, z=-59, width=2 -> x=[3.68, 5.68]) and sidewalk/lamp
        qa.place(6.1, -59, 0.15)
        const againstCarFromSidewalk = qa.drive(['KeyA'], 60)
        const escapeFromCar = qa.drive(['KeyW'], 90)

        // Wedge between Central Park bench (3.95, 6.18) and fountain basin
        qa.place(3.2, 4.7, 0.15)
        const squeezePark = qa.drive(['KeyS', 'KeyD'], 60)
        const escapePark = qa.drive(['KeyW', 'KeyA'], 90)

        return { againstCarFromSidewalk, escapeFromCar, squeezePark, escapePark }
      })
      assert.ok(res.escapeFromCar.end[2] < -61.5, `Player trapped next to parked car: ${JSON.stringify(res.escapeFromCar)}`)
      assert.ok(
        Math.hypot(
          res.escapePark.end[0] - res.squeezePark.end[0],
          res.escapePark.end[2] - res.squeezePark.end[2],
        ) > 1.5,
        `Player trapped between bench and fountain: ${JSON.stringify(res.escapePark)}`,
      )
      return res
    })

    await suite.test('D9', 'Zero console or page errors during Group D', async () => {
      assert.deepEqual(telemetry.consoleErrors, [])
      assert.deepEqual(telemetry.pageErrors, [])
      return { warnings: telemetry.consoleWarnings }
    })
  } finally {
    await browser.close()
  }

  return { env: envInfo, ...suite.summary() }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Running Test Group D (Collisions & Boundaries)...')
  const report = await runGroupD({ url: DEFAULT_URL })
  if (process.env.OUT_JSON) await writeJsonReport(process.env.OUT_JSON, report)
  console.log(`Group D complete: ${report.passed}/${report.total} passed, ${report.failed} failed, ${report.skipped} skipped`)
  if (report.failed > 0) process.exitCode = 1
}

