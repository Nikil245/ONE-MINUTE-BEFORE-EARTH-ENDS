#!/usr/bin/env node
/**
 * T-60 Phase 4 Independent Gameplay, Edge-Case & Exploit QA Suite (Task 2: Groups A-E).
 * Uses isolated Playwright browser contexts so personal localStorage saves stay untouched.
 * Does NOT modify any production source, assets, or existing tests.
 *
 * Usage:
 *   node tests/gemini-phase4-qa/phase4-gameplay-qa.mjs
 *   DEV_URL=http://127.0.0.1:5173/ PREVIEW_URL=http://127.0.0.1:4173/ node tests/gemini-phase4-qa/phase4-gameplay-qa.mjs
 */

import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const DEV_URL = process.env.DEV_URL || 'http://127.0.0.1:5173/'
const PREVIEW_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/'
const CHROME = process.env.CHROME || '/usr/bin/google-chrome'
const OUT_JSON = process.env.OUT_JSON || ''

const report = {
  timestamp: new Date().toISOString(),
  devUrl: DEV_URL,
  previewUrl: PREVIEW_URL,
  gpu: 'unknown',
  groups: { A: [], B: [], C: [], D: [], E: [] },
  findings: [],
  consoleErrors: [],
  consoleWarnings: [],
  pageErrors: [],
  failedRequests: [],
}

function record(group, id, title, status, detail = '') {
  report.groups[group].push({ id, title, status, detail })
  const tag = status === 'PASS' ? 'PASS' : status === 'WARN' ? 'WARN' : 'FAIL'
  console.log(`  [${tag}] ${id} ${title}${detail ? ` — ${detail}` : ''}`)
}

async function launchBrowser() {
  return chromium.launch({
    executablePath: CHROME,
    args: [
      '--enable-gpu',
      '--use-gl=angle',
      '--use-angle=gl',
      '--ignore-gpu-blocklist',
      '--enable-precise-memory-info',
    ],
  })
}

async function openIsolatedPage(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  const logs = { errors: [], warnings: [], pageErrors: [], failed: [] }
  page.on('console', (m) => {
    if (m.type() === 'error') logs.errors.push(m.text())
    if (m.type() === 'warning') logs.warnings.push(m.text())
  })
  page.on('pageerror', (e) => logs.pageErrors.push(e.message))
  page.on('requestfailed', (r) => logs.failed.push(`${r.url()} (${r.failure()?.errorText})`))
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#enter:visible', { timeout: 25000 })
  return { ctx, page, logs }
}

async function enterAndSkip(page, manualPause = true) {
  if (manualPause) await page.evaluate(() => window.review?.pause(true))
  await page.locator('#enter').click()
  if (manualPause) {
    await page.evaluate(() => window.review.render(0.05))
  } else {
    await page.waitForTimeout(100)
  }
  await page.keyboard.press('Space')
  if (manualPause) await page.evaluate(() => window.review.render(0))
}

