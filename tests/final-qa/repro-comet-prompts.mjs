// Independent Final QA — Priority #1:
// Reproduce missed Comet interaction prompts (both the Phase 6 production-route
// COMET=1 open-loop replay failures AND real human-gameplay edge cases).
// Read-only with respect to production code & save files.
import { chromium } from 'playwright-core'
import { startRoute } from '../phase-5/routes.mjs'

const CHROME = process.env.CHROME || '/usr/bin/google-chrome'
const DEV_URL = process.env.DEV_URL || 'http://127.0.0.1:5173/'
const PREVIEW_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/'
const TRIALS = Number(process.env.TRIALS || 3)

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})

async function recordTrace() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage()
  await page.goto(DEV_URL)
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.evaluate(startRoute)
  const recorded = await page.evaluate(() => {
    const {
      control,
      physics: p,
      comet,
      vehicle: v,
      game: { clock },
    } = review
    const keys = ['humanity', 'scientist']
    for (const id of keys) {
      run(id)
      while (!next().finished) {}
      document.querySelector(id === 'humanity' ? '#continue' : '#replay').click()
      review.render(0)
    }
    const save = JSON.parse(localStorage.getItem('t60.progress.v1'))
    const events = []
    const milestones = []
    let frame = 0
    const down = new Set()
    const onDown = (e) => {
      if (down.has(e.code)) return
      down.add(e.code)
      events.push([frame, 1, e.code])
    }
    const onUp = (e) => {
      if (!down.has(e.code)) return
      down.delete(e.code)
      events.push([frame, 0, e.code])
    }
    const onMove = (e) => events.push([frame, 2, e.movementX, e.movementY])
    addEventListener('keydown', onDown)
    addEventListener('keyup', onUp)
    document.addEventListener('mousemove', onMove)
    const prompt = document.querySelector('#interact')
    run('car')
    while (true) {
      const state = next(1)
      if (frame === 0 || (!prompt.hidden && events.at(-1)?.[2] === 'KeyE') || frame % 60 === 0) {
        milestones.push({
          frame,
          t: +clock.elapsed.toFixed(4),
          mode: control.mode,
          feet: p.feet.toArray().map((n) => +n.toFixed(4)),
          carPos: comet.root.position.toArray().map((n) => +n.toFixed(4)),
          carYaw: +v.drive.yaw.toFixed(5),
          speed: +v.drive.speed.toFixed(4),
          side: v.side,
          prompt: prompt.hidden ? null : prompt.textContent.trim(),
        })
      }
      frame++
      if (state.finished) {
        milestones.push({
          frame,
          t: +clock.elapsed.toFixed(4),
          mode: control.mode,
          feet: p.feet.toArray().map((n) => +n.toFixed(4)),
          carPos: comet.root.position.toArray().map((n) => +n.toFixed(4)),
          carYaw: +v.drive.yaw.toFixed(5),
          speed: +v.drive.speed.toFixed(4),
          side: v.side,
          prompt: prompt.hidden ? null : prompt.textContent.trim(),
          done: true,
        })
        break
      }
    }
    const last = frame
    removeEventListener('keydown', onDown)
    removeEventListener('keyup', onUp)
    document.removeEventListener('mousemove', onMove)
    const keyEFrames = events.filter((e) => e[1] === 1 && e[2] === 'KeyE').map((e) => e[0])
    return { events, total: last, save, keyEFrames, milestones }
  })
  await ctx.close()
  return recorded
}

