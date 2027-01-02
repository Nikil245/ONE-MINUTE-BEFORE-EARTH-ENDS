import { session } from '../phase-8/browser.mjs'
import { writeFileSync } from 'node:fs'
const before = !!process.env.BEFORE
const names = before
  ? { launch: 1.3, approach: 3.6, impact: 4.37, breakup: 4.97, shower: 5.88, relief: 7.7 }
  : {
      launch: 1.3,
      approach: 4.32,
      contact: 5.19,
      impact: 5.47,
      fracture: 5.97,
      breakup: 6.79,
      shower: 8.64,
      relief: 11.43,
    }
const preview = process.env.TIMES
await session(
  async (page) => {
    await page.evaluate(
      (time) => {
        review.advance(time)
        review.game.clock.discover()
        review.game.clock.launch()
      },
      preview ? 51.6 : 36,
    )
    for (const [name, t] of preview
      ? preview.split(',').map((n, i) => ['test' + String(i).padStart(2, '0'), +n])
      : Object.entries(names)) {
      const data = await page.evaluate((t) => {
        const { game, renderer, render } = review
        game.clock.elapsed = t
        render(0)
        const out = document.createElement('canvas')
        out.width = innerWidth
        out.height = innerHeight
        const ctx = out.getContext('2d')
        ctx.drawImage(renderer.gl.domElement, 0, 0)
        ctx.globalAlpha = Number(document.querySelector('#flash').style.opacity)
        ctx.fillStyle = '#fff6de'
        ctx.fillRect(0, 0, out.width, out.height)
        return out.toDataURL('image/jpeg', 0.965).split(',')[1]
      }, t)
      writeFileSync(
        (preview ? '.phase13/' : 'docs/screenshots/phase-13/' + (before ? 'before-' : '')) + name + '.jpg',
        Buffer.from(data, 'base64'),
      )
    }
  },
  { viewport: preview ? { width: 960, height: 540 } : { width: 1920, height: 1080 } },
)
