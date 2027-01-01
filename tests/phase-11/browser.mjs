import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

export async function session(body) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto('http://127.0.0.1:5173/')
    await p.waitForSelector('#enter:visible')
    await p.evaluate(() => review.pause(true))
    await p.click('#enter')
    await p.keyboard.press('Space')
    await p.evaluate(() => {
      const { vehicle: v, physics, control: c, render, advance, life } = review
      const d = v.drive
      const tap = (code) => {
        for (const type of ['keydown', 'keyup'])
          dispatchEvent(new KeyboardEvent(type, { code, cancelable: true }))
      }
      const steps = (n, keys = []) => {
        c.keys.clear()
        for (const k of keys) c.keys.add(k)
        for (let i = 0; i < n; i++) advance(1 / 60)
        c.keys.clear()
      }
      const board = () => {
        physics.reset(physics.feet.clone().set(0, 0.171, -19.5))
        steps(6)
        tap('KeyE')
        steps(118)
        if (c.mode !== 'driving') throw Error('boarding ' + c.mode)
      }
      const road = (x, z, yaw, speed = 0) => {
        d.position.set(x, 0, z)
        d.yaw = yaw
        d.body.setTranslation(d.position, true)
        d.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
        d.park()
        physics.world.step()
        d.speed = speed
        d.body.setLinvel({ x: -speed * Math.cos(yaw), y: 0, z: speed * Math.sin(yaw) }, true)
        render(0)
      }
      Object.assign(window, { steps, tap, board, road })
      render(0)
    })
    await body(p)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
