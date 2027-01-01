// Exercise both clocks on High and verify that traffic stays continuous at
// signal boundaries. The completed save here is a fixture, not a route test.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://127.0.0.1:5173/')
  async function start(id) {
    await p.waitForSelector('#enter:visible')
    await p.evaluate(() => review.pause(true))
    await p.click('#' + id)
    await p.keyboard.press('Space')
    await p.evaluate(() => review.render(0.1))
  }
  async function sample(name) {
    const result = await p.evaluate(async () => {
      const { renderer, render } = review
      const raf = () => new Promise(requestAnimationFrame)
      const deltas = []
      let previous = await raf()
      for (let i = 0; i < 630; i++) {
        render(1 / 60)
        const now = await raf()
        if (i >= 30) deltas.push(now - previous)
        previous = now
      }
      deltas.sort((a, b) => a - b)
      return {
        preset: renderer.preset,
        frames: deltas.length,
        fps: +(600000 / deltas.reduce((a, b) => a + b)).toFixed(2),
        p95: deltas[569],
        max: deltas.at(-1),
      }
    })
    assert.equal(result.preset, 'High')
    console.log(name, JSON.stringify(result))
  }
  await start('newStory')
  await p.keyboard.press('Space')
  await p.evaluate(() => review.render(9))
  await sample('Prologue 9–19.5 s')
  await p.evaluate(async () => {
    const { endings, clues } = await import('/src/loop/Endings.ts')
    localStorage.setItem(
      't60.campaign.v1',
      JSON.stringify({
        version: 2,
        chapter: 8,
        number: 12,
        total: 12,
        endings: Object.keys(endings),
        clues: Object.keys(clues),
        trackLoop: 8,
      }),
    )
  })
  await p.reload()
  await start('explore')
  await p.evaluate(() => review.render(12))
  await sample('Free Exploration across first signal cycle')
  const report = await p.evaluate(() => {
    const {
      renderer,
      render,
      life,
      game: { clock },
      effects,
    } = review
    const stats = []
    let maxStep = 0
    for (let i = 2; i <= 32; i++) {
      render(i * 18 - clock.elapsed - 1 / 60)
      const before = life.cars.map((c) => [c.x, c.z])
      render(1 / 30)
      for (const [j, c] of life.cars.entries())
        maxStep = Math.max(maxStep, Math.hypot(c.x - before[j][0], c.z - before[j][1]))
      if (
        !clock.exploring ||
        clock.total !== 12 ||
        effects.rock.body.visible ||
        !document.querySelector('#clock').hidden
      )
        throw Error('Exploration interrupted')
      if (i % 8 === 0) stats.push({ ...renderer.gl.info.memory, programs: renderer.gl.info.programs.length })
    }
    return { maxStep, stats, elapsed: clock.elapsed }
  })
  console.log(report)
  assert.ok(report.maxStep < 1)
  assert.deepEqual(report.stats.at(-1), report.stats.at(-2))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