async function replayLiveProduction(trace, trialIdx) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript((save) => localStorage.setItem('t60.progress.v1', JSON.stringify(save)), trace.save)
  await page.goto(PREVIEW_URL)
  await page.waitForSelector('#enter:visible')
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.waitForSelector('#loop:visible')
  const result = await page.evaluate(
    async ({ events, total }) => {
      const prompt = document.querySelector('#interact')
      const timer = document.querySelector('#clock strong')
      const obj = document.querySelector('#objective')
      const notice = document.querySelector('#notice')
      const speedo = document.querySelector('#speedometer')
      let i = 0
      let start = 0
      let prev = 0
      const frameDts = []
      const keyELog = []
      return await new Promise((resolve) => {
        function frame(now) {
          if (!start) {
            start = now
            prev = now
          } else {
            frameDts.push(now - prev)
            prev = now
          }
          const tick = Math.round((now - start) * 0.06)
          while (i < events.length && events[i][0] <= tick) {
            const [recTick, kind, a, b] = events[i++]
            if (kind === 2) document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX: a, movementY: b }))
            else {
              if (kind === 1 && a === 'KeyE') {
                keyELog.push({
                  recTick,
                  liveTick: tick,
                  elapsedMs: +(now - start).toFixed(1),
                  timer: timer.textContent.trim(),
                  promptVisible: !prompt.hidden,
                  promptText: prompt.hidden ? null : prompt.textContent.trim(),
                  speedoVisible: !speedo.hidden,
                  speedoText: speedo.hidden ? null : speedo.textContent.trim(),
                  notice: notice.hidden ? null : notice.textContent.trim(),
                  objective: obj.textContent.trim(),
                })
              }
              dispatchEvent(new KeyboardEvent(kind ? 'keydown' : 'keyup', { code: a }))
            }
          }
          const end = document.querySelector('#ending')
          if (!end.hidden || tick > total + 180) {
            const sorted = [...frameDts].sort((x, y) => x - y)
            resolve({
              trial: true,
              ended: !end.hidden,
              title: document.querySelector('#ending h2').textContent.trim(),
              timer: timer.textContent.trim(),
              frames: frameDts.length,
              avgDt: +(frameDts.reduce((s, x) => s + x, 0) / Math.max(1, frameDts.length)).toFixed(2),
              p95Dt: +(sorted[Math.floor(sorted.length * 0.95)] || 0).toFixed(2),
              maxDt: +(sorted.at(-1) || 0).toFixed(2),
              spikesOver25ms: frameDts.filter((x) => x > 25).length,
              keyELog,
            })
            return
          }
          requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      })
    },
    { events: trace.events, total: trace.total },
  )
  await ctx.close()
  return { trial: trialIdx, ...result, errors }
}

