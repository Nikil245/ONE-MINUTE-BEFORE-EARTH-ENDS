// Measures realistic Rapier-simulated travel times from Central Park spawn to major landmarks.
// Used as empirical input for docs/gemini-qa/TIME_LOOP_ANALYSIS.md.
import {
  DEFAULT_URL,
  launchBrowser,
  createSession,
  enterCityAndSkipIntro,
  writeJsonReport,
} from './harness.mjs'

export async function runTimeLoopMeasurements({ url = DEFAULT_URL } = {}) {
  const browser = await launchBrowser()
  try {
    const { page } = await createSession(browser)
    await enterCityAndSkipIntro(page, url)

    const report = await page.evaluate(() => {
      const { control: c, physics: p, pause } = window.review
      pause(true)

      function navigateWaypoints(waypoints, mode = 'sprint') {
        c.reset()
        const startPos = p.feet.toArray()
        let ticks = 0
        let totalDistance = 0
        let prev = p.feet.clone()
        const maxTicks = 60 * 120 // 120s safety cap
        let wpIndex = 0
        let stalledTicks = 0

        while (wpIndex < waypoints.length && ticks < maxTicks) {
          const [tx, tz] = waypoints[wpIndex]
          const dx = tx - p.feet.x
          const dz = tz - p.feet.z
          const dist = Math.hypot(dx, dz)
          if (dist < 1.15) {
            wpIndex++
            continue
          }
          // Steer camera yaw so pressing KeyW drives directly toward the waypoint
          // In Explorer: forward (-Z) rotated by yaw around Y gives (-sin(yaw), 0, -cos(yaw))
          const targetYaw = Math.atan2(-dx, -dz)
          c.yaw = targetYaw
          c.desired.x = targetYaw
          c.keys.clear()
          c.keys.add('KeyW')
          if (mode === 'sprint') c.keys.add('ShiftLeft')
          else if (mode === 'walk') c.keys.add('ControlLeft')

          c.update(1 / 60, ticks / 60)
          const stepDist = Math.hypot(p.feet.x - prev.x, p.feet.z - prev.z)
          totalDistance += stepDist
          if (stepDist < 0.005) stalledTicks++
          else stalledTicks = 0
          prev.copy(p.feet)
          ticks++
          if (stalledTicks > 90) break
        }
        c.keys.clear()
        const end = p.feet.toArray()
        const finalTarget = waypoints[waypoints.length - 1]
        const straightDist = Math.hypot(finalTarget[0] - startPos[0], finalTarget[1] - startPos[2])
        return {
          mode,
          reached: wpIndex === waypoints.length,
          seconds: +(ticks / 60).toFixed(2),
          pathMeters: +totalDistance.toFixed(2),
          straightMeters: +straightDist.toFixed(2),
          effectiveSpeedMs: ticks > 0 ? +(totalDistance / (ticks / 60)).toFixed(2) : 0,
          end: end.map((n) => +n.toFixed(2)),
        }
      }

      // Routes navigate cleanly around Central Park fountain, Comet coupe (0,-21.62), and Park South sedan (2.1, 21.31)
      const routes = {
        'Comet Coupe (Driver Door)': [
          [4.3, 4.5],
          [4.3, -4.5],
          [0, -9.0],
          [0.5, -19.6],
        ],
        'Meridian Research (Main Gate)': [
          [4.3, 4.5],
          [4.3, -4.5],
          [0, -19.0],
          [3.2, -21.6],
          [3.2, -26.0],
          [104, -26.0],
          [104, -34.5],
        ],
        'Coastal Defense (Main Gate)': [
          [-4.3, 4.5],
          [-4.3, -4.5],
          [0, -19.0],
          [-3.2, -21.6],
          [-3.2, -26.0],
          [-104, -26.0],
          [-104, -34.5],
        ],
        'North Waterfront & Bridge Entry': [
          [4.3, 4.5],
          [4.3, -4.5],
          [0, -19.0],
          [3.2, -21.6],
          [0, -26.0],
          [0, -148.0],
        ],
        'Bridge Road Closure (North End)': [
          [4.3, 4.5],
          [4.3, -4.5],
          [0, -19.0],
          [3.2, -21.6],
          [0, -26.0],
          [0, -303.5],
        ],
        'East Waterfront Promenade (via Park North)': [
          [4.3, 4.5],
          [4.3, -4.5],
          [0, -19.0],
          [3.2, -21.6],
          [3.2, -26.0],
          [143, -26.0],
        ],
        'South Waterfront Piers (via Park South & Park East)': [
          [0, 19.0],
          [-1.3, 21.5],
          [0, 26.0],
          [26, 26.0],
          [26, 132.0],
          [38, 143.0],
        ],
        'SE Residential Block (Family House Candidate)': [
          [0, 19.0],
          [-1.3, 21.5],
          [0, 26.0],
          [78, 26.0],
          [78, 78.0],
          [104, 78.0],
        ],
        'Chain: Spawn -> Comet -> Meridian Research (on foot)': [
          [4.3, 4.5],
          [4.3, -4.5],
          [0, -19.6],
          [3.2, -21.6],
          [3.2, -26.0],
          [104, -26.0],
          [104, -34.5],
        ],
        'Chain: Spawn -> Meridian Research -> Coastal Defense (on foot)': [
          [4.3, 4.5],
          [4.3, -4.5],
          [0, -19.0],
          [3.2, -21.6],
          [3.2, -26.0],
          [104, -26.0],
          [104, -34.5],
          [104, -26.0],
          [-104, -26.0],
          [-104, -34.5],
        ],
      }

      const measurements = {}
      for (const [name, waypoints] of Object.entries(routes)) {
        measurements[name] = {
          sprint: navigateWaypoints(waypoints, 'sprint'),
          jog: navigateWaypoints(waypoints, 'jog'),
        }
      }
      return measurements
    })

    return report
  } finally {
    await browser.close()
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Measuring real Rapier-simulated travel times across T-60 city...')
  const report = await runTimeLoopMeasurements({ url: DEFAULT_URL })
  console.log(JSON.stringify(report, null, 2))
  if (process.env.OUT_JSON) await writeJsonReport(process.env.OUT_JSON, report)
}

