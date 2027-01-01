// Short QA clips. Initial positions and speeds are fixtures. Each frame after
// setup advances the actual fixed-step game and captures WebGL plus the DOM.
import { session } from './browser.mjs'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
const clips = [
  ['parked', 4],
  ['side', 4],
  ['brake', 6],
]
const frames = clips.reduce((n, [, seconds]) => n + seconds * 30, 0)
const dir = await mkdtemp(tmpdir() + '/t60-collisions-')
try {
  await session(async (p) => {
    await p.evaluate(async (n) => {
      const { Ambience } = await import('/src/core/Ambience.ts')
      const { vehicle: v, control, life, game, audio, advance, render, renderer } = review
      const ctx = new OfflineAudioContext(2, 1600 * n, 48000)
      const env = new Ambience(),
        motor = env.connect(ctx)
      let t = 0,
        tick = 0,
        live = false,
        scene
      for (const method of ['door', 'ignite', 'stop', 'update'])
        audio.motor[method] = (...args) => {
          if (live) motor[method](...args, t / 60)
        }
      audio.cue = (kind, speed) => {
        if (live) env.play(ctx, t / 60, kind, speed)
      }
      window.setup = (id) => {
        live = false
        if (t) advance(72 - game.clock.elapsed)
        board()
        scene = id
        tick = 0
        const target = life.cars[6]
        if (id === 'parked') road(4.4, -35, -Math.PI / 2, 15)
        if (id === 'side') road(target.x - 13, target.z - 4, Math.PI, 19)
        if (id === 'brake') road(0, -35, -Math.PI / 2)
        v.camera.yaw = v.drive.yaw + Math.PI / 2
        v.camera.distance = 5.3
        v.camera.lift = 0
        render(0)
        live = true
      }
      window.next = () => {
        for (let i = 0; i < 2; i++) {
          if (scene === 'brake') {
            if (tick === 0) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
            if (tick === 119) dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
            if (tick === 120) tap('KeyE')
          } else {
            if (tick === 83) v.camera.mouse(-0.6, 0.18)
            if (tick === 120) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS' }))
            if (tick === 187) dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyS' }))
            if (tick === 189) dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
            if (tick === 230) dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }))
          }
          advance(1 / 60)
          env.street.update(life, game.clock, renderer.camera.position, t / 60)
          env.levels(renderer.camera.position, t / 60)
          t++
          tick++
        }
        render(0)
        return [control.mode, v.drive.speed, life.cars[6].contact.hit, v.drive.impact, v.stopping]
      }
      window.mix = async () => {
        const mix = await ctx.startRendering()
        const l = mix.getChannelData(0),
          r = mix.getChannelData(1),
          out = new Float32Array(l.length * 2)
        for (let i = 0; i < l.length; i++) {
          out[2 * i] = l[i]
          out[2 * i + 1] = r[i]
        }
        const bytes = new Uint8Array(out.buffer)
        let raw = ''
        for (let i = 0; i < bytes.length; i += 16384)
          raw += String.fromCharCode(...bytes.subarray(i, i + 16384))
        return btoa(raw)
      }
    }, frames)
    const ff = spawn(
      'ffmpeg',
      [
        '-v',
        'error',
        '-f',
        'image2pipe',
        '-framerate',
        '30',
        '-vcodec',
        'mjpeg',
        '-i',
        '-',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-threads',
        '4',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        dir + '/game.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const done = once(ff, 'close')
    try {
      for (const [id, seconds] of clips) {
        await p.evaluate((id) => setup(id), id)
        let state,
          hit = 0,
          impact = 0,
          stopped = false
        for (let i = 0; i < seconds * 30; i++) {
          state = await p.evaluate(() => next())
          hit = Math.max(hit, state[2])
          impact = Math.max(impact, state[3])
          stopped ||= state[4]
          const frame = await p.screenshot({ type: 'jpeg', quality: 94 })
          if (!ff.stdin.write(frame)) await once(ff.stdin, 'drain')
        }
        console.log(id, state, hit, impact, stopped)
        if (id === 'brake') assert.ok(stopped && state[0] === 'walk')
        else assert.ok(impact > 0.5 && (id !== 'side' || hit > 0.75))
      }
    } finally {
      ff.stdin.end()
    }
    assert.equal((await done)[0], 0)
    await writeFile(dir + '/audio.raw', Buffer.from(await p.evaluate(() => mix()), 'base64'))
    execFileSync('ffmpeg', [
      '-y',
      '-v',
      'error',
      '-i',
      dir + '/game.mp4',
      '-f',
      'f32le',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-i',
      dir + '/audio.raw',
      '-af',
      'alimiter=limit=0.87:level=0:latency=1',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      'docs/recordings/phase-11-driving.mp4',
    ])
  })
} finally {
  await rm(dir, { recursive: true, force: true })
}