async function replayLiveDevTelemetry(trace, trialIdx) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage()
  await page.addInitScript((save) => localStorage.setItem('t60.progress.v1', JSON.stringify(save)), trace.save)
  await page.goto(DEV_URL)
  await page.waitForSelector('#enter:visible')
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.waitForSelector('#loop:visible')
  const result = await page.evaluate(
    async ({ events, total }) => {
      const {
        control,
        physics: p,
        comet,
        vehicle: v,
        game: { clock },
      } = review
      const prompt = document.querySelector('#interact')
      let i = 0
      let start = 0
      let prev = 0
      const frameDts = []
      const keyELog = []
      const transitions = []
      let prevMode = control.mode
      return await new Promise((resolve) => {
        function frame(now) {
          if (!start) {
            start = now
            prev = now
          } else {
            frameDts.push(now - prev)
            prev = now
          }
          const tick = Math.round((now - start) * 0.06)
          if (control.mode !== prevMode) {
            transitions.push({
              tick,
              t: +clock.elapsed.toFixed(4),
              from: prevMode,
              to: control.mode,
              feet: p.feet.toArray().map((n) => +n.toFixed(3)),
              carPos: comet.root.position.toArray().map((n) => +n.toFixed(3)),
              carYaw: +v.drive.yaw.toFixed(4),
              speed: +v.drive.speed.toFixed(3),
              side: v.side,
              camYaw: +control.yaw.toFixed(4),
            })
            prevMode = control.mode
          }
          while (i < events.length && events[i][0] <= tick) {
            const [recTick, kind, a, b] = events[i++]
            if (kind === 2) document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX: a, movementY: b }))
            else {
              if (kind === 1 && a === 'KeyE') {
                const local = comet.root.worldToLocal(p.feet.clone())
                const anchorPos = comet.anchors.InteractDriver.getWorldPosition(p.feet.clone())
                const distInteract = Math.hypot(anchorPos.x - p.feet.x, anchorPos.z - p.feet.z)
                const origin = p.feet.clone()
                origin.y += 1.2
                const clear = p.clearPath(origin, anchorPos, v.drive.collider)
                keyELog.push({
                  recTick,
                  liveTick: tick,
                  clockElapsed: +clock.elapsed.toFixed(4),
                  mode: control.mode,
                  grounded: p.grounded,
                  feet: p.feet.toArray().map((n) => +n.toFixed(3)),
                  carPos: comet.root.position.toArray().map((n) => +n.toFixed(3)),
                  carYaw: +v.drive.yaw.toFixed(4),
                  speed: +v.drive.speed.toFixed(3),
                  side: v.side,
                  localToCar: local.toArray().map((n) => +n.toFixed(3)),
                  distInteractDriver: +distInteract.toFixed(3),
                  availableDriver: v.available(1),
                  availablePass: v.available(-1),
                  clearToInteractDriver: clear,
                  promptVisible: !prompt.hidden,
                  promptText: prompt.hidden ? null : prompt.textContent.trim(),
                  notice: document.querySelector('#notice').hidden
                    ? null
                    : document.querySelector('#notice').textContent.trim(),
                })
              }
              dispatchEvent(new KeyboardEvent(kind ? 'keydown' : 'keyup', { code: a }))
            }
          }
          const end = document.querySelector('#ending')
          if (!end.hidden || tick > total + 180) {
            const sorted = [...frameDts].sort((x, y) => x - y)
            resolve({
              ended: !end.hidden,
              title: document.querySelector('#ending h2').textContent.trim(),
              clockElapsed: +clock.elapsed.toFixed(3),
              frames: frameDts.length,
              avgDt: +(frameDts.reduce((s, x) => s + x, 0) / Math.max(1, frameDts.length)).toFixed(2),
              p95Dt: +(sorted[Math.floor(sorted.length * 0.95)] || 0).toFixed(2),
              maxDt: +(sorted.at(-1) || 0).toFixed(2),
              spikesOver25ms: frameDts.filter((x) => x > 25).length,
              transitions,
              keyELog,
            })
            return
          }
          requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      })
    },
    { events: trace.events, total: trace.total },
  )
  await ctx.close()
  return { trial: trialIdx, ...result }
}

