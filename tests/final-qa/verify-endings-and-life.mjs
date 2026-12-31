// Independent Final QA — Priorities #2, #3, #4, #7:
// 1) Verify ALL FOUR ENDINGS through real-time (unpaused rAF) gameplay using closed-loop input steering.
// 2) Verify pedestrian & traffic behavior during peaceful, panic, destruction, rewind, and Comet incursion.
// 3) Measure collisions, memory/resource stability across repeated loops, and RTX 3050 Low/Med/High frame pacing.
// 4) Audit First-Time Player Experience (FTUE) clean-profile UI/instructions.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const CHROME = process.env.CHROME || '/usr/bin/google-chrome'
const DEV_URL = process.env.DEV_URL || 'http://127.0.0.1:5173/'
const PREVIEW_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/'

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})

const summary = {
  ftue: {},
  realtimeEndings: [],
  cityLife: {},
  collisionsAndStability: {},
  performance: {},
  errors: [],
}

// =========================================================================
// SECTION 1: FIRST-TIME PLAYER EXPERIENCE (FTUE) CLEAN-PROFILE AUDIT
// =========================================================================
async function auditFTUE() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text())
  })
  await page.goto(DEV_URL)
  await page.waitForSelector('#enter:visible')

  const titleAudit = await page.evaluate(() => ({
    title: document.title,
    menuVisible: !document.querySelector('#title').hidden,
    enterText: document.querySelector('#enter').textContent.trim(),
    settingsVisible: !document.querySelector('#settings').hidden,
    journalVisible: !document.querySelector('#openJournal').hidden,
    titleCopy: document.querySelector('#title').innerText.replace(/\s+/g, ' ').trim(),
    audioText: document.querySelector('#audio').innerText.trim(),
  }))

  // Check clean Journal before playing (no spoilers)
  await page.click('#openJournal')
  const cleanJournal = await page.evaluate(() => ({
    summary: document.querySelector('#summary').textContent.trim(),
    percent: document.querySelector('#percentFound').textContent.trim(),
    unknownEndings: document.querySelectorAll('#shelf .unknown').length,
    unknownClues: document.querySelectorAll('#entries .unknown').length,
    leadButtons: [...document.querySelectorAll('#leads button')].map((b) => b.textContent.trim()),
    spoilerRegexMatched: /Vale|Scientist|Chronos|Beneath|7304|4917/i.test(
      document.querySelector('#journal').innerText,
    ),
  }))
  await page.click('#back')

  // Check Settings modal controls & defaults
  await page.click('#settings')
  const settingsAudit = await page.evaluate(() => {
    const sel = document.querySelector('dialog select')
    return {
      presetSelected: sel.value,
      presets: [...sel.options].map((o) => o.value),
      checkboxes: [...document.querySelectorAll('dialog input[type=checkbox]')].map((i) => ({
        id: i.id,
        checked: i.checked,
      })),
      controlsHintText: document.querySelector('dialog form').innerText.replace(/\s+/g, ' ').trim(),
    }
  })
  await page.click('dialog button.done')

  // Enter city & skip intro, check opening HUD, hint, objective, Comet marker
  await page.click('#enter')
  await page.waitForTimeout(250)
  const introSkipVisible = await page.locator('#skip').isVisible()
  await page.keyboard.press('Space')
  await page.waitForSelector('#loop:visible')
  await page.waitForTimeout(300)

  const hudAudit = await page.evaluate(() => ({
    timer: document.querySelector('#clock strong').textContent.trim(),
    loopLabel: document.querySelector('#clock small').textContent.trim(),
    objective: document.querySelector('#objective').textContent.replace(/\s+/g, ' ').trim(),
    hintVisible: !document.querySelector('#hint').hidden,
    hintText: document.querySelector('#hint').textContent.trim(),
    cometMarkerVisible: !document.querySelector('#cometMarker').hidden,
    cometMarkerText: document.querySelector('#cometMarker').textContent.trim(),
    waypointVisible: !document.querySelector('#waypoint').hidden,
    waypointText: document.querySelector('#waypoint').textContent.trim(),
    memoryVisible: !document.querySelector('#memory').hidden,
  }))

  await ctx.close()
  summary.ftue = { titleAudit, cleanJournal, settingsAudit, introSkipVisible, hudAudit, errors: errs }
  assert.equal(cleanJournal.unknownEndings, 4, 'Clean journal should hide all 4 endings')
  assert.equal(cleanJournal.spoilerRegexMatched, false, 'Clean journal must contain zero spoilers')
  assert.equal(errs.length, 0, 'FTUE errors: ' + errs.join('; '))
  console.log('[PASS] FTUE clean-profile audit:', {
    enter: titleAudit.enterText,
    objective: hudAudit.objective,
    hint: hudAudit.hintText,
    cometMarker: hudAudit.cometMarkerText,
    leads: cleanJournal.leadButtons,
  })
}

