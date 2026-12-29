// Matched A/B from the same camera. Alternate frames to limit frequency and thermal bias.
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
  await page.waitForTimeout(1000)
  const result = await page.evaluate(async () => {
    const { hero, renderer: r, pause } = review
    pause(true)
    const gl = r.gl.getContext(),
      ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const samples = [[], []],
      stats = []
    const queries = []
    const next = () => new Promise(requestAnimationFrame)
    const times = []
    for (let i = 0; i < 300; i++) {
      await next()
      const show = i % 2 === 1
      hero.root.visible = show
      const query = ext && gl.createQuery()
      if (ext) gl.beginQuery(ext.TIME_ELAPSED_EXT, query)
      const t = performance.now()
      if (show) hero.motion.update(1 / 60, 3.8, true, 0, 0, false)
      const a = performance.now()
      r.draw(show ? hero : undefined)
      const elapsed = performance.now() - t
      if (ext) gl.endQuery(ext.TIME_ELAPSED_EXT)
      if (i >= 60) {
        if (show) times.push(a - t)
        const info = r.gl.info
        stats[i % 2] = {
          draws: info.render.calls,
          triangles: info.render.triangles,
          textures: info.memory.textures,
          geometries: info.memory.geometries,
        }
        samples[i % 2].push({ cpu: elapsed })
        if (ext) queries.push([query, samples[i % 2].at(-1)])
      } else if (ext) gl.deleteQuery(query)
    }
    for (const [query, sample] of queries) {
      while (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) await next()
      sample.gpu = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6
      gl.deleteQuery(query)
    }
    const mean = (arr) => +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(4)
    return {
      mixerMs: mean(times),
      disjoint: ext && gl.getParameter(ext.GPU_DISJOINT_EXT),
      stats: samples.map((list, i) => ({
        ...stats[i],
        submitMs: mean(list.map((s) => s.cpu)),
        gpuMs: ext && mean(list.map((s) => s.gpu)),
      })),
    }
  })
  console.log(result)
  assert.equal(result.stats[1].triangles - result.stats[0].triangles, 2 * 48913)
} finally {
  await browser.close()
}