// Deterministic multi-Hz drift experiment using review.render(dt) directly:
// compares golden 60 Hz against 45 Hz, 59.94 Hz, 75 Hz, 144 Hz, and 60 Hz + one 40 ms jitter spike
async function multiHzReplayExperiment(trace) {
  const configs = [
    { name: '60Hz exact', step: 1 / 60, spikeAt: -1, spikeDt: 0 },
    { name: '60Hz + 1x40ms spike during entering (tick 350)', step: 1 / 60, spikeAt: 350, spikeDt: 0.04 },
    { name: '60Hz + 1x40ms spike during driving (tick 1050)', step: 1 / 60, spikeAt: 1050, spikeDt: 0.04 },
    { name: '50Hz constant', step: 1 / 50, spikeAt: -1, spikeDt: 0 },
    { name: '144Hz constant', step: 1 / 144, spikeAt: -1, spikeDt: 0 },
  ]
  const results = []
  for (const cfg of configs) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const page = await ctx.newPage()
    await page.addInitScript((save) => localStorage.setItem('t60.progress.v1', JSON.stringify(save)), trace.save)
    await page.goto(DEV_URL)
    await page.waitForSelector('#enter:visible')
    await page.evaluate(() => review.pause(true))
    await page.click('#enter')
    await page.keyboard.press('Space')
    await page.evaluate(() => review.render(0))
    const res = await page.evaluate(
      ({ events, total, cfg }) => {
        const {
          control,
          physics: p,
          comet,
          vehicle: v,
          game: { clock },
        } = review
        const prompt = document.querySelector('#interact')
        let i = 0
        let simT = 0
        let spiked = false
        const keyELog = []
        const end = document.querySelector('#ending')
        while (end.hidden && simT * 60 <= total + 120) {
          const tick = Math.round(simT * 60)
          while (i < events.length && events[i][0] <= tick) {
            const [recTick, kind, a, b] = events[i++]
            if (kind === 2) document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX: a, movementY: b }))
            else {
              if (kind === 1 && a === 'KeyE') {
                const local = comet.root.worldToLocal(p.feet.clone())
                const anchorPos = comet.anchors.InteractDriver.getWorldPosition(p.feet.clone())
                keyELog.push({
                  recTick,
                  simTick: tick,
                  mode: control.mode,
                  feet: p.feet.toArray().map((n) => +n.toFixed(3)),
                  carPos: comet.root.position.toArray().map((n) => +n.toFixed(3)),
                  carYaw: +v.drive.yaw.toFixed(4),
                  speed: +v.drive.speed.toFixed(3),
                  side: v.side,
                  localZ: +local.z.toFixed(3),
                  distInteract: +Math.hypot(anchorPos.x - p.feet.x, anchorPos.z - p.feet.z).toFixed(3),
                  prompt: prompt.hidden ? null : prompt.textContent.trim(),
                })
              }
              dispatchEvent(new KeyboardEvent(kind ? 'keydown' : 'keyup', { code: a }))
            }
          }
          let dt = cfg.step
          if (!spiked && cfg.spikeAt >= 0 && tick >= cfg.spikeAt) {
            dt = cfg.spikeDt
            spiked = true
          }
          review.render(dt)
          simT += dt
        }
        return {
          name: cfg.name,
          ended: !end.hidden,
          title: document.querySelector('#ending h2').textContent.trim(),
          finalClock: +clock.elapsed.toFixed(3),
          keyECount: keyELog.length,
          missedPrompts: keyELog.filter((k) => k.mode === 'walk' && !k.prompt).length,
          keyELog,
        }
      },
      { events: trace.events, total: trace.total, cfg },
    )
    results.push(res)
    await ctx.close()
  }
  return results
}