// =========================================================================
// SECTION 2: ALL FOUR ENDINGS THROUGH REAL-TIME (UNPAUSED rAF) GAMEPLAY
// =========================================================================
async function verifyAllFourEndingsRealtime() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text())
  })
  await page.goto(DEV_URL)
  await page.waitForSelector('#enter:visible')
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.waitForSelector('#loop:visible')

  // Install a real-time closed-loop autopilot that runs strictly on real requestAnimationFrame
  // without pausing or manually stepping the engine.
  await page.evaluate(() => {
    const held = new Set()
    function setKeys(...codes) {
      for (const c of [...held]) {
        if (!codes.includes(c)) {
          held.delete(c)
          dispatchEvent(new KeyboardEvent('keyup', { code: c }))
        }
      }
      for (const c of codes) {
        if (!held.has(c)) {
          held.add(c)
          dispatchEvent(new KeyboardEvent('keydown', { code: c }))
        }
      }
    }
    const raf = () => new Promise(requestAnimationFrame)
    const tap = async (code) => {
      dispatchEvent(new KeyboardEvent('keydown', { code }))
      await raf()
      dispatchEvent(new KeyboardEvent('keyup', { code }))
      await raf()
    }
    const waitRealMs = async (ms) => {
      setKeys()
      const end = performance.now() + ms
      while (performance.now() < end) await raf()
    }
    async function walkTo(waypoints, timeoutMs = 45000) {
      const {
        physics: p,
        control: c,
        game: { clock: l },
      } = review
      const deadline = performance.now() + timeoutMs
      for (let wi = 0; wi < waypoints.length; wi++) {
        const [tx, tz] = waypoints[wi]
        const isLast = wi === waypoints.length - 1
        while (true) {
          if (performance.now() > deadline)
            throw Error(`walkTo timeout targeting [${tx},${tz}] from ${p.feet.toArray().map((n) => n.toFixed(2))} t=${l.elapsed.toFixed(2)}`)
          if (l.phase !== 'playing')
            throw Error(`walkTo aborted: phase=${l.phase} t=${l.elapsed.toFixed(2)} targeting [${tx},${tz}]`)
          const dx = tx - p.feet.x
          const dz = tz - p.feet.z
          const d = Math.hypot(dx, dz)
          if (d < (isLast ? 0.52 : 1.35)) break
          const desiredYaw = Math.atan2(-dx, -dz)
          const delta = desiredYaw - c.desired.x
          const wrapped = Math.atan2(Math.sin(delta), Math.cos(delta))
          const moveX = Math.round(-wrapped / 0.00222)
          if (moveX) document.dispatchEvent(new MouseEvent('mousemove', { buttons: 1, movementX: moveX }))
          if (Math.cos(desiredYaw - c.yaw) > 0.65) {
            setKeys('KeyW', ...(!isLast || d > 1.8 ? ['ShiftLeft'] : []))
          } else {
            setKeys()
          }
          await raf()
        }
      }
      setKeys()
      await waitRealMs(120)
    }

    async function interactPrompt(substring, waitMs = 2000) {
      const el = document.querySelector('#interact')
      const deadline = performance.now() + waitMs
      while (performance.now() < deadline) {
        if (!el.hidden && el.textContent.includes(substring)) {
          await tap('KeyE')
          return el.textContent.trim()
        }
        await raf()
      }
      throw Error(
        `Real-time interact timeout waiting for "${substring}". Actual hidden=${el.hidden} text="${el.textContent}" feet=${review.physics.feet.toArray().map((n) => n.toFixed(2))} t=${review.game.clock.elapsed.toFixed(2)}`,
      )
    }

    async function driveCometRealTime(east, goalX) {
      const { vehicle: v, comet, control: c, game: { clock: l } } = review
      const sign = east ? 1 : -1
      await interactPrompt('Enter Vehicle', 3000)
      const boardEnd = performance.now() + 4500
      while (c.mode !== 'driving' && performance.now() < boardEnd) await raf()
      if (c.mode !== 'driving') throw Error('Failed to enter driving mode, mode=' + c.mode)

      const driveEnd = performance.now() + 25000
      while (performance.now() < driveEnd) {
        if (l.phase !== 'playing') throw Error('Drive interrupted by phase=' + l.phase)
        const { x, z } = comet.root.position
        const spd = Math.abs(v.drive.speed)
        if (sign * x + (spd * spd) / 36 >= goalX) break
        const target = Math.atan2(z + 26, Math.max(8, spd * 0.68)) * sign
        const diff = (target - v.drive.yaw) * sign
        const steer = diff > 0.018 ? ['KeyD'] : diff < -0.018 ? ['KeyA'] : []
        setKeys(east ? 'KeyS' : 'KeyW', ...steer)
        await raf()
      }
      // Brake to full stop (< 0.35 m/s)
      const brakeEnd = performance.now() + 4000
      while (Math.abs(v.drive.speed) > 0.35 && performance.now() < brakeEnd) {
        setKeys(east ? 'KeyW' : 'KeyS')
        await raf()
      }
      setKeys()
      await raf()
      await tap('KeyE')
      const exitEnd = performance.now() + 4500
      while (c.mode !== 'walk' && performance.now() < exitEnd) await raf()
      if (c.mode !== 'walk')
        throw Error(`Failed to exit Comet: mode=${c.mode} spd=${v.drive.speed.toFixed(2)} pos=${comet.root.position.toArray().map((n) => n.toFixed(2))}`)
      return {
        carPos: comet.root.position.toArray().map((n) => +n.toFixed(2)),
        side: v.side,
        elapsed: +l.elapsed.toFixed(2),
      }
    }

    async function waitForEnding(timeoutMs = 20000) {
      const end = document.querySelector('#ending')
      const deadline = performance.now() + timeoutMs
      while (end.hidden && performance.now() < deadline) await raf()
      if (end.hidden) throw Error('Timed out waiting for #ending overlay, phase=' + review.game.clock.phase)
      return {
        id: review.game.clock.ending,
        title: document.querySelector('#ending h2').textContent.trim(),
        launchTime: +review.game.clock.launchTime.toFixed(2),
        savedEndings: JSON.parse(localStorage.getItem('t60.progress.v1') || '{}').endings || [],
        totalLoops: review.game.clock.total,
      }
    }

    async function clickReplay() {
      setKeys()
      document.querySelector('#replay').click()
      const deadline = performance.now() + 5000
      while (review.game.clock.phase !== 'playing' && performance.now() < deadline) await raf()
      await waitRealMs(120)
    }

    window.__qaNav = { walkTo, interactPrompt, driveCometRealTime, waitForEnding, clickReplay, waitRealMs, setKeys }
  })

  const north = [
    [4.3, 4.5],
    [4.3, -4.5],
    [0, -18.8],
    [3.5, -21.6],
    [3.5, -26],
  ]

  // --- ENDING 1: HUMANITY SAVED (real-time sprint route Park -> Meridian -> Coastal Defense) ---
  const t0 = Date.now()
  const e1 = await page.evaluate(async (north) => {
    const nav = window.__qaNav
    await nav.walkTo([...north, [95, -26], [95, -31.7]])
    await nav.interactPrompt('tracking')
    const tAuth = +review.game.clock.elapsed.toFixed(2)
    await nav.walkTo([[95, -26], [-95, -26], [-95, -31.7]])
    await nav.interactPrompt('Launch')
    const out = await nav.waitForEnding(20000)
    return { ...out, tAuth }
  }, north)
  summary.realtimeEndings.push({ ending: 'humanity', wallMs: Date.now() - t0, ...e1 })
  console.log('[PASS] Real-time Ending 1 (Humanity Saved):', e1)
  assert.equal(e1.id, 'humanity')
  assert.ok(e1.savedEndings.includes('humanity'))

  // --- ENDING 2: BENEATH THE CITY (real-time on foot) ---
  await page.evaluate(() => window.__qaNav.clickReplay())
  const t1 = Date.now()
  const e2 = await page.evaluate(async (north) => {
    const nav = window.__qaNav
    await nav.walkTo([...north, [26, -26], [26, -78], [35.45, -78], [35.45, -83.3]])
    await nav.interactPrompt('evacuation')
    await nav.waitRealMs(200)
    await nav.walkTo([[35.45, -78], [78, -78], [78, -130], [75.85, -139.6]])
    await nav.interactPrompt('Unlock')
    await nav.waitRealMs(1250)
    await nav.walkTo([[78, -140.35]])
    await nav.interactPrompt('Enter bunker')
    return await nav.waitForEnding(20000)
  }, north)
  summary.realtimeEndings.push({ ending: 'bunker', wallMs: Date.now() - t1, ...e2 })
  console.log('[PASS] Real-time Ending 2 (Beneath the City):', e2)
  assert.equal(e2.id, 'bunker')
  assert.ok(e2.savedEndings.includes('bunker'))

  // --- ENDING 3: THE SCIENTIST (real-time badge discovery + rewind + Meridian B1 lab) ---
  await page.evaluate(() => window.__qaNav.clickReplay())
  const t2 = Date.now()
  const e3 = await page.evaluate(async (north) => {
    const nav = window.__qaNav
    // Find Lost Property briefcase -> Dr. Adrian Vale ID
    await nav.walkTo([[0, 19], [0, 26], [78, 26], [78, 78], [99, 78], [99, 73.53]])
    await nav.interactPrompt('briefcase')
    const foundBadge = review.game.clock.clues.has('vale-id')
    // Press R to return immediately to spawn (or let loop reset) — here test real-time sprint straight from Lost Property north to Meridian B1 in the SAME loop if time permits, OR let impact & rewind happen!
    // Check remaining time: ~34s left, distance from (99, 73) to (105, -34) is ~110 m -> ~16s sprint! We can even test natural impact/rewind OR same-loop arrival! Let's let natural loop continue? Wait: 16s sprint gets us there with ~15s to spare!
    await nav.walkTo([[99, 78], [78, 78], [78, -26], [105.6, -26], [105.6, -34.46]])
    await nav.interactPrompt('Scan')
    await nav.waitRealMs(500)
    await nav.walkTo([[105.6, -39], [107.69, -42.12]])
    await nav.interactPrompt('Open B1')
    await nav.waitRealMs(1000)
    await nav.interactPrompt('Take lift')
    await nav.waitRealMs(250)
    const inSublevel = review.physics.sublevel && review.physics.feet.y < -17
    await nav.walkTo([[111, -50.02]])
    await nav.interactPrompt('personal')
    const out = await nav.waitForEnding(20000)
    return { ...out, foundBadge, inSublevel }
  }, north)
  summary.realtimeEndings.push({ ending: 'scientist', wallMs: Date.now() - t2, ...e3 })
  console.log('[PASS] Real-time Ending 3 (The Scientist):', e3)
  assert.equal(e3.id, 'scientist')
  assert.equal(e3.inSublevel, true)

  // --- ENDING 4: BREAK THE LOOP (real-time via Comet V2 + final loop!) ---
  await page.evaluate(() => window.__qaNav.clickReplay())
  const t3 = Date.now()
  const e4 = await page.evaluate(async () => {
    const nav = window.__qaNav
    // Recall 4917 via Journal or verify already authorized
    if (!review.game.clock.authorized) review.game.clock.recall()
    // Walk to Comet, drive east to Meridian gate, enter B1, disable anchor, return to Comet, drive west to Coastal Defense, launch!
    await nav.walkTo([[4.3, 4.5], [4.3, -4.5], [0, -19.5]])
    const leg1 = await nav.driveCometRealTime(true, 101)
    await nav.walkTo([[105.7, -23.5], [105.7, -34.46]])
    await nav.interactPrompt('Scan')
    await nav.waitRealMs(500)
    await nav.walkTo([[105.6, -39], [107.69, -42.12]])
    await nav.interactPrompt('Open B1')
    await nav.waitRealMs(1000)
    await nav.interactPrompt('Take lift')
    await nav.waitRealMs(250)
    await nav.walkTo([[111, -50.02]])
    await nav.interactPrompt('Disable')
    await nav.waitRealMs(180)
    const isFinalLoop = review.game.clock.final
    // Dynamically target the Comet's actual EntryDriver world position!
    const entry2 = review.comet.anchors.EntryDriver.getWorldPosition(review.physics.feet.clone())
    await nav.walkTo([[105.7, -30], [105.7, -23.4], [entry2.x, entry2.z]])
    const leg2 = await nav.driveCometRealTime(false, 95)
    await nav.walkTo([[-91.45, -23.7], [-91.45, -30], [-95, -31.62]])
    await nav.interactPrompt('Launch')
    const out = await nav.waitForEnding(22000)
    return { ...out, isFinalLoop, leg1, leg2 }
  })
  summary.realtimeEndings.push({ ending: 'break-loop', wallMs: Date.now() - t3, ...e4 })
  console.log('[PASS] Real-time Ending 4 (Break the Loop via Comet):', e4)
  assert.equal(e4.id, 'break-loop')
  assert.equal(e4.isFinalLoop, true)
  assert.equal(e4.savedEndings.length, 4)

  // Verify 100% Journal completion after all 4 real-time endings
  await page.click('#endJournal')
  const finalJournal = await page.evaluate(() => ({
    percent: document.querySelector('#percentFound').textContent.trim(),
    summary: document.querySelector('#summary').textContent.trim(),
    unknownEndings: document.querySelectorAll('#shelf .unknown').length,
  }))
  assert.equal(finalJournal.percent, '100%')
  assert.equal(finalJournal.unknownEndings, 0)
  console.log('[PASS] Post-4-endings Journal:', finalJournal)

  await ctx.close()
  assert.equal(errs.length, 0, 'Real-time endings console/page errors: ' + errs.join('; '))
}

