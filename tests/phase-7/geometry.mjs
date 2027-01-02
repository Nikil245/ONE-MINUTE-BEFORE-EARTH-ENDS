// Reproduce the original stress fixture's jump to the end of the cutscene, then
// inspect the geometry identities on the first visible interceptor frame.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('#enter:visible')
  await page.evaluate(() => review.pause(true))
  await page.click('#enter')
  await page.evaluate(() => review.render(0.05))
  await page.keyboard.press('Space')
  const result = await page.evaluate(() => {
    const {
      game: { clock },
      renderer,
      effects,
      render,
      advance,
    } = review
    const hull = effects.missile.hull
    const original = new Set(hull.children.map((mesh) => mesh.geometry))
    const count = () => renderer.gl.info.memory.geometries
    // Three r180 installs a disposal listener on first WebGL registration.
    const registered = () => {
      const ids = new Set()
      renderer.scene.traverse((mesh) => {
        const g = mesh.geometry
        if (g?._listeners?.dispose?.length) ids.add(g)
      })
      return ids
    }
    const replay = () => {
      document.querySelector('#replay').click()
      render(0)
    }
    for (const dt of [0, 59, 1.5, 3.1, 6.4, 2]) render(dt)
    clock.discover()
    if (!clock.launch()) throw Error('Warm-up launch failed')
    render(clock.duration)
    replay()
    const before = registered()
    const baseline = count()
    const samples = []
    for (let i = 0; i < 4; i++) {
      clock.discover()
      advance(22)
      if (!clock.launch()) throw Error('Launch failed')
      render(1.5)
      const added = [...registered()].filter((g) => !before.has(g))
      if (!hull.visible || !added.every((g) => original.has(g)) || added.length !== original.size)
        throw Error('New geometries do not match the original interceptor')
      samples.push(count())
      render(3)
      render(clock.duration - clock.elapsed)
      replay()
      if (count() !== samples.at(-1)) throw Error('Geometry count changed after replay')
    }
    return { baseline, hull: original.size, samples }
  })
  console.log(result)
  assert.ok(result.hull > 0)
  for (const n of result.samples) assert.equal(n, result.baseline + result.hull)
} finally {
  await browser.close()
}