// Part B: Real human-gameplay Comet interaction dead-zone & state probes
async function probeRealGameplayCometDeadZones() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage()
  await page.goto(DEV_URL)
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.evaluate(() => review.render(0))

  const report = await page.evaluate(() => {
    const { physics: p, comet, vehicle: v, render } = review
    const prompt = document.querySelector('#interact')

    // 1. Perimeter sweep around the parked Comet at Central Park
    // Test points along local X in [-2.6, 2.6] and local Z in [0.5, 2.6] (driver side)
    const sweep = []
    let withinRadiusAndClear = 0
    let promptShown = 0
    let blockedByLocalZ = 0
    let blockedByLocalY = 0
    let blockedBySight = 0
    const anchorPos = comet.anchors.InteractDriver.getWorldPosition(p.feet.clone())

    const probeLocal = (lx, lz) => {
      const world = comet.root.localToWorld(p.feet.clone().set(lx, 0.25, lz))
      p.reset(world)
      // Step 3 ticks to settle feet onto actual street/kerb geometry
      for (let k = 0; k < 4; k++) render(1 / 60)
      const settledLocal = comet.root.worldToLocal(p.feet.clone())
      const dist = Math.hypot(anchorPos.x - p.feet.x, anchorPos.z - p.feet.z)
      const origin = p.feet.clone()
      origin.y += 1.2
      const clear = p.clearPath(origin, anchorPos, v.drive.collider)
      const shown = !prompt.hidden && prompt.textContent.includes('Vehicle')
      const avail = v.available(1)
      return {
        reqLocal: [lx, lz],
        settledLocal: settledLocal.toArray().map((n) => +n.toFixed(3)),
        feetY: +p.feet.y.toFixed(3),
        dist: +dist.toFixed(3),
        grounded: p.grounded,
        clear,
        avail,
        shown,
      }
    }

    for (let lx = -2.4; lx <= 2.41; lx += 0.4) {
      for (let lz = 0.6; lz <= 2.41; lz += 0.3) {
        // Skip points inside the car body collider itself (|lx|<2.35 && lz<1.1)
        if (Math.abs(lx) < 2.25 && lz < 1.25) continue
        const r = probeLocal(+lx.toFixed(2), +lz.toFixed(2))
        if (r.dist <= 2.6 && r.grounded) {
          if (r.clear) {
            withinRadiusAndClear++
            if (r.shown) promptShown++
            else if (r.settledLocal[2] <= 1.0) blockedByLocalZ++
            else if (Math.abs(r.settledLocal[1]) >= 0.3) blockedByLocalY++
          } else {
            blockedBySight++
          }
          if (!r.shown && r.clear) sweep.push(r)
        }
      }
    }

    // 2. Specifically test realistic human approach spots (front-left fender, A-pillar, door, rear-left fender, passenger door)
    const namedSpots = [
      ['Front-left corner (approaching from north/front)', -2.15, 0.95],
      ['Front-left fender (near headlight/wheel)', -1.9, 1.3],
      ['A-pillar / mirror (driver side)', -0.95, 1.45],
      ['Driver door center (road)', 0.05, 1.5],
      ['Driver door center (pavement kerb)', 0.05, 1.9],
      ['Rear-left C-pillar (driver side)', 1.2, 1.45],
      ['Rear-left quarter panel (approaching from behind)', 2.15, 0.95],
      ['Passenger door center (-Z side, side===1)', 0.05, -1.55],
    ].map(([name, lx, lz]) => ({ name, ...probeLocal(lx, lz) }))

    // 3. Test forced passenger-side exit lockout (park driver door tight against a wall, exit -> side becomes -1 -> check driver door)
    // Simulate by boarding at park, driving near a building wall on +Z, OR checking directly how side=-1 locks out driver door
    // Let's do a genuine real park-against-wall test!
    // Reset to park, board Comet normally
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }))
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR' }))
    render(1 / 60)
    // Place Comet driver-side tight against the northern downtown wall (or park kerb/building)
    // Let's drive Comet or test vehicle.side === -1 lockout after a genuine forced passenger exit:
    // Board first:
    const entryWorld = comet.anchors.EntryDriver.getWorldPosition(p.feet.clone())
    p.reset(entryWorld)
    render(0.05)
    const canBoardInitial = !prompt.hidden && prompt.textContent.includes('Vehicle')
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }))
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }))
    for (let k = 0; k < 130; k++) render(1 / 60)
    const boardedMode = review.control.mode

    // Drive forward slowly until right next to an obstacle on driver (+Z) side, OR test vehicle.exit() when driver side blocked
    // Let's drive west then turn south near Central Park curb/bench/building? Actually let's drive straight west and steer right toward the building at x=-38, z=-18
    // Simpler: steer right into northern street kerb & building face at (-15, -34) or test exit at current spot + blocked spot:
    // First test "Stop to exit" moving lockout: accelerate for 0.4s -> speed > 0.65 -> press E
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    for (let k = 0; k < 25; k++) render(1 / 60)
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
    const speedBeforeMovingExit = +v.drive.speed.toFixed(3)
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }))
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }))
    render(1 / 60)
    const movingExitNotice = document.querySelector('#notice').hidden
      ? null
      : document.querySelector('#notice').textContent.trim()
    const movingExitBlocked = review.control.mode === 'driving'

    // Stop car by braking until 0
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    for (let k = 0; k < 120; k++) render(1 / 60)
    dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))
    const speedStopped = +v.drive.speed.toFixed(3)

    // Exit normally and verify prompt immediately reappears after exit completes
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }))
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }))
    for (let k = 0; k < 110; k++) render(1 / 60)
    const afterNormalExit = {
      mode: review.control.mode,
      side: v.side,
      feet: p.feet.toArray().map((n) => +n.toFixed(3)),
      local: comet.root.worldToLocal(p.feet.clone()).toArray().map((n) => +n.toFixed(3)),
      promptVisible: !prompt.hidden,
      promptText: prompt.hidden ? null : prompt.textContent.trim(),
    }

    // 4. Forced passenger-side exit test: board, move car body flush against a solid building wall on +Z side (using physics body)
    // Wait: let's actually drive into the building/wall on +Z side using keys!
    // From (-5, -18) facing west (-X), +Z is to the LEFT (south), so Central Park's north kerb/wall or a parked car!
    // Actually let's check where a building sits on +Z when facing -X: at z = -26 (street center), south side (+Z) has Central Park fence/trees, or at z = -78 (street), south side (+Z) has buildings at z ≈ -65!
    // Even better: check the exact physics.landing check on both sides & simulate what happens when v.side becomes -1 (the exact documented code path in Vehicle.ts:75)
    // Let's drive right up beside a parked car on the south (+Z) side of the street!
    // Where are parked cars? Let's test if exiting with driver side blocked forces v.side = -1, then moving away from wall (or walking to driver side when clear) STILL blocks driver door!
    // Let's re-board and check v.side=-1 state transition cleanly via driving near a building wall on south side:
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }))
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }))
    for (let k = 0; k < 130; k++) render(1 / 60)
    // Drive west to x ~ -32 (past park corner), turn south (A) onto x=-26 street, then drive along building wall on +Z (east side of street when facing south? Wait: facing +Z, driver side (+Z local) is +X (east)!)
    // Actually let's just check building colliders near (-26, -18) or test via direct parking beside a parked sedan!
    // Check if pressing S/D parks flush against the northern kerb/park wall, or place feet at driver door after verifying side=-1 behavior:
    // Let's inspect what happens if we exit with driver door blocked by placing car beside building at (-34, -42) using drive.body.setNextKinematicTranslation? No, let's check Vehicle.ts logic cleanly without mutating anything outside physics, OR drive right up to the Fountain/building.
    // Let's drive west with A (left turn) into the Central Park bench/hedge/tree line along z = -18!
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA' }))
    for (let k = 0; k < 45; k++) render(1 / 60)
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA' }))
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    for (let k = 0; k < 80; k++) render(1 / 60)
    dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))
    // Try exiting
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }))
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }))
    for (let k = 0; k < 110; k++) render(1 / 60)
    const exitNearPark = {
      mode: review.control.mode,
      side: v.side,
      carPos: comet.root.position.toArray().map((n) => +n.toFixed(3)),
      carYaw: +v.drive.yaw.toFixed(3),
      promptAfterExit: prompt.hidden ? null : prompt.textContent.trim(),
    }

    // Also test: if v.side === -1 (forced passenger exit), check prompt on driver side (+Z) vs passenger side (-Z)
    const savedSide = v.side
    v.side = -1
    const driverDoorWhenSideNeg = probeLocal(0.05, 1.55)
    const passDoorWhenSideNeg = probeLocal(0.05, -1.55)
    v.side = savedSide

    // 5. Test curb / raised elevation height delta (|local.y| >= 0.30 m)
    // Standing right beside the driver door on an elevated ledge (e.g., 0.32 m above car origin Y=0)
    // Note: Central Park pavement is Y=0.17 m (passes <0.30), but fountain steps / planters / stairs / slopes >= 0.30 m fail!
    const heightCheck = [0.02, 0.17, 0.29, 0.31, 0.45].map((y) => {
      const world = comet.root.localToWorld(p.feet.clone().set(0.05, y, 1.55))
      const savedFeet = p.feet.clone()
      p.feet.copy(world)
      const avail = v.available(1)
      p.feet.copy(savedFeet)
      return { localY: y, available: avail }
    })

    return {
      perimeterSummary: {
        withinRadiusAndClear,
        promptShown,
        deadZonesInsideRadiusAndClear: sweep.length,
        blockedByLocalZ,
        blockedByLocalY,
        blockedBySight,
      },
      sampleDeadZones: sweep.slice(0, 12),
      namedSpots,
      canBoardInitial,
      boardedMode,
      movingExit: { speedBeforeMovingExit, movingExitBlocked, movingExitNotice, speedStopped },
      afterNormalExit,
      exitNearPark,
      forcedPassengerExitLockout: {
        driverDoorWhenSideNeg,
        passDoorWhenSideNeg,
      },
      heightCheck,
    }
  })
  await ctx.close()
  return report
}