async function main() {
  console.log('=== T-60 Phase 4 Independent QA Suite (Groups A-E) ===')
  const browser = await launchBrowser()

  try {
    // =========================================================================
    // SESSION 1: Clean FTUE + Real-Time Wall-Clock Countdown (A1, A2, D11)
    // =========================================================================
    console.log('\n--- Group A: Countdown & Timing ---')
    {
      const { ctx, page, logs } = await openIsolatedPage(browser, DEV_URL)
      report.gpu = await page.evaluate(() => {
        const gl = review.renderer.gl.getContext()
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
      })
      console.log(`  GPU: ${report.gpu}`)

      // A1 & D11: Fresh profile title screen, intro does not start countdown
      const preEnter = await page.evaluate(() => ({
        phase: review.game.clock.phase,
        loopHidden: document.querySelector('#loop').hidden,
        lsKeys: Object.keys(localStorage),
        hasEnter: !document.querySelector('#enter').hidden,
      }))
      await page.locator('#enter').click()
      await page.waitForTimeout(350)
      const midIntro = await page.evaluate(() => ({
        phase: review.game.clock.phase,
        mode: review.control.mode,
        loopHidden: document.querySelector('#loop').hidden,
        skipVisible: !document.querySelector('#skip').hidden,
      }))
      await page.keyboard.press('Space')
      await page.waitForTimeout(80)
      const postSkip = await page.evaluate(() => ({
        phase: review.game.clock.phase,
        mode: review.control.mode,
        remaining: review.game.clock.remaining,
        clockText: document.querySelector('#clock strong').textContent,
        objective: document.querySelector('#objective').textContent.trim(),
        loopNum: review.game.clock.number,
      }))
      record(
        'A',
        'A1',
        'Initial countdown starts at 01:00 only after intro ends/skips',
        preEnter.phase === 'intro' &&
          preEnter.loopHidden &&
          midIntro.phase === 'intro' &&
          midIntro.mode === 'intro' &&
          postSkip.phase === 'playing' &&
          postSkip.remaining > 59.5 &&
          postSkip.loopNum === 1
          ? 'PASS'
          : 'FAIL',
        `midIntro=${midIntro.phase}/${midIntro.mode}, postSkip=${postSkip.phase} rem=${postSkip.remaining.toFixed(2)}s text=${postSkip.clockText}`,
      )
      record(
        'D',
        'D11',
        'New player isolated profile clean state (no prior save leak)',
        !preEnter.lsKeys.includes('t60.progress.v1') &&
          postSkip.loopNum === 1 &&
          postSkip.objective.includes('Meridian Research')
          ? 'PASS'
          : 'FAIL',
        `initialStorage=[${preEnter.lsKeys.join(',')}], objective="${postSkip.objective}"`,
      )

      // A2: Real-time wall-clock elapsed accuracy over ~4.0 seconds of live rAF
      const t0 = await page.evaluate(() => ({ wall: performance.now(), elapsed: review.game.clock.elapsed }))
      await page.waitForTimeout(4000)
      const t1 = await page.evaluate(() => ({ wall: performance.now(), elapsed: review.game.clock.elapsed }))
      const wallSec = (t1.wall - t0.wall) / 1000
      const gameSec = t1.elapsed - t0.elapsed
      const driftMs = Math.abs(wallSec - gameSec) * 1000
      record(
        'A',
        'A2',
        'Real-time elapsed gameplay duration matches wall clock',
        driftMs < 100 ? 'PASS' : 'FAIL',
        `wall=${wallSec.toFixed(3)}s, game=${gameSec.toFixed(3)}s, drift=${driftMs.toFixed(1)}ms`,
      )

      // Now run deterministic A3..A10 inside this clean session
      await page.evaluate(() => review.pause(true))
      const aRes = await page.evaluate(async () => {
        const {
          game: { clock: l },
          render,
          advance,
          control: c,
        } = review
        const key = (code) => {
          dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
          dispatchEvent(new KeyboardEvent('keyup', { code }))
        }
        const out = {}

        // A3: 30, 60, 144 Hz deterministic Timeline accuracy
        const hzStats = []
        let hzOk = true
        for (const hz of [30, 60, 144]) {
          const clk = new l.constructor()
          let activeSum = 0
          let hits = 0
          clk.change = (p) => {
            if (p === 'impact') hits++
          }
          clk.begin()
          for (let i = 0; i < 60 * hz - 1; i++) clk.advance(1 / hz, (d) => (activeSum += d))
          const beforeOk = clk.phase === 'playing' && Math.abs(clk.remaining - 1 / hz) < 1e-7
          clk.advance(1 / hz, (d) => (activeSum += d))
          const atOk = clk.phase === 'impact' && hits === 1 && Math.abs(activeSum - 60) < 1e-7
          // Extra frames in impact must not duplicate impact
          clk.advance(0.5, () => {})
          const noDup = hits === 1
          if (!beforeOk || !atOk || !noDup) hzOk = false
          hzStats.push(`${hz}Hz:sum=${activeSum.toFixed(6)},hits=${hits}`)
        }
        out.A3 = { ok: hzOk, detail: hzStats.join('; ') }

        // A4: Settings pause
        const remBeforeSet = l.remaining
        key('Tab')
        const modalOpen = document.querySelector('dialog').open
        advance(12)
        const remDuringSet = l.remaining
        document.querySelector('dialog').close()
        await new Promise((r) => setTimeout(r, 40))
        render(0.5)
        const remAfterSet = l.remaining
        out.A4 = {
          ok: modalOpen && remDuringSet === remBeforeSet && Math.abs(remBeforeSet - remAfterSet - 0.5) < 1e-6,
          detail: `before=${remBeforeSet.toFixed(3)}, paused=${remDuringSet.toFixed(3)}, after0.5s=${remAfterSet.toFixed(3)}`,
        }

        // A5: Focus loss pause
        c.keys.add('KeyW')
        const remBeforeBlur = l.remaining
        dispatchEvent(new Event('blur'))
        const keysCleared = c.keys.size === 0
        advance(15)
        const remBlur = l.remaining
        dispatchEvent(new Event('focus'))
        render(0.25)
        const remFocus = l.remaining
        out.A5 = {
          ok: keysCleared && remBlur === remBeforeBlur && Math.abs(remBeforeBlur - remFocus - 0.25) < 1e-6,
          detail: `keysCleared=${keysCleared}, remBlur=${remBlur.toFixed(3)}, remFocus=${remFocus.toFixed(3)}`,
        }

        // A6: Hidden tab pause
        const remBeforeHide = l.remaining
        Object.defineProperty(document, 'hidden', { configurable: true, value: true })
        document.dispatchEvent(new Event('visibilitychange'))
        advance(20)
        const remHidden = l.remaining
        delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))
        render(0.25)
        const remVis = l.remaining
        out.A6 = {
          ok: remHidden === remBeforeHide && Math.abs(remBeforeHide - remVis - 0.25) < 1e-6,
          detail: `remHidden=${remHidden.toFixed(3)}, remVis=${remVis.toFixed(3)}`,
        }

        // A7: Repeated pause/resume (15x Settings + 10x blur/focus)
        // Wait for native async <dialog> 'close' event so modal.onclose fires cleanly
        const closeDialog = () =>
          new Promise((resolve) => {
            const dlg = document.querySelector('dialog')
            if (!dlg.open) return resolve()
            dlg.addEventListener('close', () => resolve(), { once: true })
            dlg.close()
          })
        const remStart = l.remaining
        let expectedElapsed = 0
        for (let i = 0; i < 15; i++) {
          key('Tab')
          advance(1.5)
          await closeDialog()
          render(0.1)
          expectedElapsed += 0.1
        }
        for (let i = 0; i < 10; i++) {
          dispatchEvent(new Event('blur'))
          advance(1.0)
          dispatchEvent(new Event('focus'))
          render(0.05)
          expectedElapsed += 0.05
        }
        const driftRepeat = Math.abs(remStart - l.remaining - expectedElapsed)
        out.A7 = {
          ok: driftRepeat < 1e-6 && !l.paused,
          detail: `expected=${expectedElapsed.toFixed(2)}s, actual=${(remStart - l.remaining).toFixed(6)}s, drift=${driftRepeat.toExponential(2)}s`,
        }

        // A8 & A9: Zero-time boundary & duplicate impact prevention
        const clkZ = new l.constructor()
        let zHits = 0
        clkZ.change = (p) => {
          if (p === 'impact') zHits++
        }
        clkZ.begin()
        clkZ.discover()
        clkZ.advance(59.999, () => {})
        const at1msPlaying = clkZ.phase === 'playing' && clkZ.remaining > 0
        clkZ.advance(0.001, () => {})
        const atZeroImpact = clkZ.phase === 'impact' && zHits === 1
        const launchAtZeroBlocked = clkZ.launch() === false
        clkZ.advance(0.5, () => {})
        clkZ.advance(0.5, () => {})
        const noDupImpact = zHits === 1 && clkZ.impacts === 1
        out.A8 = {
          ok: at1msPlaying && atZeroImpact && launchAtZeroBlocked,
          detail: `at1ms=${at1msPlaying}, atZeroImpact=${atZeroImpact}, launchBlockedAtZero=${launchAtZeroBlocked}`,
        }
        out.A9 = {
          ok: noDupImpact,
          detail: `impactEvents=${zHits}, clock.impacts=${clkZ.impacts}`,
        }

        // A10: Unclamped dt spike test (single dt=75s stall frame!)
        const clkSpike = new l.constructor()
        const phasesSeen = []
        clkSpike.change = (p) => phasesSeen.push(p)
        clkSpike.begin()
        let playCalls = 0
        clkSpike.advance(75, () => {
          playCalls++
        })
        out.A10 = {
          unclamped: phasesSeen.includes('respawning') || phasesSeen.length > 2,
          phasesSeen,
          finalPhase: clkSpike.phase,
          finalNumber: clkSpike.number,
          finalElapsed: clkSpike.elapsed,
          playCalls,
        }

        return out
      })

      record('A', 'A3', '30/60/144 Hz simulation exact 60s countdown', aRes.A3.ok ? 'PASS' : 'FAIL', aRes.A3.detail)
      record('A', 'A4', 'Settings pause and resume', aRes.A4.ok ? 'PASS' : 'FAIL', aRes.A4.detail)
      record('A', 'A5', 'Window blur/focus pause and key clearing', aRes.A5.ok ? 'PASS' : 'FAIL', aRes.A5.detail)
      record('A', 'A6', 'Hidden tab visibilitychange pause and resume', aRes.A6.ok ? 'PASS' : 'FAIL', aRes.A6.detail)
      record('A', 'A7', 'Repeated pause/resume (25 cycles) zero drift', aRes.A7.ok ? 'PASS' : 'FAIL', aRes.A7.detail)
      record('A', 'A8', 'Zero-time boundary (1ms playable, 0ms impact)', aRes.A8.ok ? 'PASS' : 'FAIL', aRes.A8.detail)
      record('A', 'A9', 'Duplicate impact prevention', aRes.A9.ok ? 'PASS' : 'FAIL', aRes.A9.detail)
      record(
        'A',
        'A10',
        'Large single-frame dt stall handling (dt=75s probe)',
        aRes.A10.unclamped ? 'WARN' : 'PASS',
        `unclamped=${aRes.A10.unclamped}, phases=[${aRes.A10.phasesSeen.join('->')}], final=${aRes.A10.finalPhase} loop=${aRes.A10.finalNumber}`,
      )
      if (aRes.A10.unclamped) {
        report.findings.push({
          id: 'FIND-DT-SPIKE',
          detail: `main.ts/Timeline.advance does not clamp large single-frame dt; dt=75s jumped across [${aRes.A10.phasesSeen.join('->')}] in one tick.`,
        })
      }

      report.consoleErrors.push(...logs.errors)
      report.consoleWarnings.push(...logs.warnings)
      report.pageErrors.push(...logs.pageErrors)
      report.failedRequests.push(...logs.failed)
      await ctx.close()
    }

    // =========================================================================
    // SESSION 2: Asteroid, Destruction & Time Reversal (Groups B & C)
    // =========================================================================
    console.log('\n--- Groups B & C: Asteroid, Destruction & Time Reversal ---')
    {
      const { ctx, page, logs } = await openIsolatedPage(browser, DEV_URL)
      await enterAndSkip(page, true)

      const bc = await page.evaluate(async () => {
        const {
          game: { clock: l },
          physics: p,
          control: c,
          hero: h,
          renderer: r,
          comet,
          vehicle: v,
          render,
          advance,
          audio,
          k,
          effects,
        } = review
        const key = (code) => {
          dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
          dispatchEvent(new KeyboardEvent('keyup', { code }))
        }
        const waitMs = (ms) => new Promise((res) => setTimeout(res, ms))
        const out = {}

        // Capture baseline matrices of ALL 6 collapsing towers (all parts!)
        const snapshotTowers = () => {
          const m = comet.root.matrix.clone()
          return k.towers.map((tw) =>
            tw.parts.map((pt) => {
              pt.mesh.getMatrixAt(pt.index, m)
              return Array.from(m.elements).map((x) => +x.toFixed(5))
            }),
          )
        }
        const intactAll = JSON.stringify(snapshotTowers())

        // B3: Progressive countdown milestones
        const prog = {}
        render(25)
        prog.t25 = {
          rockVis: effects.rock.body.visible,
          alarm: effects.alarm.value,
          alert: document.querySelector('#clock').dataset.alert,
        }
        render(10) // t = 35
        prog.t35 = { alert: document.querySelector('#clock').dataset.alert, sun: r.sun.intensity }
        render(16) // t = 51
        prog.t51 = {
          alert: document.querySelector('#clock').dataset.alert,
          ashVis: effects.ash.visible,
          ashCount: effects.ash.count,
          rockY: effects.rock.body.position.y,
          rockScale: effects.rock.body.scale.x,
        }
        out.B3 = {
          ok:
            prog.t25.rockVis &&
            prog.t25.alarm > 0 &&
            prog.t35.alert === 'gold' &&
            prog.t51.alert === 'red' &&
            prog.t51.ashVis &&
            prog.t51.ashCount > 0,
          detail: `t25(rock=${prog.t25.rockVis},alarm=${prog.t25.alarm.toFixed(2)}), t35(${prog.t35.alert}), t51(${prog.t51.alert},ash=${prog.t51.ashCount},rockR=${prog.t51.rockScale.toFixed(1)}m)`,
        }

        // B1: Asteroid visibility / bearing across 6 districts at t = 51s
        const districts = [
          ['Park', 0, 0.171, 6.9, 0],
          ['BridgeAve', 0, 0.171, -60, 0],
          ['Meridian', 95, 0.171, -31.5, 0.45],
          ['Coastal', -95, 0.171, -31.5, -0.45],
          ['Waterfront', 0, 0.171, -142, 0],
          ['Residential', 104, 0.171, 78, 0.2],
        ]
        const distRes = []
        let allReachable = true
        for (const [name, x, y, z, yaw] of districts) {
          p.reset(p.feet.clone().set(x, y, z))
          c.desired.set(yaw, 0.25)
          render(0.05)
          // Check projection of asteroid to NDC
          const ndc = effects.rock.body.position.clone().project(r.camera)
          const onScreen = ndc.z < 1 && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1
          const bearingShown = !document.querySelector('#bearing').hidden
          if (!effects.rock.body.visible || (!onScreen && !bearingShown)) allReachable = false
          distRes.push(`${name}:${onScreen ? 'onScreen' : 'bearing'}`)
        }
        // Test looking south (away from asteroid) shows bearing arrow
        c.desired.set(Math.PI, 0)
        render(0.05)
        const awayBearing = !document.querySelector('#bearing').hidden
        out.B1 = {
          ok: allReachable && awayBearing,
          detail: distRes.join(', ') + `, facingSouthBearing=${awayBearing}`,
        }

        // B2: Asteroid visibility while driving Comet north on Bridge Ave
        c.reset()
        p.reset(p.feet.clone().set(0, 0.171, -19.5))
        advance(0.08)
        key('KeyE')
        advance(2.0) // now driving
        v.drive.body.setTranslation({ x: 0, y: 0, z: -55 }, true)
        v.drive.yaw = -Math.PI / 2 // Facing -Z (north toward bridge/asteroid! Comet forward is -X; rotY=-pi/2 maps -X -> -Z!)
        v.drive.body.setRotation({ x: 0, y: Math.sin(-Math.PI / 4), z: 0, w: Math.cos(-Math.PI / 4) }, true)
        v.drive.speed = 12
        render(0.05)
        const ndcDrive = effects.rock.body.position.clone().project(r.camera)
        const driveSeeOrBear =
          effects.rock.body.visible &&
          ((ndcDrive.z < 1 && Math.abs(ndcDrive.x) <= 1 && Math.abs(ndcDrive.y) <= 1) ||
            !document.querySelector('#bearing').hidden)
        out.B2 = {
          ok: c.mode === 'driving' && driveSeeOrBear,
          detail: `mode=${c.mode}, rockVis=${effects.rock.body.visible}, ndc=(${ndcDrive.x.toFixed(2)},${ndcDrive.y.toFixed(2)},${ndcDrive.z.toFixed(2)}), bearing=${!document.querySelector('#bearing').hidden}`,
        }

        // Helper to verify full restoration state
        const checkRestored = () => {
          const allIntact = JSON.stringify(snapshotTowers()) === intactAll
          const charOk =
            p.capsule.isEnabled() &&
            p.grounded &&
            Math.abs(p.feet.x) < 0.01 &&
            Math.abs(p.feet.z - 6.9) < 0.01 &&
            h.root.visible &&
            h.root.getObjectByName('Pack').scale.x === 1 &&
            h.motion.state === 'IDLE'
          const carOk =
            Math.abs(comet.root.position.x) < 0.01 &&
            Math.abs(comet.root.position.z + 21.62) < 0.01 &&
            comet.root.parent === r.scene &&
            r.occupied === undefined &&
            comet.doors.every((d) => Math.abs(d.rotation.y) < 1e-4) &&
            comet.wheels.every((w) => Math.abs(w.rotation.z) < 1e-4) &&
            !v.drive.speed &&
            !v.drive.lights
          const camOk = c.mode === 'walk' && Math.abs(r.camera.fov - 56) < 0.05 && Math.abs(r.camera.position.z - 10.61) < 0.05
          const lightOk =
            Math.abs(r.sun.intensity - 5.26) < 0.01 &&
            Math.abs(r.scene.fog.density - 0.00339) < 1e-5 &&
            effects.alarm.value === 0 &&
            !effects.rock.body.visible &&
            !effects.ash.visible &&
            !effects.damage.debris.visible &&
            !effects.damage.ring.visible
          const interactOk = !c.interactions.busy && document.querySelector('#interact').hidden
          return { allIntact, charOk, carOk, camOk, lightOk, interactOk }
        }

        // B7 + C1 + C3..C11: Impact during DRIVING on Loop 1 (cannot skip first rewind!)
        v.drive.lights = true
        c.keys.add('KeyW')
        c.keys.add('KeyH')
        render(l.remaining) // trigger Loop 1 impact while driving!
        const b7Impact = l.phase === 'impact' && l.impacts === 1 && c.mode === 'driving' && c.cinematic
        render(2.6) // near peak collapse
        const collapsedSnap = JSON.stringify(snapshotTowers())
        const towersCollapsed = collapsedSnap !== intactAll && k.towers.length === 6 && effects.damage.debris.visible
        render(1.1) // enter rewinding
        const inRewind1 = l.phase === 'rewinding'
        const shortenHiddenLoop1 = document.querySelector('#shorten').hidden
        key('Space') // must NOT skip on Loop 1!
        const stillRewind1 = l.phase === 'rewinding'
        // Advance through full Loop 1 rewind & respawn
        render(6.4) // enters respawning
        const inRespawn1 = l.phase === 'respawning' && l.number === 2
        render(2.0) // enters playing Loop 2
        const rest1 = checkRestored()
        await waitMs(180)
        const audioSilent1 =
          audio.warnings.buses.every((b) => b.gain.value < 0.002) &&
          audio.motor.engine.gain.value < 0.002 &&
          audio.motor.horn.gain.value < 0.002

        out.B7 = { ok: b7Impact && Object.values(rest1).every(Boolean), detail: `impactDuringDrive=${b7Impact}, restored=${JSON.stringify(rest1)}` }
        out.C1 = {
          ok: inRewind1 && shortenHiddenLoop1 && stillRewind1 && inRespawn1,
          detail: `shortenHidden=${shortenHiddenLoop1}, spaceBlockedLoop1=${stillRewind1}, respawnLoop=${l.number}`,
        }
        out.C3 = { ok: rest1.charOk, detail: `feet=(${p.feet.x.toFixed(2)},${p.feet.z.toFixed(2)}), state=${h.motion.state}` }
        out.C4 = { ok: rest1.carOk, detail: `cometPos=(${comet.root.position.x.toFixed(2)},${comet.root.position.z.toFixed(2)}), parentScene=${comet.root.parent === r.scene}` }
        out.C5 = { ok: rest1.camOk, detail: `mode=${c.mode}, fov=${r.camera.fov}, camZ=${r.camera.position.z.toFixed(2)}` }
        out.C6 = { ok: p.capsule.isEnabled() && p.grounded && p.speed === 0, detail: `capsule=${p.capsule.isEnabled()}, grounded=${p.grounded}, speed=${p.speed}` }
        out.C7 = { ok: audioSilent1, detail: `warnMax=${Math.max(...audio.warnings.buses.map((b) => b.gain.value)).toFixed(5)}, motor=${audio.motor.engine.gain.value.toFixed(5)}` }
        out.C8 = { ok: rest1.lightOk, detail: `sun=${r.sun.intensity.toFixed(2)}, fog=${r.scene.fog.density.toFixed(5)}, alarm=${effects.alarm.value}` }
        out.C9 = { ok: rest1.interactOk, detail: `busy=${c.interactions.busy}, promptHidden=${document.querySelector('#interact').hidden}` }

        // Now test B4 (walking), B5 (sprinting), B6 (jumping), B8 (entering), B9 (exiting), B10 (interaction)
        // AND test C2 (skip repeat rewind at t=0.15s while towers are STILL collapsed!) + B11 + C10 + C11!
        const scenarios = [
          ['B4', 'walking'],
          ['B5', 'sprinting'],
          ['B6', 'jumping'],
          ['B8', 'entering'],
          ['B9', 'exiting'],
          ['B10', 'interaction'],
        ]
        let skipRewindWorked = true
        let skipTowersIntact = true
        let loopSeqOk = true
        let codeSurvivedAll = true

        for (const [id, kind] of scenarios) {
          const prevLoop = l.number
          if (kind === 'interaction') {
            // Acquire Meridian discovery right before impact to test persistence + UI cleanup!
            p.reset(p.feet.clone().set(95, 0.171, -31.7))
            advance(l.remaining - 0.3)
            render(0.1)
            key('KeyE')
            render(0.05)
          } else if (kind === 'walking') {
            advance(l.remaining - 0.6)
            c.keys.add('KeyC')
            c.keys.add('KeyW')
            render(0.3)
          } else if (kind === 'sprinting') {
            advance(l.remaining - 0.85)
            c.keys.add('ShiftLeft')
            c.keys.add('KeyW')
            render(0.55)
          } else if (kind === 'jumping') {
            advance(l.remaining - 0.45)
            key('Space')
            render(0.25)
          } else if (kind === 'entering') {
            p.reset(p.feet.clone().set(0, 0.171, -19.5))
            advance(l.remaining - 0.8)
            render(0.1)
            key('KeyE')
            render(0.4)
          } else if (kind === 'exiting') {
            p.reset(p.feet.clone().set(0, 0.171, -19.5))
            advance(l.remaining - 3.0)
            render(0.1)
            key('KeyE')
            advance(2.05)
            key('KeyE')
            render(0.5)
          }

          const preState = {
            mode: c.mode,
            speed: p.speed,
            grounded: p.grounded,
            discVis: !document.querySelector('#discovery').hidden,
          }
          render(l.remaining) // hit 00:00!
          const hitImpact = l.phase === 'impact'
          const uiClearedOnImpact =
            document.querySelector('#interact').hidden && document.querySelector('#discovery').hidden
          render(3.6) // full collapse -> rewinding
          render(0.15) // STILL COLLAPSED at start of rewind!
          const shortenVisible = !document.querySelector('#shorten').hidden
          key('Space') // Skip repeat rewind immediately while buildings are collapsed!
          const skippedNow = l.phase === 'respawning'
          if (!shortenVisible || !skippedNow) skipRewindWorked = false
          render(2.0) // finish respawn -> next loop playing
          const post = checkRestored()
          if (!post.allIntact) skipTowersIntact = false
          if (l.number !== prevLoop + 1) loopSeqOk = false
          if (kind === 'interaction' && !l.authorized) codeSurvivedAll = false

          const condOk =
            hitImpact &&
            uiClearedOnImpact &&
            Object.values(post).every(Boolean) &&
            (kind === 'walking'
              ? preState.speed > 1.0 && preState.speed < 2.2
              : kind === 'sprinting'
                ? preState.speed > 5.0
                : kind === 'jumping'
                  ? !preState.grounded
                  : kind === 'entering'
                    ? preState.mode === 'entering'
                    : kind === 'exiting'
                      ? preState.mode === 'exiting'
                      : preState.discVis)
          out[id] = {
            ok: condOk,
            detail: `pre=${JSON.stringify(preState)}, hitImpact=${hitImpact}, uiCleared=${uiClearedOnImpact}, allRestored=${Object.values(post).every(Boolean)}`,
          }
        }

        out.B11 = {
          ok: towersCollapsed && skipTowersIntact,
          detail: `collapsed=${towersCollapsed}, exact6TowerMatrixRestoreAfterFullAndSkippedRewinds=${skipTowersIntact}`,
        }
        out.C2 = {
          ok: skipRewindWorked && skipTowersIntact,
          detail: `skipVisibleAndWorkedOnLoops2to7=${skipRewindWorked}, buildingsIntactAfterEarlySkip=${skipTowersIntact}`,
        }
        out.C10 = {
          ok: l.authorized && codeSurvivedAll,
          detail: `authorized=${l.authorized}, loop=${l.number}`,
        }
        out.C11 = {
          ok: loopSeqOk && l.number === 8 && l.impacts === 7,
          detail: `loopNumber=${l.number}, impacts=${l.impacts}`,
        }

        // C12: Check Ambience spray/surf gain while Settings modal is open!
        await waitMs(80)
        key('Tab')
        render(0.05)
        await waitMs(120)
        const ambDuringPause = {
          ctxState: audio.audio?.state,
          sprayGain: audio.spray?.gain?.value ?? 0,
          surfGain: audio.surf?.gain?.value ?? 0,
        }
        document.querySelector('dialog').close()
        await waitMs(40)
        out.C12 = {
          ambienceStillPlaying: ambDuringPause.ctxState === 'running' && (ambDuringPause.sprayGain > 0.005 || ambDuringPause.surfGain > 0.005),
          detail: `ctx=${ambDuringPause.ctxState}, spray=${ambDuringPause.sprayGain.toFixed(4)}, surf=${ambDuringPause.surfGain.toFixed(4)}`,
        }

        return out
      })

      for (const [grp, id, title] of [
        ['B', 'B1', 'Asteroid visibility & bearing across 6 city districts'],
        ['B', 'B2', 'Asteroid visibility/bearing while driving north'],
        ['B', 'B3', 'Final countdown visual progression (alarm, gold, red, ash)'],
        ['B', 'B4', 'Impact during walking'],
        ['B', 'B5', 'Impact during sprinting'],
        ['B', 'B6', 'Impact during jumping (airborne)'],
        ['B', 'B7', 'Impact during driving'],
        ['B', 'B8', 'Impact during vehicle entry'],
        ['B', 'B9', 'Impact during vehicle exit'],
        ['B', 'B10', 'Impact during terminal interaction'],
        ['B', 'B11', 'All 6 collapsing towers exact matrix restoration (full & early-skip rewind)'],
        ['C', 'C1', 'First rewind plays fully and blocks Space skip'],
        ['C', 'C2', 'Repeated rewind allows early Space skip with full restoration'],
        ['C', 'C3', 'Character position, pose, Pack scale & state restoration'],
        ['C', 'C4', 'Vehicle position, velocity, doors, lights & scene parent restoration'],
        ['C', 'C5', 'Camera mode, position & 56° FOV restoration'],
        ['C', 'C6', 'Physics capsule, grounding & velocity restoration'],
        ['C', 'C7', 'Warning & motor audio silence restoration'],
        ['C', 'C8', 'Lighting, fog, sky alarm, asteroid & ash restoration'],
        ['C', 'C9', 'Interaction system busy lock & prompt restoration'],
        ['C', 'C10', 'Persistent discoveries survive time reversal'],
        ['C', 'C11', 'Loop counter increments monotonically across rewinds'],
      ]) {
        record(grp, id, title, bc[id].ok ? 'PASS' : 'FAIL', bc[id].detail)
      }
      record(
        'C',
        'C12',
        'Ambient spray/surf audio behavior during Settings pause',
        bc.C12.ambienceStillPlaying ? 'WARN' : 'PASS',
        bc.C12.detail,
      )
      if (bc.C12.ambienceStillPlaying) {
        report.findings.push({
          id: 'FIND-AMBIENCE-PAUSE',
          detail: `Ambience spray/surf continues playing while Settings modal pauses the game (${bc.C12.detail}).`,
        })
      }

      report.consoleErrors.push(...logs.errors)
      report.consoleWarnings.push(...logs.warnings)
      report.pageErrors.push(...logs.pageErrors)
      report.failedRequests.push(...logs.failed)
      await ctx.close()
    }

    // =========================================================================
    // SESSION 3: Mission, Victory, Reload & Exploits (Groups D & E)
    // =========================================================================
    console.log('\n--- Groups D & E: Mission, Victory, Exploits & Edge Cases ---')
    {
      const { ctx, page, logs } = await openIsolatedPage(browser, DEV_URL)
      await enterAndSkip(page, true)

      const de = await page.evaluate(async () => {
        const {
          game: { clock: l },
          physics: p,
          control: c,
          renderer: r,
          comet,
          vehicle: v,
          render,
          advance,
        } = review
        const key = (code) => {
          dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
          dispatchEvent(new KeyboardEvent('keyup', { code }))
        }
        const waitMs = (ms) => new Promise((res) => setTimeout(res, ms))
        const out = {}

        // D2: Coastal Defense without authorization
        p.reset(p.feet.clone().set(-95, 0.171, -31.5))
        render(0.1)
        const promptBeforeAuth = document.querySelector('#interact').textContent.trim()
        key('KeyE')
        render(0.05)
        const deniedText = document.querySelector('#discovery').textContent.trim()
        out.D2 = {
          ok: l.phase === 'playing' && !l.authorized && deniedText.includes('ACCESS DENIED'),
          detail: `prompt="${promptBeforeAuth}", banner="${deniedText}"`,
        }

        // E6: Interaction through walls / from behind kiosk / behind compound fence / side
        const probes = [
          ['behindMeridianKiosk', 95, -34.8],
          ['behindMeridianFence', 95, -37.2],
          ['behindCoastalKiosk', -95, -34.8],
          ['behindCoastalFence', -95, -37.2],
          ['sideMeridianCorner', 93.4, -33.6],
          ['frontMeridianClear', 95, -31.5],
        ]
        const probeRes = {}
        for (const [name, x, z] of probes) {
          p.reset(p.feet.clone().set(x, 0.171, z))
          // Let capsule settle grounded on pavement/street before checking interaction raycast!
          render(0.25)
          probeRes[name] = !document.querySelector('#interact').hidden
        }
        out.E6 = {
          ok: !probeRes.behindMeridianKiosk && !probeRes.behindMeridianFence && !probeRes.behindCoastalKiosk && !probeRes.behindCoastalFence && probeRes.frontMeridianClear,
          sideCornerAllowed: probeRes.sideMeridianCorner,
          detail: JSON.stringify(probeRes),
        }

        // D1 & E4: Meridian authorization + repeated E spam check
        p.reset(p.feet.clone().set(95, 0.171, -31.5))
        render(0.25)
        key('KeyE')
        render(0.05)
        const gotCode = l.authorized
        const promptAfterAuth = !document.querySelector('#interact').hidden
        const promptAfterText = document.querySelector('#interact').textContent.trim()
        for (let i = 0; i < 8; i++) key('KeyE')
        render(0.05)
        out.D1 = {
          ok: gotCode && document.querySelector('#objective').textContent.includes('Coastal Defense'),
          detail: `authorized=${gotCode}, objective="${document.querySelector('#objective').textContent.trim()}"`,
        }
        out.E4 = {
          ok: !c.interactions.busy && l.phase === 'playing',
          retriggerPromptStays: promptAfterAuth,
          detail: `busy=${c.interactions.busy}, promptStaysAfterDiscovery=${promptAfterAuth} ("${promptAfterText}")`,
        }

        // E7: Terminal interaction from inside vehicle (parked right beside Coastal Defense!)
        c.reset()
        p.reset(p.feet.clone().set(0, 0.171, -19.5))
        render(0.1)
        key('KeyE')
        advance(2.0) // driving
        v.drive.body.setTranslation({ x: -95, y: 0, z: -30.0 }, true)
        v.drive.speed = 0
        render(0.1)
        key('KeyE') // Should exit vehicle, NOT launch interceptor!
        render(0.05)
        out.E7 = {
          ok: l.phase === 'playing' && c.mode === 'exiting',
          detail: `phase=${l.phase}, mode=${c.mode} (exiting car instead of remote terminal launch)`,
        }
        advance(1.8) // finish exit

        // E2: BUG PROBE — Press R while Settings modal is open!
        p.reset(p.feet.clone().set(40, 0.171, -26))
        render(0.1)
        const posBeforeModal = p.feet.clone()
        key('Tab') // open Settings -> modal.open=true, explorer.locked=true
        const modalWasOpen = document.querySelector('dialog').open
        key('KeyR') // press R while Settings is open!
        render(0)
        const posAfterRInModal = p.feet.clone()
        const resetBehindModal = posAfterRInModal.distanceTo(posBeforeModal) > 5
        const hintShownBehindModal = !document.querySelector('#hint').hidden
        document.querySelector('dialog').close()
        await waitMs(40)
        out.E2 = {
          bugConfirmed: modalWasOpen && resetBehindModal,
          detail: `modalOpen=${modalWasOpen}, moved=${posBeforeModal.x.toFixed(1)},${posBeforeModal.z.toFixed(1)} -> ${posAfterRInModal.x.toFixed(1)},${posAfterRInModal.z.toFixed(1)}, hintShown=${hintShownBehindModal}`,
        }

        // E3: F2 Free-Camera during countdown + impact recovery from free-camera
        const loopBeforeF2 = l.number
        key('F2')
        const enteredFree = c.mode === 'free'
        // Fly forward at fast speed during countdown
        c.keys.add('ShiftLeft')
        c.keys.add('KeyW')
        render(0.5)
        const flewDist = c.camera.position.distanceTo(p.feet)
        // Can E activate terminal while flying near Coastal Defense?
        c.camera.position.set(-95, 1.5, -31.5)
        render(0.05)
        key('KeyE')
        const remoteLaunchInFree = l.phase === 'victory'
        // Trigger impact while still in F2 free mode!
        render(l.remaining)
        const impactInFree = l.phase === 'impact'
        render(3.6 + 6.4 + 2.0) // full rewind + respawn
        const recoveredToWalk = c.mode === 'walk' && l.phase === 'playing' && l.number === loopBeforeF2 + 1
        out.E3 = {
          ok: !remoteLaunchInFree && impactInFree && recoveredToWalk,
          freeAllowedDuringCountdown: enteredFree && flewDist > 15,
          detail: `enteredFree=${enteredFree}, flewDist=${flewDist.toFixed(1)}m, remoteLaunch=${remoteLaunchInFree}, impactRecoveredToWalk=${recoveredToWalk}`,
        }

        // D6: Authorization persists across multiple failed loops (Loop 1 -> 2 -> 3)
        render(l.remaining + 3.6 + 0.1)
        key('Space')
        render(2.0)
        out.D6 = {
          ok: l.number === 3 && l.authorized,
          detail: `loop=${l.number}, authorized=${l.authorized}`,
        }

        // E1: 15x rapid R resets (walk, jump, entering, driving, exiting) preserve remaining time
        const remBeforeR = l.remaining
        let expectedRAdvance = 0
        let rCorrupted = false
        for (let i = 0; i < 15; i++) {
          if (i % 3 === 0) key('Space')
          else if (i % 3 === 1) {
            p.reset(p.feet.clone().set(0, 0.171, -19.5))
            render(0.2)
            expectedRAdvance += 0.2
            key('KeyE')
            advance(0.4)
            expectedRAdvance += 0.4
          }
          key('KeyR')
          if (c.mode !== 'walk' || Math.abs(p.feet.z - 6.9) > 0.01) rCorrupted = true
        }
        const remAfterR = l.remaining
        const rTimeMatch = Math.abs(remBeforeR - remAfterR - expectedRAdvance) < 1e-4
        out.E1 = {
          ok: !rCorrupted && rTimeMatch,
          detail: `corrupted=${rCorrupted}, remBefore=${remBeforeR.toFixed(2)}, remAfter=${remAfterR.toFixed(2)}, expectedAdv=${expectedRAdvance.toFixed(2)}`,
        }

        // E5: Rapid Settings toggling (20x across playing)
        const remSetStart = l.remaining
        for (let i = 0; i < 20; i++) {
          key('Tab')
          advance(0.2)
          document.querySelector('dialog').close()
        }
        await waitMs(40)
        out.E5 = {
          ok: !document.querySelector('dialog').open && !l.paused && Math.abs(l.remaining - remSetStart) < 1e-6,
          detail: `paused=${l.paused}, remDelta=${(remSetStart - l.remaining).toFixed(6)}`,
        }

        // E9: Simultaneous key combinations (W+S, A+D, Ctrl+Shift+W, W+F+H+Space in car)
        c.keys.add('KeyW')
        c.keys.add('KeyS')
        c.keys.add('KeyA')
        c.keys.add('KeyD')
        c.keys.add('ControlLeft')
        c.keys.add('ShiftLeft')
        render(0.3)
        const walkComboOk = Number.isFinite(p.feet.x) && Number.isFinite(p.feet.y) && Number.isFinite(p.feet.z)
        c.keys.clear()
        p.reset(p.feet.clone().set(0, 0.171, -19.5))
        render(0.08)
        key('KeyE')
        advance(2.0)
        for (const kcode of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyH']) c.keys.add(kcode)
        render(0.3)
        const driveComboOk = Number.isFinite(comet.root.position.x) && Number.isFinite(v.drive.speed)
        c.reset()
        out.E9 = {
          ok: walkComboOk && driveComboOk,
          detail: `walkComboOk=${walkComboOk}, driveComboOk=${driveComboOk}`,
        }

        // D3, D5, D7, D8, D9 + Victory FOV bug probe:
        // Advance close to 00:00 FIRST, then sprint straight into Coastal Defense kiosk so camera.fov is elevated (~59.5°) at launch!
        advance(l.remaining - 0.85)
        p.reset(p.feet.clone().set(-95, 0.171, -27.2))
        c.desired.set(0, -0.1)
        c.keys.add('ShiftLeft')
        c.keys.add('KeyW')
        render(0.80) // sprints north right to (-95, -31.8) with FOV ~59.5° & ~0.05s left!
        const fovAtLaunch = r.camera.fov
        const remLaunch = l.remaining
        key('KeyE') // LAUNCH while sprinting at elevated FOV!
        render(0.5)
        const fovInVictory = r.camera.fov
        const victoryStarted = l.phase === 'victory'
        const impactsBeforeEnd = l.impacts
        render(120) // advance +120s to confirm impact is prevented!
        const endedClean = l.finished && l.impacts === impactsBeforeEnd && !document.querySelector('#ending').hidden
        out.D3 = { ok: victoryStarted && endedClean, detail: `phase=${l.phase}, finished=${l.finished}, endingText="${document.querySelector('#ending p').textContent}"` }
        out.D5 = { ok: l.number === 3 && endedClean, detail: `multiLoopWin=Loop ${l.number}` }
        out.D7 = { ok: victoryStarted && remLaunch > 0 && remLaunch < 0.06, detail: `launchedWithRemaining=${remLaunch.toFixed(4)}s` }
        out.D8 = { ok: l.impacts === impactsBeforeEnd && l.finished, detail: `impactsAfter+120s=${l.impacts} (unchanged)` }
        out.FOV_BUG = {
          fovDrift: Math.abs(fovInVictory - 56) > 0.5,
          detail: `fovAtLaunch=${fovAtLaunch.toFixed(2)}°, fovDuringVictory=${fovInVictory.toFixed(2)}° (expected 56°)`,
        }

        // E8 + D9: Repeated Enter/Space spam at ending -> Replay cleanly once
        for (let i = 0; i < 6; i++) key('Space')
        const spaceDidNotReplay = l.finished
        key('Enter')
        for (let i = 0; i < 5; i++) key('Enter')
        render(0.05)
        out.D9 = {
          ok: l.phase === 'playing' && l.number === 1 && !l.authorized && l.endings.has('humanity') && l.remaining > 59.8,
          detail: `afterReplay: phase=${l.phase}, loop=${l.number}, auth=${l.authorized}, endings=[${[...l.endings]}]`,
        }
        out.E8 = {
          ok: spaceDidNotReplay && l.phase === 'playing' && l.number === 1,
          detail: `spaceIgnoredAtEnding=${spaceDidNotReplay}, enterSpamSafe=${l.phase === 'playing'}`,
        }

        return out
      })

      record('D', 'D1', 'Meridian authorization acquired via E', de.D1.ok ? 'PASS' : 'FAIL', de.D1.detail)
      record('D', 'D2', 'Coastal Defense denied without authorization', de.D2.ok ? 'PASS' : 'FAIL', de.D2.detail)
      record('D', 'D3', 'Coastal Defense launches interceptor with authorization', de.D3.ok ? 'PASS' : 'FAIL', de.D3.detail)
      record('D', 'D5', 'Multiple-loop victory', de.D5.ok ? 'PASS' : 'FAIL', de.D5.detail)
      record('D', 'D6', 'Authorization persists across 3 loops', de.D6.ok ? 'PASS' : 'FAIL', de.D6.detail)
      record('D', 'D7', 'Victory accepted at tight timing boundary (< 0.05 s)', de.D7.ok ? 'PASS' : 'FAIL', de.D7.detail)
      record('D', 'D8', 'Impact prevented after victory (+120 s)', de.D8.ok ? 'PASS' : 'FAIL', de.D8.detail)
      record('D', 'D9', 'Replay after victory resets loop/clues, keeps ending', de.D9.ok ? 'PASS' : 'FAIL', de.D9.detail)
      record(
        'D',
        'D9-FOV',
        'Victory cinematic camera FOV consistency',
        de.FOV_BUG.fovDrift ? 'WARN' : 'PASS',
        de.FOV_BUG.detail,
      )
      if (de.FOV_BUG.fovDrift) {
        report.findings.push({ id: 'FIND-VICTORY-FOV', detail: de.FOV_BUG.detail })
      }
      record('E', 'E1', '15x rapid R resets across states preserve time & stability', de.E1.ok ? 'PASS' : 'FAIL', de.E1.detail)
      record(
        'E',
        'E2',
        'R reset blocked while Settings modal is open',
        de.E2.bugConfirmed ? 'FAIL' : 'PASS',
        de.E2.detail,
      )
      if (de.E2.bugConfirmed) {
        report.findings.push({
          id: 'BUG-R-IN-SETTINGS',
          detail: `Explorer.ts checks KeyR before if (this.locked) return; pressing R inside Settings silently resets player & Comet behind open dialog (${de.E2.detail}).`,
        })
      }
      record(
        'E',
        'E3',
        'F2 free-camera during countdown & impact recovery',
        de.E3.ok ? (de.E3.freeAllowedDuringCountdown ? 'WARN' : 'PASS') : 'FAIL',
        de.E3.detail,
      )
      if (de.E3.freeAllowedDuringCountdown) {
        report.findings.push({
          id: 'FIND-F2-COUNTDOWN',
          detail: `F2 free-flight (45 m/s through walls) works during active countdown; impact safely recovers to walk, and remote E launch is blocked (${de.E3.detail}).`,
        })
      }
      record('E', 'E4', 'Repeated E inputs at terminals', de.E4.ok ? (de.E4.retriggerPromptStays ? 'WARN' : 'PASS') : 'FAIL', de.E4.detail)
      if (de.E4.retriggerPromptStays) {
        report.findings.push({
          id: 'FIND-MERIDIAN-RETRIGGER',
          detail: `Meridian kiosk prompt remains "[E] Read tracking data" after discovery and replays full banner + localStorage write on every press.`,
        })
      }
      record('E', 'E5', '20x rapid Settings toggles', de.E5.ok ? 'PASS' : 'FAIL', de.E5.detail)
      record('E', 'E6', 'Interaction blocked through walls/fences/behind kiosks', de.E6.ok ? 'PASS' : 'FAIL', de.E6.detail)
      record('E', 'E7', 'Terminal interaction blocked from inside vehicle (E exits car)', de.E7.ok ? 'PASS' : 'FAIL', de.E7.detail)
      record('E', 'E8', 'Repeated Enter/Space spam safety', de.E8.ok ? 'PASS' : 'FAIL', de.E8.detail)
      record('E', 'E9', 'Simultaneous key combinations safety (walk & drive)', de.E9.ok ? 'PASS' : 'FAIL', de.E9.detail)

      // D10 & E10: Browser reload during different game states (fresh profile so mid-victory save loss is tested cleanly!)
      // Case 1: Fresh save -> Acquire code & launch -> reload MID-VICTORY (t=3s before 8s finish!)
      await page.evaluate(() => {
        localStorage.removeItem('t60.progress.v1')
        review.game.clock.endings.clear()
        review.game.clock.discover()
        review.game.clock.launch()
        review.render(3.0)
      })
      const preMidReload = await page.evaluate(() => ({
        phase: review.game.clock.phase,
        elapsed: review.game.clock.elapsed,
        savedRaw: localStorage.getItem('t60.progress.v1'),
      }))
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForSelector('#enter:visible')
      await enterAndSkip(page, true)
      const postMidReload = await page.evaluate(() => ({
        phase: review.game.clock.phase,
        number: review.game.clock.number,
        authorized: review.game.clock.authorized,
        endings: [...review.game.clock.endings],
      }))

      // Case 2: Complete victory (t=8.5s) -> reload POST-VICTORY (without clicking Replay!)
      await page.evaluate(() => {
        review.game.clock.launch()
        review.render(8.5)
      })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForSelector('#enter:visible')
      await enterAndSkip(page, true)
      const postWinReload = await page.evaluate(() => ({
        phase: review.game.clock.phase,
        number: review.game.clock.number,
        authorized: review.game.clock.authorized,
        endings: [...review.game.clock.endings],
        objective: document.querySelector('#objective').textContent.trim(),
      }))

      // Case 3: Reload mid-impact (before respawning increments loop)
      await page.evaluate(() => {
        review.render(61.5) // in impact
      })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForSelector('#enter:visible')
      await enterAndSkip(page, true)
      const postImpactReload = await page.evaluate(() => ({
        phase: review.game.clock.phase,
        number: review.game.clock.number,
        remaining: review.game.clock.remaining,
      }))

      record(
        'D',
        'D10',
        'Reload after victory (mid-cinematic & post-ending persistence)',
        postWinReload.endings.includes('humanity') ? 'PASS' : 'FAIL',
        `postWinReload: phase=${postWinReload.phase}, loop=${postWinReload.number}, auth=${postWinReload.authorized}, endings=[${postWinReload.endings}], obj="${postWinReload.objective}"; midReloadEndings=[${postMidReload.endings}]`,
      )
      record(
        'E',
        'E10',
        'Browser refresh during active states (mid-victory, post-victory, mid-impact)',
        postImpactReload.phase === 'playing' && postImpactReload.remaining === 60
          ? postMidReload.endings.length === 0
            ? 'WARN'
            : 'PASS'
          : 'FAIL',
        `midVictorySaved=${preMidReload.savedRaw} -> postMidReloadEndings=[${postMidReload.endings}], postImpactReload=${postImpactReload.phase} rem=${postImpactReload.remaining}s`,
      )
      if (preMidReload.phase === 'victory' && postMidReload.endings.length === 0) {
        report.findings.push({
          id: 'FIND-VICTORY-SAVE-DELAY',
          detail: 'Timeline only persists endings.add("humanity") at t >= 8.0s (end of victory cinematic); refreshing browser during the 8s rocket sequence loses the first-time ending unlock.',
        })
      }

      // D4: Same-loop victory (Loop 1: Park -> Meridian -> Coastal Defense) using live scripted sprint route
      await page.evaluate(() => {
        localStorage.removeItem('t60.progress.v1')
      })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.waitForSelector('#enter:visible')
      await enterAndSkip(page, true)
      const d4 = await page.evaluate(() => {
        const {
          game: { clock: l },
          control: c,
          physics: p,
          advance,
          render,
        } = review
        const key = (code) => {
          dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
          dispatchEvent(new KeyboardEvent('keyup', { code }))
        }
        const follow = (pts, pressE) => {
          const path = pts.map((q) => [...q])
          for (let i = 0; i < 3600 && path.length; i++) {
            const [x, z] = path[0]
            const dx = x - p.feet.x
            const dz = z - p.feet.z
            const dist = Math.hypot(dx, dz)
            if (dist < (path.length === 1 ? 0.45 : 1.05)) {
              path.shift()
              if (!path.length) {
                c.keys.clear()
                if (pressE) key('KeyE')
                break
              }
              continue
            }
            const yaw = Math.atan2(-dx, -dz)
            const a = yaw - c.desired.x
            c.desired.x += Math.atan2(Math.sin(a), Math.cos(a))
            c.keys.clear()
            if (Math.cos(yaw - c.yaw) > 0.7) {
              c.keys.add('KeyW')
              if (path.length > 1 || dist > 1.7) c.keys.add('ShiftLeft')
            }
            advance(1 / 60)
          }
          render(0)
        }
        follow(
          [
            [4.3, 4.5],
            [4.3, -4.5],
            [0, -18.8],
            [3.5, -21.6],
            [3.5, -26],
            [95, -26],
            [95, -31.7],
          ],
          true,
        )
        const tMeridian = l.elapsed
        follow(
          [
            [95, -26],
            [-95, -26],
            [-95, -31.7],
          ],
          true,
        )
        return {
          phase: l.phase,
          number: l.number,
          impacts: l.impacts,
          tMeridian: +tMeridian.toFixed(2),
          tLaunch: +l.launchTime.toFixed(2),
        }
      })
      record(
        'D',
        'D4',
        'Same-loop Loop 01 victory (live sprint route Park -> Meridian -> Coastal)',
        d4.phase === 'victory' && d4.number === 1 && d4.impacts === 0 && d4.tLaunch < 60 ? 'PASS' : 'FAIL',
        `tMeridian=${d4.tMeridian}s, tLaunch=${d4.tLaunch}s, remaining=${(60 - d4.tLaunch).toFixed(2)}s`,
      )

      report.consoleErrors.push(...logs.errors)
      report.consoleWarnings.push(...logs.warnings)
      report.pageErrors.push(...logs.pageErrors)
      report.failedRequests.push(...logs.failed)
      await ctx.close()
    }

    // =========================================================================
    // SESSION 4: Production Preview Audit (E11)
    // =========================================================================
    console.log('\n--- Production Preview Audit (http://127.0.0.1:4173/) ---')
    {
      const { ctx, page, logs } = await openIsolatedPage(browser, PREVIEW_URL)
      await page.locator('#enter').click()
      await page.waitForTimeout(200)
      await page.keyboard.press('Space')
      await page.waitForTimeout(300)

      const prod = await page.evaluate(async () => {
        const hasReview = 'review' in window
        const loopVisible = !document.querySelector('#loop').hidden
        const clockText = document.querySelector('#clock strong').textContent
        // Test F3 debug overlay & F2 free-camera in PRODUCTION build!
        dispatchEvent(new KeyboardEvent('keydown', { code: 'F3', cancelable: true }))
        const f3ExposedInProd = !document.querySelector('#debug').hidden
        dispatchEvent(new KeyboardEvent('keydown', { code: 'F3', cancelable: true }))

        dispatchEvent(new KeyboardEvent('keydown', { code: 'F2', cancelable: true }))
        const hintText = document.querySelector('#hint').textContent
        const f2ExposedInProd = hintText.includes('Free camera')
        dispatchEvent(new KeyboardEvent('keydown', { code: 'F2', cancelable: true }))

        return { hasReview, loopVisible, clockText, f3ExposedInProd, f2ExposedInProd }
      })

      record(
        'E',
        'E11',
        'Production preview build smoke & debug exposure audit',
        !prod.hasReview && prod.loopVisible && logs.errors.length === 0 && logs.failed.length === 0
          ? prod.f2ExposedInProd || prod.f3ExposedInProd
            ? 'WARN'
            : 'PASS'
          : 'FAIL',
        `window.review=${prod.hasReview}, loopVis=${prod.loopVisible}, clock=${prod.clockText}, F2InProd=${prod.f2ExposedInProd}, F3InProd=${prod.f3ExposedInProd}, errors=${logs.errors.length}`,
      )
      if (prod.f2ExposedInProd || prod.f3ExposedInProd) {
        report.findings.push({
          id: 'FIND-PROD-DEBUG-CONTROLS',
          detail: `Production preview (dist/) strips window.review cleanly, but F2 free-camera (${prod.f2ExposedInProd}) and F3 debug HUD (${prod.f3ExposedInProd}) remain active in production.`,
        })
      }

      report.consoleErrors.push(...logs.errors)
      report.consoleWarnings.push(...logs.warnings)
      report.pageErrors.push(...logs.pageErrors)
      report.failedRequests.push(...logs.failed)
      await ctx.close()
    }
  } finally {
    await browser.close()
  }

  // Summary
  const all = Object.values(report.groups).flat()
  const passed = all.filter((x) => x.status === 'PASS').length
  const warned = all.filter((x) => x.status === 'WARN').length
  const failed = all.filter((x) => x.status === 'FAIL').length
  console.log('\n=== PHASE 4 INDEPENDENT QA SUMMARY ===')
  console.log(
    `Total: ${all.length} | PASS: ${passed} | WARN: ${warned} | FAIL: ${failed} | ConsoleErrors: ${report.consoleErrors.length} | ConsoleWarnings: ${report.consoleWarnings.length} | PageErrors: ${report.pageErrors.length} | FailedRequests: ${report.failedRequests.length}`,
  )
  if (report.findings.length) {
    console.log('\nKey Findings:')
    for (const f of report.findings) console.log(`  - [${f.id}] ${f.detail}`)
  }

  if (OUT_JSON) {
    fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true })
    fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2))
    console.log(`Wrote JSON report: ${OUT_JSON}`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