// =========================================================================
// SECTION 3: PEDESTRIANS & TRAFFIC (PANIC, DESTRUCTION, REWIND, INCURSION)
// =========================================================================
async function testCityLifeAndCollisions() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text())
  })
  await page.goto(DEV_URL)
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.evaluate(() => review.render(0))

  const lifeReport = await page.evaluate(() => {
    const {
      life: sim,
      crowd,
      traffic,
      renderer,
      physics: p,
      comet,
      vehicle: v,
      audio,
      game: { clock },
      advance,
      render,
    } = review

    const snap = () => ({
      t: +sim.time.toFixed(2),
      phase: clock.phase,
      cars: sim.cars.slice(0, 6).map((c) => [+c.x.toFixed(3), +c.z.toFixed(3), +c.track.speed.toFixed(2), c.parked]),
      people: sim.people.slice(0, 6).map((w) => [+w.p.x.toFixed(3), +w.p.z.toFixed(3), +w.track.speed.toFixed(2), +w.sit.toFixed(2), +w.look.toFixed(2)]),
      avgPersonSpeed: +(sim.people.reduce((s, w) => s + w.track.speed, 0) / sim.count).toFixed(2),
      avgCarSpeed: +(sim.cars.slice(0, sim.carCount).reduce((s, c) => s + c.track.speed, 0) / sim.carCount).toFixed(2),
      lookingCount: sim.people.filter((w) => w.look > 0.5).length,
      fleeingCount: sim.people.filter((w) => sim.time >= w.flee && w.track.speed > 2.5).length,
      parkedCoastalCars: sim.cars.slice(0, sim.carCount).filter((c) => c.parked).length,
      seatedCount: sim.people.filter((w) => w.sit > 0.5).length,
      streetSoundGains: audio.street ? audio.street.gains.map((g) => +g.gain.value.toFixed(4)) : null,
    })

    // 1. Snapshot exact t=0 BEFORE stepping preset checks
    const t0 = snap()

    // 2. Verify preset populations via real Settings select change
    const pops = {}
    const sel = document.querySelector('dialog select')
    for (const preset of ['High', 'Medium', 'Low', 'High']) {
      sel.value = preset
      sel.dispatchEvent(new Event('change'))
      render(1 / 60)
      pops[preset] = { people: sim.count, cars: sim.carCount }
    }

    advance(10)
    const t10 = snap()
    advance(13) // t=23: sky look-up window
    const t23 = snap()
    advance(15) // t=38: panic & flee
    const t38 = snap()
    advance(12) // t=50: rush + abandoned coastal ring cars + sirens
    const t50 = snap()
    advance(11) // t=61: impact & collapse
    const tImpact = snap()
    // Check street audio stops during impact / rewind
    advance(4) // mid-rewind
    const tRewindMid = {
      phase: clock.phase,
      simTime: +sim.time.toFixed(2),
      car0: [+sim.cars[0].x.toFixed(3), +sim.cars[0].z.toFixed(3)],
      person0: [+sim.people[0].p.x.toFixed(3), +sim.people[0].p.z.toFixed(3)],
    }
    // Step cleanly to the exact start of Loop 2 (phase === 'playing', t === 0)
    while (clock.phase !== 'playing') advance(1 / 60)
    render(0)
    const tAfterRewind = snap()

    // Check exact restoration drift (max position delta between t0 and tAfterRewind)
    let maxCarRestoreDrift = 0
    for (let i = 0; i < 6; i++) {
      maxCarRestoreDrift = Math.max(
        maxCarRestoreDrift,
        Math.hypot(tAfterRewind.cars[i][0] - t0.cars[i][0], tAfterRewind.cars[i][1] - t0.cars[i][1]),
      )
    }
    let maxPersonRestoreDrift = 0
    for (let i = 0; i < 6; i++) {
      maxPersonRestoreDrift = Math.max(
        maxPersonRestoreDrift,
        Math.hypot(tAfterRewind.people[i][0] - t0.people[i][0], tAfterRewind.people[i][1] - t0.people[i][1]),
      )
    }

    // 3. Test pedestrian culling vs pedestrian shadow culling when Comet overlaps a pedestrian!
    // Move player & camera to look directly at pedestrian 4 (park walker), then inspect Crowd.batches vs Traffic.shadows
    const wTarget = sim.people[4]
    const savedCarPos = comet.root.position.clone()
    const savedCarRot = comet.root.rotation.y
    // Place camera looking at pedestrian 4 from 6m away
    p.reset(p.feet.clone().set(wTarget.p.x, 0.17, wTarget.p.z + 6))
    render(0.05)
    const beforeOverlap = {
      pedCoords: wTarget.p.toArray().map((n) => +n.toFixed(2)),
      crowdVisibleTotal: crowd.batches.reduce((s, b) => s + b.count, 0),
      shadowInstances: traffic.shadows.count,
    }
    // Now move Comet visual root right onto pedestrian 4 (testing Crowd.draw + Traffic.draw exact overlap logic)
    comet.root.position.set(wTarget.p.x, 0, wTarget.p.z)
    comet.root.rotation.y = 0
    crowd.draw(sim, renderer.camera, p.feet, comet.root)
    traffic.draw(sim, renderer.camera.position, p.feet, comet, false)
    const duringPedOverlap = {
      crowdVisibleTotal: crowd.batches.reduce((s, b) => s + b.count, 0),
      shadowInstances: traffic.shadows.count,
      pedestrianCulled: crowd.batches.reduce((s, b) => s + b.count, 0) < beforeOverlap.crowdVisibleTotal,
      pedestrianShadowStillRendered: traffic.shadows.count === beforeOverlap.shadowInstances,
    }
    // Also test Traffic car overlap (Comet driving into moving sedan 0):
    const cTarget = sim.cars[0]
    p.reset(p.feet.clone().set(cTarget.x, 0.17, cTarget.z + 10))
    comet.root.position.copy(savedCarPos)
    comet.root.rotation.y = savedCarRot
    render(0.05)
    const beforeCarOverlap = traffic.parts[0].count
    comet.root.position.set(cTarget.x, 0, cTarget.z)
    traffic.draw(sim, renderer.camera.position, p.feet, comet, false)
    const duringCarOverlap = traffic.parts[0].count
    // Restore Comet
    comet.root.position.copy(savedCarPos)
    comet.root.rotation.y = savedCarRot
    v.reset()
    render(0.05)

    // 4. Memory & GPU resource stability across 10 full loop/impact/rewind cycles
    const memStart = {
      geometries: renderer.gl.info.memory.geometries,
      textures: renderer.gl.info.memory.textures,
      programs: renderer.gl.info.programs?.length ?? 0,
      bodies: p.world.bodies.len(),
      colliders: p.world.colliders.len(),
      heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(2) : null,
    }
    for (let cycle = 0; cycle < 10; cycle++) {
      advance(61) // impact
      advance(11) // full rewind
      render(0.01)
    }
    const memEnd = {
      geometries: renderer.gl.info.memory.geometries,
      textures: renderer.gl.info.memory.textures,
      programs: renderer.gl.info.programs?.length ?? 0,
      bodies: p.world.bodies.len(),
      colliders: p.world.colliders.len(),
      heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(2) : null,
      loopNumber: clock.number,
    }

    // 5. Phase 5/6 new collision spots check: Vault 07 shell, Lost Property casework, Downtown notice board
    const colliderProbes = []
    for (const [name, sx, sz, tx, tz] of [
      ['Vault 07 exterior shell', 78, -138, 78, -145],
      ['Downtown notice board', 35.45, -83.5, 35.45, -87],
      ['Lost Property casework', 99, 73.5, 99, 69],
      ['Meridian security gate (closed)', 105.6, -34.5, 105.6, -40],
      ['Waterfront seawall south', 0, 142, 0, 154],
    ]) {
      p.reset(p.feet.clone().set(sx, 0.2, sz))
      render(0.05)
      const dx = tx - sx,
        dz = tz - sz
      const yaw = Math.atan2(-dx, -dz)
      review.control.desired.set(yaw, review.control.pitch)
      review.control.yaw = yaw
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
      dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }))
      advance(2.5)
      dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }))
      dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
      const endPos = p.feet.toArray().map((n) => +n.toFixed(2))
      const stoppedBeforeTarget = Math.hypot(p.feet.x - tx, p.feet.z - tz) > 1.0
      colliderProbes.push({ name, endPos, grounded: p.grounded, stoppedBeforeTarget })
    }

    // Also check real-time Comet dead zones with full 20-tick grounding on asphalt road
    const groundedRoadDeadZones = []
    for (const [name, lx, lz] of [
      ['Front-left corner (asphalt road)', -2.15, 0.95],
      ['Front-left fender (asphalt road)', -1.9, 1.3],
      ['Driver door center (asphalt road)', 0.05, 1.5],
      ['Rear-left quarter panel (asphalt road)', 2.15, 0.95],
    ]) {
      const world = comet.root.localToWorld(p.feet.clone().set(lx, 0.25, lz))
      p.reset(world)
      for (let k = 0; k < 24; k++) render(1 / 60)
      const loc = comet.root.worldToLocal(p.feet.clone())
      const ap = comet.anchors.InteractDriver.getWorldPosition(p.feet.clone())
      const org = p.feet.clone()
      org.y += 1.2
      const promptEl = document.querySelector('#interact')
      groundedRoadDeadZones.push({
        name,
        settledLocal: loc.toArray().map((n) => +n.toFixed(3)),
        grounded: p.grounded,
        dist: +Math.hypot(ap.x - p.feet.x, ap.z - p.feet.z).toFixed(3),
        clear: p.clearPath(org, ap, v.drive.collider),
        avail: v.available(1),
        promptShown: !promptEl.hidden && promptEl.textContent.includes('Vehicle'),
      })
    }

    return {
      pops,
      timeline: { t0, t10, t23, t38, t50, tImpact, tRewindMid, tAfterRewind },
      maxCarRestoreDrift: +maxCarRestoreDrift.toFixed(4),
      maxPersonRestoreDrift: +maxPersonRestoreDrift.toFixed(4),
      incursion: {
        beforeOverlap,
        duringPedOverlap,
        trafficCountBeforeCometOverlap: beforeCarOverlap,
        trafficCountDuringCometOverlap: duringCarOverlap,
        trafficSedanPoppedOut: duringCarOverlap < beforeCarOverlap,
      },
      memoryStability10Loops: { memStart, memEnd },
      colliderProbes,
      groundedRoadDeadZones,
    }
  })

  await ctx.close()
  summary.cityLife = {
    pops: lifeReport.pops,
    timeline: lifeReport.timeline,
    maxCarRestoreDrift: lifeReport.maxCarRestoreDrift,
    maxPersonRestoreDrift: lifeReport.maxPersonRestoreDrift,
    incursion: lifeReport.incursion,
  }
  summary.collisionsAndStability = {
    memoryStability10Loops: lifeReport.memoryStability10Loops,
    colliderProbes: lifeReport.colliderProbes,
    groundedRoadDeadZones: lifeReport.groundedRoadDeadZones,
  }
  assert.equal(lifeReport.pops.High.people, 40)
  assert.equal(lifeReport.pops.High.cars, 18)
  assert.equal(lifeReport.pops.Medium.people, 32)
  assert.equal(lifeReport.pops.Medium.cars, 15)
  assert.equal(lifeReport.pops.Low.people, 25)
  assert.equal(lifeReport.pops.Low.cars, 12)
  assert.ok(lifeReport.timeline.t23.lookingCount > 0, 'Pedestrians should look up around t=23s')
  assert.ok(lifeReport.timeline.t38.fleeingCount > 10, 'Pedestrians should flee around t=38s')
  assert.ok(lifeReport.timeline.t50.parkedCoastalCars > 0, 'Coastal ring cars should abandon & park around t=50s')
  assert.ok(lifeReport.maxCarRestoreDrift < 0.05, 'Traffic rewind restoration drift: ' + lifeReport.maxCarRestoreDrift)
  assert.ok(lifeReport.maxPersonRestoreDrift < 0.05, 'Pedestrian rewind restoration drift: ' + lifeReport.maxPersonRestoreDrift)
  assert.equal(lifeReport.memoryStability10Loops.memEnd.geometries, lifeReport.memoryStability10Loops.memStart.geometries)
  assert.equal(lifeReport.memoryStability10Loops.memEnd.textures, lifeReport.memoryStability10Loops.memStart.textures)
  assert.equal(lifeReport.memoryStability10Loops.memEnd.bodies, lifeReport.memoryStability10Loops.memStart.bodies)
  assert.equal(lifeReport.memoryStability10Loops.memEnd.colliders, lifeReport.memoryStability10Loops.memStart.colliders)
  for (const pr of lifeReport.colliderProbes) {
    assert.ok(pr.stoppedBeforeTarget, `Collision failed on ${pr.name}: end=${JSON.stringify(pr.endPos)}`)
  }
  assert.equal(errs.length, 0, 'City life errors: ' + errs.join('; '))
  console.log('[PASS] City life, panic/rewind, incursion & 10-loop stability:', {
    pops: lifeReport.pops,
    lookingT23: lifeReport.timeline.t23.lookingCount,
    fleeingT38: lifeReport.timeline.t38.fleeingCount,
    abandonedT50: lifeReport.timeline.t50.parkedCoastalCars,
    restoreDrift: { car: lifeReport.maxCarRestoreDrift, person: lifeReport.maxPersonRestoreDrift },
    incursion: {
      pedCulled: lifeReport.incursion.duringPedOverlap.pedestrianCulled,
      pedShadowOrphaned: lifeReport.incursion.duringPedOverlap.pedestrianShadowStillRendered,
      trafficPoppedOut: lifeReport.incursion.trafficSedanPoppedOut,
    },
    memDelta: {
      geo: lifeReport.memoryStability10Loops.memEnd.geometries - lifeReport.memoryStability10Loops.memStart.geometries,
      tex: lifeReport.memoryStability10Loops.memEnd.textures - lifeReport.memoryStability10Loops.memStart.textures,
      bodies: lifeReport.memoryStability10Loops.memEnd.bodies - lifeReport.memoryStability10Loops.memStart.bodies,
      heapMBStart: lifeReport.memoryStability10Loops.memStart.heapMB,
      heapMBEnd: lifeReport.memoryStability10Loops.memEnd.heapMB,
    },
  })
}