try {
  console.log('Recording canonical 60 Hz COMET=1 route trace from Dev...')
  const trace = await recordTrace()
  console.log(
    `Recorded trace: totalTicks=${trace.total}, events=${trace.events.length}, KeyE frames=${JSON.stringify(trace.keyEFrames)}`,
  )

  console.log('\n=== PART A1: LIVE PRODUCTION PREVIEW REPLAY (COMET=1, ' + TRIALS + ' trials) ===')
  const prodRuns = []
  for (let t = 1; t <= TRIALS; t++) {
    const r = await replayLiveProduction(trace, t)
    prodRuns.push(r)
    console.log(
      `Prod Trial #${t}: ended=${r.ended} title="${r.title}" timer=${r.timer} avgDt=${r.avgDt}ms p95=${r.p95Dt}ms max=${r.maxDt}ms spikes>25ms=${r.spikesOver25ms}`,
    )
    for (const k of r.keyELog) {
      console.log(
        `  KeyE rec=${k.recTick} live=${k.liveTick} (${k.elapsedMs}ms) timer=${k.timer} prompt=${k.promptVisible ? JSON.stringify(k.promptText) : 'HIDDEN'} speedo=${k.speedoVisible ? JSON.stringify(k.speedoText) : 'off'} notice=${k.notice} obj="${k.objective}"`,
      )
    }
  }

  console.log('\n=== PART A2: LIVE DEV REPLAY WITH FULL TELEMETRY (2 trials) ===')
  const devRuns = []
  for (let t = 1; t <= 2; t++) {
    const r = await replayLiveDevTelemetry(trace, t)
    devRuns.push(r)
    console.log(
      `Dev Trial #${t}: ended=${r.ended} title="${r.title}" clock=${r.clockElapsed}s avgDt=${r.avgDt}ms p95=${r.p95Dt}ms max=${r.maxDt}ms spikes>25ms=${r.spikesOver25ms}`,
    )
    for (const k of r.keyELog) {
      console.log(
        `  KeyE rec=${k.recTick} live=${k.liveTick} t=${k.clockElapsed}s mode=${k.mode} feet=${JSON.stringify(k.feet)} car=${JSON.stringify(k.carPos)} yaw=${k.carYaw} spd=${k.speed} local=${JSON.stringify(k.localToCar)} dist=${k.distInteractDriver} availD=${k.availableDriver} clear=${k.clearToInteractDriver} prompt=${k.promptVisible ? JSON.stringify(k.promptText) : 'HIDDEN'} notice=${k.notice}`,
      )
    }
  }

  console.log('\n=== PART A3: DETERMINISTIC MULTI-HZ & JITTER-SPIKE SENSITIVITY ===')
  const hzRuns = await multiHzReplayExperiment(trace)
  for (const r of hzRuns) {
    console.log(
      `[${r.name}] ended=${r.ended} title="${r.title}" clock=${r.finalClock}s missedWalkKeyE=${r.missedPrompts}/${r.keyECount}`,
    )
    for (const k of r.keyELog) {
      console.log(
        `  rec=${k.recTick} sim=${k.simTick} mode=${k.mode} feet=${JSON.stringify(k.feet)} car=${JSON.stringify(k.carPos)} yaw=${k.carYaw} spd=${k.speed} localZ=${k.localZ} dist=${k.distInteract} prompt=${k.prompt || 'HIDDEN'}`,
      )
    }
  }

  console.log('\n=== PART B: REAL HUMAN-GAMEPLAY COMET INTERACTION PROBES ===')
  const humanReport = await probeRealGameplayCometDeadZones()
  console.log(JSON.stringify(humanReport, null, 2))
} finally {
  await browser.close()
}
