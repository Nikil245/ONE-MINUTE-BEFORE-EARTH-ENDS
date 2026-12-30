#!/usr/bin/env node
/**
 * T-60 Live Physics Travel-Time Measurement Script (Task 5 Ending Feasibility).
 * Measures real on-foot (sprint) and Comet V2 (driving) travel durations between
 * Central Park spawn and every candidate district / ending landmark in the live city.
 *
 * Usage:
 *   node tests/gemini-phase4-qa/measure-routes.mjs
 */

import { chromium } from 'playwright-core'

const DEV_URL = process.env.DEV_URL || 'http://127.0.0.1:5173/'
const CHROME = process.env.CHROME || '/usr/bin/google-chrome'

async function main() {
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
  })
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctx.newPage()
    await page.goto(DEV_URL, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#enter:visible', { timeout: 25000 })
    await page.evaluate(() => review.pause(true))
    await page.locator('#enter').click()
    await page.evaluate(() => review.render(0.05))
    await page.keyboard.press('Space')
    await page.evaluate(() => review.render(0))

    const measurements = await page.evaluate(() => {
      const {
        control: c,
        physics: p,
        vehicle: v,
        comet,
        advance,
        render,
      } = review
      const key = (code) => {
        dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
        dispatchEvent(new KeyboardEvent('keyup', { code }))
      }

      // Live sprint walker steering via camera yaw + W + Shift (no teleport!)
      function walkRoute(waypoints, mode = 'sprint') {
        c.reset()
        render(0)
        const pts = waypoints.map((q) => [...q])
        let t = 0
        for (let i = 0; i < 6000 && pts.length; i++) {
          const [x, z] = pts[0]
          const dx = x - p.feet.x
          const dz = z - p.feet.z
          const dist = Math.hypot(dx, dz)
          if (dist < (pts.length === 1 ? 0.8 : 1.3)) {
            pts.shift()
            if (!pts.length) break
            continue
          }
          const yaw = Math.atan2(-dx, -dz)
          const diff = yaw - c.desired.x
          c.desired.x += Math.atan2(Math.sin(diff), Math.cos(diff))
          c.keys.clear()
          if (Math.cos(yaw - c.yaw) > 0.65) {
            c.keys.add('KeyW')
            if (mode === 'sprint' && (pts.length > 1 || dist > 1.8)) c.keys.add('ShiftLeft')
          }
          review.control.update(1 / 60, 0)
          t += 1 / 60
        }
        c.keys.clear()
        return {
          reached: pts.length === 0,
          seconds: +t.toFixed(2),
          end: [+p.feet.x.toFixed(1), +p.feet.z.toFixed(1)],
        }
      }

      // Live Comet V2 driving controller: sprint from spawn to Comet, board (1.95s), drive road waypoints, brake & exit (1.65s)!
      function driveRoute(roadWaypoints, stopAndExit = true) {
        c.reset()
        render(0)
        let t = 0
        // Step 1: Sprint from fountain spawn (0, 6.9) to Comet driver side (0, -19.5)
        const approach = [
          [4.3, 4.5],
          [4.3, -4.5],
          [0, -19.5],
        ]
        for (let i = 0; i < 1500 && approach.length; i++) {
          const [x, z] = approach[0]
          const dx = x - p.feet.x
          const dz = z - p.feet.z
          const dist = Math.hypot(dx, dz)
          if (dist < (approach.length === 1 ? 0.85 : 1.25)) {
            approach.shift()
            if (!approach.length) break
            continue
          }
          const yaw = Math.atan2(-dx, -dz)
          const diff = yaw - c.desired.x
          c.desired.x += Math.atan2(Math.sin(diff), Math.cos(diff))
          c.keys.clear()
          if (Math.cos(yaw - c.yaw) > 0.65) {
            c.keys.add('KeyW')
            if (approach.length > 1 || dist > 1.6) c.keys.add('ShiftLeft')
          }
          review.control.update(1 / 60, 0)
          t += 1 / 60
        }
        c.keys.clear()
        const tAtCar = t
        // Board Comet
        review.control.update(1 / 60, 0)
        key('KeyE')
        for (let i = 0; i < 130 && c.mode !== 'driving'; i++) {
          review.control.update(1 / 60, 0)
          t += 1 / 60
        }
        const boarded = c.mode === 'driving'
        const tBoarded = t

        // Drive road waypoints (Comet forward vector is (-cos(yaw), 0, sin(yaw))!)
        const pts = roadWaypoints.map((q) => [...q])
        let maxSpeed = 0
        for (let i = 0; i < 4000 && pts.length && boarded; i++) {
          const pos = comet.root.position
          const [tx, tz] = pts[0]
          const dx = tx - pos.x
          const dz = tz - pos.z
          const dist = Math.hypot(dx, dz)
          if (dist < (pts.length === 1 ? 3.2 : 2.2)) {
            pts.shift()
            if (!pts.length) break
            continue
          }
          const targetYaw = Math.atan2(dz, -dx)
          const err = Math.atan2(Math.sin(targetYaw - v.drive.yaw), Math.cos(targetYaw - v.drive.yaw))
          c.keys.clear()
          if (err > 0.03) c.keys.add('KeyA')
          else if (err < -0.03) c.keys.add('KeyD')
          const cornerSlow = Math.abs(err) > 0.35 ? 4.5 : dist < 16 ? 6.5 : 22
          if (v.drive.speed < cornerSlow) c.keys.add('KeyW')
          else if (v.drive.speed > cornerSlow + 1.0) c.keys.add('KeyS')
          review.control.update(1 / 60, 0)
          t += 1 / 60
          if (v.drive.speed > maxSpeed) maxSpeed = v.drive.speed
        }
        // Brake to stop (< 0.5 m/s)
        c.keys.clear()
        for (let i = 0; i < 180 && v.drive.speed > 0.4; i++) {
          c.keys.clear()
          c.keys.add('KeyS')
          review.control.update(1 / 60, 0)
          t += 1 / 60
        }
        c.keys.clear()
        const tStopped = t
        let exited = false
        if (stopAndExit && boarded) {
          key('KeyE')
          for (let i = 0; i < 120 && c.mode !== 'walk'; i++) {
            review.control.update(1 / 60, 0)
            t += 1 / 60
          }
          exited = c.mode === 'walk'
        }
        return {
          boarded,
          reached: pts.length === 0,
          exited,
          tAtCar: +tAtCar.toFixed(2),
          tBoarded: +tBoarded.toFixed(2),
          tStopped: +tStopped.toFixed(2),
          totalSeconds: +t.toFixed(2),
          maxSpeedMs: +maxSpeed.toFixed(1),
          carEnd: [+comet.root.position.x.toFixed(1), +comet.root.position.z.toFixed(1)],
        }
      }

      const routes = {
        sprint_park_to_comet: walkRoute(
          [
            [4.3, 4.5],
            [4.3, -4.5],
            [0, -19.5],
          ],
          'sprint',
        ),
        jog_park_to_comet: walkRoute(
          [
            [4.3, 4.5],
            [4.3, -4.5],
            [0, -19.5],
          ],
          'jog',
        ),
        sprint_park_to_meridian: walkRoute(
          [
            [4.3, 4.5],
            [4.3, -4.5],
            [0, -18.8],
            [3.5, -26],
            [95, -26],
            [95, -31.7],
          ],
          'sprint',
        ),
        sprint_park_to_coastal: walkRoute(
          [
            [-4.3, 4.5],
            [-4.3, -4.5],
            [0, -18.8],
            [-3.5, -26],
            [-95, -26],
            [-95, -31.7],
          ],
          'sprint',
        ),
        sprint_park_meridian_coastal: walkRoute(
          [
            [4.3, 4.5],
            [4.3, -4.5],
            [0, -18.8],
            [3.5, -26],
            [95, -26],
            [95, -31.7],
            [95, -26],
            [-95, -26],
            [-95, -31.7],
          ],
          'sprint',
        ),
        sprint_park_to_residential_se: walkRoute(
          [
            [0, 19],
            [0, 26],
            [78, 26],
            [78, 78],
            [95, 78],
          ],
          'sprint',
        ),
        sprint_park_to_residential_sw: walkRoute(
          [
            [0, 19],
            [0, 26],
            [-78, 26],
            [-78, 78],
            [-95, 78],
          ],
          'sprint',
        ),
        sprint_park_to_waterfront_north: walkRoute(
          [
            [4.3, 4.5],
            [4.3, -4.5],
            [0, -18.8],
            [3.5, -26],
            [26, -26],
            [26, -130],
            [0, -142],
          ],
          'sprint',
        ),
        drive_park_to_coastal: driveRoute([
          [-26, -26],
          [-95, -26],
        ]),
        drive_park_to_meridian: driveRoute([
          [-26, -26],
          [-26, -78],
          [0, -78],
          [78, -78],
          [78, -26],
          [95, -26],
        ]),
        drive_park_to_residential_sw: driveRoute([
          [-26, -26],
          [-26, 26],
          [-26, 78],
          [-95, 78],
        ]),
        drive_park_to_residential_se: driveRoute([
          [-26, -26],
          [-26, 26],
          [78, 26],
          [78, 78],
          [95, 78],
        ]),
        drive_park_to_waterfront_north: driveRoute([
          [-26, -26],
          [-26, -78],
          [-26, -130],
          [0, -130],
        ]),
      }
      return routes
    })

    console.log(JSON.stringify(measurements, null, 2))
    await ctx.close()
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

