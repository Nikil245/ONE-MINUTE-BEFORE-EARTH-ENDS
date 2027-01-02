// Keep the full game UI. Advance one live controller tick per captured frame,
// including the approach to Coastal Defense, E interaction and result panel.
import { mkdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { session } from '../phase-8/browser.mjs'
import { startRoute } from '../phase-5/routes.mjs'
const frames = 16 * 60
await mkdir('.phase13/frames', { recursive: true })
await session(
  async (page) => {
    await page.evaluate(startRoute)
    await page.evaluate(async (frames) => {
      const { Ambience } = await import('/src/core/Ambience.ts')
      const {
        audio,
        life,
        game,
        renderer,
        effects: { prefs },
      } = review
      const ctx = new OfflineAudioContext(2, frames * 800, 48000)
      const offline = new Ambience()
      offline.connect(ctx)
      await Promise.all([offline.voices.ready, offline.narration.ready, offline.warnings.ready])
      if (!offline.warnings.stem || !offline.narration.bank || !offline.voices.bank)
        throw Error('Missing game sound')
      run('humanity')
      if (next(49 * 60).phase !== 'playing') throw Error('Unexpected launch')
      let at = 0
      audio.cue = (kind, speed) => offline.play(ctx, at, kind, speed)
      window.stepFrame = (i) => {
        at = i / 60
        const info = next(1)
        renderer.camera.updateMatrixWorld()
        if (game.story.line) offline.voices.stop(at)
        if (!offline.narration.update(game.story, prefs, at))
          offline.voices.update(life, game.clock, renderer.camera, prefs, at)
        offline.street.update(life, game.clock, renderer.camera.position, at)
        offline.warnings.update(game.clock, at)
        offline.levels(renderer.camera.position, at, game.clock.intercepting && game.clock.elapsed < 9.4)
        return info
      }
      window.mix = async () => {
        const buffer = await ctx.startRendering()
        const data = new Float32Array(2 * buffer.length)
        for (let side = 0; side < 2; side++) {
          const channel = buffer.getChannelData(side)
          for (let j = 0; j < channel.length; j++) data[2 * j + side] = channel[j]
        }
        let out = ''
        const bytes = new Uint8Array(data.buffer)
        for (let i = 0; i < bytes.length; i += 16384)
          out += String.fromCharCode(...bytes.subarray(i, i + 16384))
        return btoa(out)
      }
    }, frames)
    let state
    for (let i = 0; i < frames; i++) {
      state = await page.evaluate((i) => stepFrame(i), i)
      if (!(i % 60) || state.shot) console.log(i, JSON.stringify(state))
      await page.screenshot({
        path: '.phase13/frames/' + String(i).padStart(4, '0') + '.jpg',
        type: 'jpeg',
        quality: 96,
      })
    }
    assert.equal(state.id, 'humanity')
    assert.ok(state.finished)
    await writeFile('.phase13/mix.raw', Buffer.from(await page.evaluate(() => mix()), 'base64'))
  },
  { viewport: { width: 1920, height: 1080 } },
)
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-framerate',
  '60',
  '-i',
  '.phase13/frames/%04d.jpg',
  '-f',
  'f32le',
  '-ar',
  '48000',
  '-ac',
  '2',
  '-i',
  '.phase13/mix.raw',
  '-vf',
  'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
  '-colorspace',
  'bt709',
  '-color_trc',
  'bt709',
  '-color_primaries',
  'bt709',
  '-c:v',
  'libx264',
  '-preset',
  'fast',
  '-crf',
  '17',
  '-af',
  'alimiter=level=0:latency=1:limit=0.8',
  '-c:a',
  'aac',
  '-b:a',
  '256k',
  '-movflags',
  '+faststart',
  'docs/recordings/phase-13-asteroid-destruction.mp4',
])
