import { session } from '../phase-8/browser.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const out = '.phase14/' + (process.argv[2] || 'trial')
mkdirSync(out, { recursive: true })
await session(
  async (page) => {
    await page.evaluate(() => {
      const {
        control: c,
        game: { clock: l },
        render,
        physics: p,
        advance,
        renderer: r,
      } = review
      const original = r.gl.renderBufferDirect
      let byMesh = {}
      r.gl.renderBufferDirect = function (cam, s, g, m, obj, ...args) {
        const key = [g.type, m.name || m.type, g.id].join('/')
        byMesh[key] =
          (byMesh[key] || 0) +
          Math.floor((g.index?.count ?? g.attributes.position?.count ?? 0) / 3) *
            (obj.isInstancedMesh ? obj.count : 1)
        return original.call(this, cam, s, g, m, obj, ...args)
      }
      window.shot = (id) => {
        switch (id) {
          case 'city':
            render(1)
            break
          case 'sprint':
            c.keys.add('KeyW')
            c.keys.add('ShiftLeft')
            advance(1.2)
            c.clear()
            break
          case 'drive':
            c.reset()
            p.reset(p.feet.clone().set(0, 0.171, -19.5))
            c.focus.set(0, 1.647, -19.5)
            for (let i = 0; i < 4; i++) c.update(1 / 60, 0)
            c.interactions.trigger()
            advance(2)
            c.keys.add('KeyW')
            advance(1.1)
            c.clear()
            break
          case 'impact':
            advance(l.remaining + 1.2)
            break
          case 'rewind':
            advance(4.8)
            break
          case 'launch':
            advance(66 - l.elapsed)
            l.discover()
            if (!l.launch()) throw Error('launch')
            l.elapsed = 1.45
            break
          default:
            l.elapsed = Number(id)
        }
        render(0)
        byMesh = {}
        render(0)
        if (id === 'city')
          console.log(
            JSON.stringify(
              Object.entries(byMesh)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 12),
            ),
          )
        return r.gl.domElement.toDataURL().split(',')[1]
      }
    })
    for (const key of [
      'city',
      'sprint',
      'drive',
      'impact',
      'rewind',
      'launch',
      '4.75',
      '5.2',
      '6.52',
      '8.55',
      '11.5',
    ]) {
      const png = await page.evaluate((key) => shot(key), key)
      writeFileSync(out + '/' + key + '.png', Buffer.from(png, 'base64'))
    }
  },
  { viewport: { width: 1440, height: 900 } },
)
