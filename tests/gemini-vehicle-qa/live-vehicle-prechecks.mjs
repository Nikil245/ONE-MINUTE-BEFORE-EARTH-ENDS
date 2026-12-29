// Live Playwright pre-checks around the red Comet coupe + structured PENDING acceptance
// registry for future Phase 3/4 Interaction, Entry, Driving, Exit, and Reset/Stability tests.
// Does NOT assert against invented runtime APIs or falsely pass/fail unimplemented features.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const DEFAULT_URL = process.env.T60_URL || 'http://127.0.0.1:5173/'
const CHROME_PATH = process.env.CHROME || '/usr/bin/google-chrome'

// Authoritative catalog of future Phase 3/4 vehicle regression tests.
// Each item remains PENDING until its activation prerequisite is implemented by Codex.
export const PENDING_VEHICLE_TESTS = [
  // INTERACTION (7)
  { id: 'INT-01', group: 'Interaction', title: 'Prompt [E] Enter Vehicle appears near Comet driver door', requires: 'Phase 3 InteractionSystem + #interact HUD + Comet driver-door anchor' },
  { id: 'INT-02', group: 'Interaction', title: 'Prompt disappears outside exit hysteresis radius (> 2.85 m)', requires: 'Phase 3 InteractionSystem hysteresis radius' },
  { id: 'INT-03', group: 'Interaction', title: 'Prompt does not appear through solid walls/obstacles (LOS raycast)', requires: 'Phase 3 Physics.castRay LOS obstruction check' },
  { id: 'INT-04', group: 'Interaction', title: 'Pressing E in F2 free camera ascends and never triggers vehicle interaction', requires: 'Phase 3 mode-gated KeyE routing in Explorer.ts' },
  { id: 'INT-05', group: 'Interaction', title: 'Holding E cannot trigger repeated interactions (e.repeat + cooldown guard)', requires: 'Phase 3 non-repeat KeyE + cooldown debounce' },
  { id: 'INT-06', group: 'Interaction', title: 'Interaction prompt hides and E is ignored while Settings modal is open', requires: 'Phase 3 modal.open gating in main.ts/InteractionSystem' },
  { id: 'INT-07', group: 'Interaction', title: 'Active interaction is cleanly cancelled on R reset or loop rewind', requires: 'Phase 3 AbortController cancel in InteractionSystem.reset()' },

  // VEHICLE ENTRY (6)
  { id: 'ENT-01', group: 'Vehicle Entry', title: 'Character smoothly aligns with driver door coordinates and heading', requires: 'Phase 4 VehicleEntryController alignment sequence' },
  { id: 'ENT-02', group: 'Vehicle Entry', title: 'On-foot WASD/Jump movement locks during entry and while driving', requires: 'Phase 4 Explorer driving/entering mode lock' },
  { id: 'ENT-03', group: 'Vehicle Entry', title: 'Player capsule collider disables/detaches cleanly without self-collision with chassis', requires: 'Phase 4 player capsule suspension or collision-group exclusion while seated' },
  { id: 'ENT-04', group: 'Vehicle Entry', title: 'Rapid E taps during entry cannot trigger duplicate entry sequence', requires: 'Phase 4 entry state-machine lock' },
  { id: 'ENT-05', group: 'Vehicle Entry', title: 'Camera smoothly transitions from walk boom to vehicle chase boom', requires: 'Phase 4 vehicle follow camera mode' },
  { id: 'ENT-06', group: 'Vehicle Entry', title: 'Protagonist mesh is never duplicated across entry/exit cycles', requires: 'Phase 4 single Character root reparenting/hiding contract' },

  // DRIVING (12)
  { id: 'DRV-01', group: 'Driving', title: 'Forward acceleration (W) smoothly accelerates toward 22–25 m/s target', requires: 'Phase 4 driveable Comet vehicle controller' },
  { id: 'DRV-02', group: 'Driving', title: 'Braking (S while moving forward) decelerates smoothly and activates brake lights', requires: 'Phase 4 brake deceleration + split taillight material' },
  { id: 'DRV-03', group: 'Driving', title: 'Reverse driving (S from stop) reverses smoothly with capped reverse speed', requires: 'Phase 4 brake-to-reverse state transition' },
  { id: 'DRV-04', group: 'Driving', title: 'Left/Right steering (A/D) turns responsively with speed-dependent sensitivity', requires: 'Phase 4 speed-sensitive steering curve' },
  { id: 'DRV-05', group: 'Driving', title: 'Handbrake (Space) reduces rear lateral traction for controlled mild drift', requires: 'Phase 4 lateral grip modulation on Space' },
  { id: 'DRV-06', group: 'Driving', title: 'Maximum speed strictly capped within 22–25 m/s (79–90 km/h)', requires: 'Phase 4 top-speed governor' },
  { id: 'DRV-07', group: 'Driving', title: 'All 4 wheel meshes rotate proportionally to linear speed and front wheels steer', requires: 'Phase 4 split Comet wheel nodes + steering pivots' },
  { id: 'DRV-08', group: 'Driving', title: 'High-speed collision with downtown buildings stops/deflects with zero tunneling', requires: 'Phase 4 CCD dynamic chassis + building collision' },
  { id: 'DRV-09', group: 'Driving', title: 'Collision with parked sedans stops/deflects cleanly without wedging', requires: 'Phase 4 vehicle-to-parked-car collision response' },
  { id: 'DRV-10', group: 'Driving', title: 'Waterfront barriers block vehicle at 25 m/s (cannot drive into ocean)', requires: 'Phase 4 vehicle collision against waterfront boundaries' },
  { id: 'DRV-11', group: 'Driving', title: 'Closed Research and Military security barriers block vehicle entry', requires: 'Phase 4 vehicle collision against facility gates' },
  { id: 'DRV-12', group: 'Driving', title: 'Fixed-step driving trajectories match across 30 Hz, 60 Hz, and 144 Hz clocks', requires: 'Phase 4 fixed 60 Hz vehicle accumulator step' },

  // VEHICLE EXIT (8)
  { id: 'EXT-01', group: 'Vehicle Exit', title: 'Exiting places player safely beside driver door on grounded surface', requires: 'Phase 4 safe-exit capsule clearance sweep' },
  { id: 'EXT-02', group: 'Vehicle Exit', title: 'Blocked driver door beside building falls back to passenger side (no wall clip)', requires: 'Phase 4 multi-candidate exit probe (driver -> passenger -> rear/front)' },
  { id: 'EXT-03', group: 'Vehicle Exit', title: 'Blocked driver door beside parked car does not place player inside vehicle', requires: 'Phase 4 exit overlap check against vehicle colliders' },
  { id: 'EXT-04', group: 'Vehicle Exit', title: 'Exiting near waterfront railing never places player over ocean void', requires: 'Phase 4 exit downward ground-support raycast + playable bounds check' },
  { id: 'EXT-05', group: 'Vehicle Exit', title: 'Exiting is prevented (or requires braking below threshold) at unsafe speed (> 3 m/s)', requires: 'Phase 4 exit speed safety gate' },
  { id: 'EXT-06', group: 'Vehicle Exit', title: 'Protagonist returns to grounded IDLE animation and restores backpack visibility', requires: 'Phase 4 Animation.reset() / exit clip recovery' },
  { id: 'EXT-07', group: 'Vehicle Exit', title: 'On-foot WASD/Shift/Space/Mouse controls fully restored after exit', requires: 'Phase 4 Explorer walk-mode handback' },
  { id: 'EXT-08', group: 'Vehicle Exit', title: 'Third-person walk camera (3.73 m boom, 56 deg FOV) restored smoothly after exit', requires: 'Phase 4 camera mode transition back to walk' },

  // RESET AND STABILITY (8)
  { id: 'RST-01', group: 'Reset & Stability', title: 'Pressing R while driving restores Comet to (0, 0, -21.62) & player to fountain spawn', requires: 'Phase 4 Vehicle.reset() wired into Explorer.reset()' },
  { id: 'RST-02', group: 'Reset & Stability', title: 'Pressing R mid-entry cancels transition and restores walk spawn cleanly', requires: 'Phase 4 AbortController cancellation during entry' },
  { id: 'RST-03', group: 'Reset & Stability', title: 'Pressing R mid-exit cancels transition and restores walk spawn cleanly', requires: 'Phase 4 AbortController cancellation during exit' },
  { id: 'RST-04', group: 'Reset & Stability', title: '10 consecutive enter/drive/exit cycles complete without state drift or errors', requires: 'Phase 4 full enter/drive/exit loop' },
  { id: 'RST-05', group: 'Reset & Stability', title: 'Rapier rigid body and collider counts remain constant across resets and entry/exit cycles', requires: 'Phase 4 reusable vehicle rigid body (no leak on reset)' },
  { id: 'RST-06', group: 'Reset & Stability', title: 'No duplicate keyboard or pointer listeners accumulate across enter/exit/reset cycles', requires: 'Phase 4 single AbortController-scoped input ownership' },
  { id: 'RST-07', group: 'Reset & Stability', title: 'No accumulating Web Audio engine oscillator/buffer nodes across cycles', requires: 'Phase 4 persistent/cleanly-stopped vehicle audio graph' },
  { id: 'RST-08', group: 'Reset & Stability', title: 'Three.js geometries, textures, and programs stay constant after repeated enter/exit/reset', requires: 'Phase 4 stable GPU resources in Renderer/Vehicle' },
]

