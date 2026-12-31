// Keep both obstacles in the street until impact. Traffic must find room
// to pass without colliding with the opposing lane or the crossings.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' })
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:5173/src/life/Simulation.ts')
  const rows = await page.evaluate(async () => {
    const { Simulation } = await import('/src/life/Simulation.ts')
    return ['park', 'parked Comet', 'standing player'].map((scenario) => {
      const feet = { x: 0, y: 0.171, z: 6.9 }
      const root = { position: { x: 0, y: 0, z: -21.62 }, rotation: { y: 0.025 } }
      const sim = new Simulation(feet, { root })
      let longest = 0,
        overlaps = 0,
        dodge = 0,
        passing = 0
      for (let i = 1; i <= 1800; i++) {
        const t = i / 30
        if (t > 5) {
          if (scenario === 'parked Comet') {
            root.position.x = 6
            root.position.z = 27.66
            root.rotation.y = 0
          }
          if (scenario === 'standing player') {
            feet.x = -13
            feet.z = 27.66
          }
        }
        sim.advance({ approach: t, phase: 'playing', number: 1 }, 'High', 8)
        for (const c of sim.cars) {
          longest = Math.max(longest, c.contact.blocked)
          if (c.contact.passing) passing++
          for (const w of sim.people) {
            if (
              Math.abs((w.p.x - c.x) * c.dx + (w.p.z - c.z) * c.dz) < 2.6 &&
              Math.abs((w.p.x - c.x) * c.dz - (w.p.z - c.z) * c.dx) < 1.36
            )
              overlaps++
          }
          for (const d of sim.cars)
            if (c.id < d.id && Math.hypot(c.x - d.x, c.z - d.z) < 5.1) {
              const ox = d.x - c.x,
                oz = d.z - c.z
              const cosine = Math.abs(c.dx * d.dx + c.dz * d.dz)
              const sine = Math.abs(c.dx * d.dz - c.dz * d.dx)
              const clear = (a) =>
                Math.abs(a.dx * ox + a.dz * oz) > 2.28 * (1 + cosine) + 1.05 * sine ||
                Math.abs(a.dx * oz - a.dz * ox) > 1.05 * (1 + cosine) + 2.28 * sine
              if (!clear(c) && !clear(d)) overlaps++
            }
        }
        for (const w of sim.people) dodge = Math.max(dodge, Math.hypot(w.contact.x, w.contact.z))
      }
      return { scenario, longest, overlaps, dodge, passing }
    })
  })
  console.table(rows)
  for (const row of rows) {
    assert.equal(row.overlaps, 0)
    assert.ok(row.longest < 6 && row.dodge < 1.2)
    if (row.scenario !== 'park') assert.ok(row.passing > 0 && row.longest > 0.95)
  }
} finally {
  await browser.close()
}
