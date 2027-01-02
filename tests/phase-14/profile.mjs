// Fixed-step matched windows. One browser at a time, no screenshots in timed spans.
import { chromium, firefox } from 'playwright-core'
import { spawn, execFileSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const out = '.phase14/' + (process.argv[2] || 'trial')
mkdirSync(out, { recursive: true })
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length
for (const engine of [chromium, firefox])
  for (const preset of ['High', 'Medium', 'Low']) {
    const id = engine.name() + '-' + preset
    if (process.env.ONLY && !id.match(process.env.ONLY)) continue
    const browser = await engine.launch(
      engine === chromium
        ? {
            executablePath: process.env.CHROME || '/usr/bin/google-chrome',
            args: ['--enable-gpu', '--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'],
          }
        : { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } },
    )
    const samples = []
    const smi = spawn('nvidia-smi', [
      '--query-gpu=utilization.gpu,memory.used',
      '--format=csv,noheader,nounits',
      '-lms',
      '500',
    ])
    smi.on('error', () => console.warn('GPU counters unavailable for ' + id))
    createInterface({ input: smi.stdout }).on('line', (line) => {
      const reading = line.split(',').map(Number)
      if (reading.length === 2 && reading.every(Number.isFinite)) samples.push(reading)
    })
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      await page.addInitScript((preset) => {
        localStorage.setItem('t60.settings', JSON.stringify({ preset, sound: true, sensitivity: 1 }))
        localStorage.setItem(
          't60.progress.v1',
          JSON.stringify({
            version: 2,
            number: 2,
            endings: ['humanity', 'family', 'bunker', 'second', 'sacrifice', 'scientist', 'break-loop'],
            clues: ['4917'],
          }),
        )
      }, preset)
      await page.goto(process.env.T60_URL || 'http://127.0.0.1:5173/')
      const ready = await page.evaluate(async () => {
        while (
          !window.review ||
          document.getElementById('enter').hidden ||
          !document.querySelector('#enter').getClientRects().length
        )
          await new Promise(requestAnimationFrame)
        review.pause(true)
        return performance.now()
      })
      await page.click('#watchIntro')
      await page.waitForFunction(() => review.film.mix.ready)
      await page.evaluate(() => {
        const {
          renderer: r,
          control: c,
          physics: p,
          vehicle: v,
          life,
          crowd,
          traffic,
          game,
          render,
          film,
        } = review
        const rows = (window.rows = {}),
          timers = {}
        for (const [obj, k, label] of [
          [p.world, 'step', 'rapier'],
          [p, 'step', 'player'],
          [v.drive, 'step', 'vehicle'],
          [life, 'advance', 'life'],
          [life.street, 'tick', 'street'],
          [crowd, 'draw', 'crowd'],
          [traffic, 'draw', 'traffic'],
          [r, 'draw', 'draw'],
        ]) {
          const fn = obj[k]
          obj[k] = function (...args) {
            const a = performance.now()
            const ret = fn.apply(this, args)
            timers[label] = (timers[label] || 0) + performance.now() - a
            return ret
          }
        }
        const raf = () => new Promise(requestAnimationFrame)
        window.sample = async (name, n, step = () => render(1 / 60)) => {
          const dt = [],
            calls = [],
            tri = [],
            cpu = []
          let prev = await raf()
          for (const key in timers) timers[key] = 0
          for (let i = 0; i < n; i++) {
            const t = performance.now()
            step(i)
            cpu.push(performance.now() - t)
            calls.push(r.gl.info.render.calls)
            tri.push(r.gl.info.render.triangles)
            const now = await raf()
            dt.push(now - prev)
            prev = now
          }
          const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length
          dt.sort((a, b) => a - b)
          rows[name] = {
            n,
            fps: 1000 / avg(dt),
            p95: dt[Math.ceil(n * 0.95) - 1],
            max: dt.at(-1),
            slow: dt.filter((d) => d > 25).length,
            calls: avg(calls),
            tri: avg(tri),
            cpu: avg(cpu),
            ...Object.fromEntries(Object.entries(timers).map(([k, v]) => [k, v / n])),
            ...r.gl.info.memory,
            programs: r.gl.info.programs.length,
          }
        }
        film.time = 9
      })
      await page.evaluate(() => sample('intro', 60))
      await page.keyboard.press('Space')
      await page.evaluate(() => review.render(0))
      await page.click('#enter')
      await page.keyboard.press('Space')
      await page.evaluate(async (preset) => {
        const { renderer: r, control: c, physics: p, vehicle: v, game, render, advance } = review
        const l = game.clock
        if (r.preset !== preset) throw Error('wrong preset')
        render(0.1)
        await sample('city', 72)
        c.keys.add('KeyW')
        c.keys.add('ShiftLeft')
        await sample('sprint', 90)
        c.reset()
        p.reset(p.feet.clone().set(0, 0.171, -19.5))
        c.focus.set(0, 1.647, -19.5)
        for (let i = 0; i < 4; i++) c.update(1 / 60, 0)
        c.interactions.trigger()
        advance(2)
        if (c.mode !== 'driving') throw Error('entry failed ' + c.mode)
        c.keys.add('KeyW')
        await sample('drive', 120)
        if (Math.abs(v.drive.speed) < 1) throw Error('stationary')
        c.clear()
        advance(l.remaining)
        await sample('impact', 90)
        advance(3.6 - l.elapsed)
        await sample('rewind', 78)
        advance(8.4 - l.elapsed)
        if (l.phase !== 'playing') throw Error(l.phase)
        advance(36)
        render(0)
        if (!l.launch()) throw Error('launch failed')
        await sample('launch', 75)
        l.elapsed = 4.96
        await sample('intercept', 187)
        l.elapsed = 8.2
        await sample('shower', 80)
        render(12)
        for (const id of [
          'family',
          'bunker',
          'second',
          'sacrifice',
          'scientist',
          'break-loop',
          'humanity',
        ]) {
          const start = {
            family: 5,
            bunker: 3.3,
            second: 3,
            sacrifice: 6.3,
            scientist: 6,
            'break-loop': 13,
            humanity: 6.1,
          }[id]
          game.watch(id)
          if (!game.watching) throw Error('watch ' + id)
          l.elapsed = start
          await sample('journal-' + id, 45)
          game.resume()
          document.querySelector('dialog').close()
          l.paused = false
          render(0)
        }
      }, preset)
      assert.deepEqual(errors, [])
      const rows = await page.evaluate(() => window.rows)
      const rss = execFileSync('ps', ['-eo', 'pid=,ppid=,rss='], { encoding: 'utf8' })
        .trim()
        .split('\n')
        .map((l) => l.trim().split(/\s+/).map(Number))
      const tree = new Set([process.pid])
      for (let i = 0; i < 8; i++) for (const [pid, parent] of rss) if (tree.has(parent)) tree.add(pid)
      const report = {
        id,
        ready,
        rows,
        gpu: samples.length ? mean(samples.map((s) => s[0])) : null,
        vram: samples.length ? Math.max(...samples.map((s) => s[1])) : null,
        rss: rss.filter(([pid]) => tree.has(pid)).reduce((sum, r) => sum + r[2] / 1024, 0),
      }
      writeFileSync(
        out + '/' + id + '.json',
        JSON.stringify(report, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v), 2),
      )
      console.log(id, ready, rows.drive.fps, rows.intercept.fps, report.gpu)
    } finally {
      smi.kill()
      await browser.close()
    }
  }