export async function runLiveVehiclePrechecks({ url = DEFAULT_URL } = {}) {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
  })

  const results = []
  const errors = []
  const pass = (id, title, details) => {
    results.push({ id, title, status: 'PASS', details })
    console.log(`  [PASS] ${id} ${title}`)
  }
  const fail = (id, title, err) => {
    const message = err?.message || String(err)
    results.push({ id, title, status: 'FAIL', error: message })
    console.error(`  [FAIL] ${id} ${title}: ${message}`)
  }

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('response', (r) => {
      if (!r.ok() && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)
    })

    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#enter:visible', { timeout: 25000 })
    await page.locator('#enter').click()
    await page.waitForTimeout(250)
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.review?.control?.mode === 'walk', null, { timeout: 5000 })

    // Precheck 1: Verify Comet static collider and world placement near Central Park
    try {
      const cometCollider = await page.evaluate(() => {
        const hits = []
        window.review.physics.world.forEachCollider((col) => {
          const t = col.translation()
          if (Math.abs(t.x) < 1 && Math.abs(t.z + 21.62) < 0.5 && t.y > 0.2) {
            const he = col.shape.halfExtents
            const model = window.review.k.assets.cars.comet
            const roof = Math.max(...model.children.map(mesh => mesh.geometry.boundingBox.max.y))
            hits.push({
              roof,
              yaw: 2 * Math.atan2(col.rotation().y, col.rotation().w),
              height: he?.y * 2,
              pos: [+t.x.toFixed(3), +t.y.toFixed(4), +t.z.toFixed(3)],
              halfExtents: he ? [+he.x.toFixed(3), +he.y.toFixed(4), +he.z.toFixed(3)] : null,
            })
          }
        })
        return hits
      })
      assert.equal(cometCollider.length, 1, `Expected 1 Comet collider near (0, -21.62), found ${cometCollider.length}`)
      const [body] = cometCollider
      assert.ok(Math.abs(body.roof - 1.255) < 1e-5 && Math.abs(body.height - body.roof) < 1e-5)
      assert.ok(Math.abs(body.yaw - 0.025) < 1e-6)
      assert.deepEqual(body.pos, [0, 0.6275, -21.62])
      assert.deepEqual(body.halfExtents, [2.3, 0.6275, 1])
      pass('PRE-01', 'Red Comet coupe collider verified at (0, 0.6275, -21.62) with 4.6 x 1.255 x 2.0 m extents', cometCollider[0])
    } catch (e) {
      fail('PRE-01', 'Red Comet coupe collider verified at (0, 0.6275, -21.62)', e)
    }

    // Precheck 2: Verify player can reach Comet driver-door alignment zone cleanly from Central Park
    try {
      const approach = await page.evaluate(() => {
        const { control: c, physics: p, pause } = window.review
        pause(true)
        c.reset()
        p.feet.set(0, 0.171, -17.5)
        p.previous.copy(p.feet)
        p.player.setTranslation({ x: 0, y: 1.051, z: -17.5 }, true)
        p.world.step()
        c.focus.set(0, 1.647, -17.5)
        c.keys.add('KeyW')
        for (let i = 0; i < 90; i++) c.update(1 / 60, i / 60)
        c.keys.clear()
        const distToDriverDoor = Math.hypot(p.feet.x - 0.024, p.feet.z - -20.64)
        return {
          feet: p.feet.toArray().map((n) => +n.toFixed(3)),
          grounded: p.grounded,
          distToDriverDoor: +distToDriverDoor.toFixed(3),
        }
      })
      assert.equal(approach.grounded, true)
      assert.ok(approach.distToDriverDoor < 0.6, `Expected player to reach within 0.6 m of driver door, got ${approach.distToDriverDoor} m`)
      pass('PRE-02', 'Protagonist reaches Comet driver-door alignment zone cleanly and grounded', approach)
    } catch (e) {
      fail('PRE-02', 'Protagonist reaches Comet driver-door alignment zone cleanly', e)
    }

    // Precheck 3: Verify existing F2 free-camera KeyE ascend still works cleanly (pre-Phase 3 baseline)
    try {
      await page.evaluate(() => window.review.pause(false))
      await page.keyboard.press('r')
      await page.waitForTimeout(150)
      await page.keyboard.press('F2')
      const yBefore = await page.evaluate(() => window.review.renderer.camera.position.y)
      await page.keyboard.down('e')
      await page.waitForTimeout(300)
      await page.keyboard.up('e')
      const yAfter = await page.evaluate(() => window.review.renderer.camera.position.y)
      await page.keyboard.press('F2')
      assert.ok(yAfter > yBefore + 1.5, `F2 free cam E-ascend failed: ${yBefore} -> ${yAfter}`)
      pass('PRE-03', 'Existing F2 free-camera KeyE ascend baseline verified prior to Phase 3 binding', {
        yBefore: +yBefore.toFixed(2),
        yAfter: +yAfter.toFixed(2),
      })
    } catch (e) {
      fail('PRE-03', 'Existing F2 free-camera KeyE ascend baseline verified', e)
    }

    // Precheck 4: Verify zero errors/failed requests during live Comet prechecks
    try {
      assert.deepEqual(errors, [])
      pass('PRE-04', 'Zero console/page/network errors during live vehicle prechecks', { errorCount: 0 })
    } catch (e) {
      fail('PRE-04', 'Zero console/page/network errors during live vehicle prechecks', e)
    }
  } finally {
    await browser.close()
  }

  // Register all unimplemented Phase 3/4 tests explicitly as PENDING (neither PASS nor FAIL)
  for (const t of PENDING_VEHICLE_TESTS) {
    results.push({ id: t.id, group: t.group, title: t.title, status: 'PENDING', requires: t.requires })
  }

  return {
    name: 'Live Vehicle Prechecks + Phase 3/4 Pending Regression Matrix',
    total: results.length,
    passed: results.filter((r) => r.status === 'PASS').length,
    failed: results.filter((r) => r.status === 'FAIL').length,
    pending: results.filter((r) => r.status === 'PENDING').length,
    results,
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Running Live Vehicle Prechecks & Pending Matrix...')
  const report = await runLiveVehiclePrechecks({ url: DEFAULT_URL })
  console.log(
    `Live Prechecks: ${report.passed} passed, ${report.failed} failed, ${report.pending} pending (unimplemented Phase 3/4 features)`,
  )
  if (report.failed > 0) process.exitCode = 1
}