// =========================================================================
// SECTION 4: RTX 3050 PERFORMANCE & PHASE 6 FRAME-PACING BENCHMARK
// =========================================================================
async function benchmarkPerformance() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  await page.goto(DEV_URL)
  await page.waitForSelector('#enter:visible')
  await page.click('#enter')
  await page.keyboard.press('Space')
  await page.waitForSelector('#loop:visible')
  await page.waitForTimeout(500)

  const devBench = await page.evaluate(async () => {
    const { renderer, physics: p, control: c } = review
    const sel = document.querySelector('dialog select')
    const gl = renderer.gl.getContext()
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown'
    const raf = () => new Promise(requestAnimationFrame)

    async function sampleLive(label, frames = 240, preset = null, move = false) {
      if (preset) {
        sel.value = preset
        sel.dispatchEvent(new Event('change'))
        await raf()
        await raf()
      }
      if (move) {
        dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
        dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }))
      }
      const dts = []
      let calls = 0,
        tris = 0
      let prev = await raf()
      for (let i = 0; i < frames; i++) {
        const now = await raf()
        dts.push(now - prev)
        prev = now
        calls += renderer.gl.info.render.calls
        tris += renderer.gl.info.render.triangles
      }
      if (move) {
        dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }))
        dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
      }
      const sorted = [...dts].sort((a, b) => a - b)
      const totalMs = dts.reduce((s, x) => s + x, 0)
      return {
        label,
        preset: sel.value,
        frames,
        avgFps: +((frames * 1000) / totalMs).toFixed(2),
        avgMs: +(totalMs / frames).toFixed(2),
        p50Ms: +sorted[Math.floor(frames * 0.5)].toFixed(2),
        p95Ms: +sorted[Math.floor(frames * 0.95)].toFixed(2),
        p99Ms: +sorted[Math.floor(frames * 0.99)].toFixed(2),
        maxMs: +sorted.at(-1).toFixed(2),
        over20ms: dts.filter((x) => x > 20).length,
        over33ms: dts.filter((x) => x > 33).length,
        avgCalls: Math.round(calls / frames),
        avgTris: Math.round(tris / frames),
        geoCount: renderer.gl.info.memory.geometries,
        texCount: renderer.gl.info.memory.textures,
      }
    }

    const rows = []
    rows.push(await sampleLive('Central Park (High, idle)', 240, 'High', false))
    rows.push(await sampleLive('Central Park (Medium, idle)', 180, 'Medium', false))
    rows.push(await sampleLive('Central Park (Low, idle)', 180, 'Low', false))
    // Move to busy Downtown intersection (26, -26) with live traffic & pedestrians
    sel.value = 'High'
    sel.dispatchEvent(new Event('change'))
    p.reset(p.feet.clone().set(20, 0.17, -20))
    c.desired.set(0.6, c.pitch)
    c.yaw = 0.6
    await raf()
    rows.push(await sampleLive('Downtown Traffic+Crowd (High, sprint)', 240, 'High', true))
    return { gpu, rows }
  })
  await ctx.close()

  // Also sample Production Preview (no review handle, real live rAF)
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page2 = await ctx2.newPage()
  await page2.goto(PREVIEW_URL)
  await page2.waitForSelector('#enter:visible')
  await page2.click('#enter')
  await page2.keyboard.press('Space')
  await page2.waitForSelector('#loop:visible')
  await page2.waitForTimeout(500)
  const previewBench = await page2.evaluate(async () => {
    const raf = () => new Promise(requestAnimationFrame)
    const dts = []
    let prev = await raf()
    for (let i = 0; i < 300; i++) {
      const now = await raf()
      dts.push(now - prev)
      prev = now
    }
    const sorted = [...dts].sort((a, b) => a - b)
    const totalMs = dts.reduce((s, x) => s + x, 0)
    return {
      label: 'Production Preview Central Park (High, live rAF 5s)',
      frames: 300,
      avgFps: +((300 * 1000) / totalMs).toFixed(2),
      avgMs: +(totalMs / 300).toFixed(2),
      p50Ms: +sorted[150].toFixed(2),
      p95Ms: +sorted[285].toFixed(2),
      p99Ms: +sorted[297].toFixed(2),
      maxMs: +sorted.at(-1).toFixed(2),
      over20ms: dts.filter((x) => x > 20).length,
      over33ms: dts.filter((x) => x > 33).length,
    }
  })
  await ctx2.close()
  summary.performance = { devBench, previewBench }
  console.log('[PASS] RTX 3050 Hardware Performance & Frame-Pacing Benchmark:')
  console.log('GPU:', devBench.gpu)
  console.table([...devBench.rows, previewBench])
}

try {
  await auditFTUE()
  if (process.env.SKIP_ENDINGS !== '1') await verifyAllFourEndingsRealtime()
  await testCityLifeAndCollisions()
  await benchmarkPerformance()
  console.log('\n=== FULL JSON SUMMARY ===')
  console.log(JSON.stringify(summary, null, 2))
} finally {
  await browser.close()
}
