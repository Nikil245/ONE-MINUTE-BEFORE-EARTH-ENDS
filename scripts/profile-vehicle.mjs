// Matched vehicle on/off samples. Keep the driver, city cache and camera identical.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(process.env.T60_URL || 'http://127.0.0.1:5173/')
  await page.locator('#enter').click()
  await page.keyboard.press('Space')
  const report = await page.evaluate(async () => {
    const { physics: p, vehicle: v, comet, renderer: r, control: c, hero: h, pause, render } = review
    pause(true)
    c.reset()
    p.reset(p.feet.clone().set(0, 0.171, -19.5))
    c.focus.set(0, 1.647, -19.5)
    for (let i = 0; i < 4; i++) c.update(1 / 60, 0)
    c.interactions.trigger()
    for (let i = 0; i < 120; i++) c.update(1 / 60, 0)
    if (c.mode !== 'driving') throw Error('Entry failed')
    const gl = r.gl.getContext(),
      ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const gpu = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    const next = () => new Promise(requestAnimationFrame)
    const queries = [],
      samples = [[], []],
      calls = [],
      tris = []
    const mean = (arr) => +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(3)
    const pct = (arr, q) =>
      +arr
        .slice()
        .sort((a, b) => a - b)
        [Math.floor(q * arr.length)].toFixed(3)
    for (let i = 0; i < 300; i++) {
      await next()
      const j = i % 2
      comet.root.visible = !!j
      const query = ext && gl.createQuery()
      if (ext) gl.beginQuery(ext.TIME_ELAPSED_EXT, query)
      const t = performance.now()
      r.draw(h)
      const item = { cpu: performance.now() - t }
      if (ext) gl.endQuery(ext.TIME_ELAPSED_EXT)
      if (i >= 60) {
        samples[j].push(item)
        calls[j] = r.gl.info.render.calls
        tris[j] = r.gl.info.render.triangles
        if (ext) queries.push([query, item])
      } else if (ext) gl.deleteQuery(query)
    }
    for (const [q, item] of queries) {
      while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await next()
      item.gpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6
      gl.deleteQuery(q)
    }
    const disjoint = ext && gl.getParameter(ext.GPU_DISJOINT_EXT)
    const paired = samples.map((list, i) => ({
      calls: calls[i],
      tris: tris[i],
      submitMs: mean(list.map((x) => x.cpu)),
      gpuMs: ext && !disjoint ? mean(list.map((x) => x.gpu)) : null,
    }))
    const intervals = [],
      steps = [],
      draws = []
    // Turn five ticks earlier to clear the crossing and the oncoming sedan.
    // Preserve the 81-tick steering input, route distance and sample length.
    let peakImpact = 0
    const changes = new Map([
      [0, ['KeyW']],
      [74, ['KeyW', 'KeyD']],
      [104, ['KeyD']],
      [155, []],
      [195, ['KeyW']],
      [355, ['KeyS']],
    ])
    const base = v.drive.step.bind(v.drive)
    v.drive.step = (keys) => {
      const start = performance.now()
      base(keys)
      steps.push(performance.now() - start)
    }
    let prev = await next()
    for (let i = 0; i < 435; i++) {
      const now = await next()
      if (changes.has(i)) c.keys = new Set(changes.get(i))
      render(1 / 60)
      peakImpact = Math.max(peakImpact, v.drive.impact)
      intervals.push(now - prev)
      draws.push(r.gl.info.render.calls)
      prev = now
    }
    return {
      gpu,
      preset: r.preset,
      paired,
      stepMs: mean(steps),
      peakImpact,
      fps: 1000 / mean(intervals),
      frameMs: mean(intervals),
      p95: pct(intervals, 0.95),
      p99: pct(intervals, 0.99),
      draws: mean(draws),
      end: comet.root.position.toArray(),
    }
  })
  console.log(report)
  assert.ok(report.end[2] < -100)
  assert.equal(report.peakImpact, 0)
} finally {
  await browser.close()
}
