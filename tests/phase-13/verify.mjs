import { session } from '../phase-8/browser.mjs'
await session(
  async (page) => {
    console.log(
      await page.evaluate(async () => {
        const { Triangle } = await import('/node_modules/three/src/math/Triangle.js')
        const {
          render,
          advance,
          game: { clock: l },
          audio,
          effects: e,
          renderer: r,
          physics: p,
        } = review
        const { rock, missile, prefs } = e
        const { sparks, chunks } = rock.fragments
        const check = (ok, msg) => {
          if (!ok) throw Error(msg + ' at ' + l.elapsed)
        }
        const sample = (t) => {
          l.elapsed = t
          render(0)
        }
        const press = (id) => document.getElementById(id).click()
        const w = audio.warnings
        await w.ready
        check(w.stem?.numberOfChannels === 2 && Math.abs(w.stem.duration - 12) < 0.001, 'cue decode')
        const peak = (start, end) => {
          let maximum = 0
          for (let ch = 0; ch < 2; ch++) {
            const data = w.stem.getChannelData(ch)
            for (let i = Math.floor(start * w.stem.sampleRate); i < end * w.stem.sampleRate; i++)
              maximum = Math.max(maximum, Math.abs(data[i]))
          }
          return maximum
        }
        check(
          peak(4.95, 5.16) < 0.001 && peak(5.2, 5.24) > 0.3 && peak(6, 6.09) > 0.4 && peak(0, 12) < 0.8,
          'impact timing or headroom',
        )
        const memory = () =>
          JSON.stringify({
            ...r.gl.info.memory,
            programs: r.gl.info.programs.length,
            bodies: p.world.bodies.len(),
            colliders: p.world.colliders.len(),
          })
        advance(51.6)
        l.discover()
        check(l.launch(), 'launch')
        const saved = localStorage.getItem('t60.progress.v1')
        sample(1.4)
        check(r.contact.uniforms.plume.value.w && w.source && missile.hull.visible, 'ignition')
        l.paused = true
        advance(1)
        check(l.elapsed === 1.4, 'pause')
        l.paused = false
        press('audio')
        render(0)
        check(!w.source, 'mute')
        press('audio')
        render(0)
        check(
          w.source && Math.abs(audio.context.currentTime - w.epoch - l.elapsed) < 0.075,
          'resume audio at offset',
        )
        const gaps = []
        for (const launch of [0, 21.5, 36, 59.999, 51.6]) {
          l.launchTime = launch
          for (const t of [1.15, 1.32, 1.45, 1.9, 2, 3, 4.58, 4.59, 4.8, 5, 5.2]) {
            sample(t)
            const tip = missile.hull.localToWorld(missile.nose.clone().set(0, 5.13, 0))
            const ndc = tip.clone().project(r.camera)
            check(
              Math.abs(ndc.x) < 1 &&
                Math.abs(ndc.y) < 1 &&
                ndc.z < 1 &&
                missile.hull.visible &&
                rock.body.visible,
              'nose offscreen ' + launch + ' ' + ndc.toArray(),
            )
            if (t < 5.2) continue
            const tri = new Triangle(),
              local = rock.body.worldToLocal(tip),
              out = local.clone()
            const pos = rock.body.geometry.attributes.position
            let gap = Infinity
            for (let i = 0; i < pos.count; i += 3) {
              tri.setFromAttributeAndIndices(pos, i, i + 1, i + 2)
              gap = Math.min(gap, tri.closestPointToPoint(local, out).distanceTo(local) * rock.body.scale.x)
            }
            gaps.push(gap)
            check(gap < 1e-5, 'contact gap ' + gap)
          }
        }
        const flash = e.flash
        check(flash > 0.28 && r.contact.uniforms.pressure.value.w, 'impact')
        prefs.reduceFlash = prefs.reduceShake = true
        render(0)
        const reduced = e.flash
        check(reduced < 0.02 && !r.contact.uniforms.pressure.value.w, 'accessibility')
        prefs.reduceFlash = prefs.reduceShake = false
        sample(5.99)
        check(
          rock.body.visible && !chunks.visible && rock.body.material.uniforms.rupture.value > 0.78,
          'fractures',
        )
        sample(6)
        check(!rock.body.visible && chunks.visible && !missile.hull.visible, 'split')
        const cells = chunks.geometry.attributes.motion
        const directions = new Set()
        for (let i = 0; i < cells.count; i++) directions.add(cells.getY(i))
        check(directions.size === 68, 'shard count')
        for (const [preset, n] of [
          ['Low', 1024],
          ['Medium', 2304],
          ['High', 4096],
        ]) {
          prefs.preset = preset
          sample(8.45)
          check(
            sparks.visible && sparks.geometry.instanceCount === n && !e.ash.visible && !l.damage,
            'shower',
          )
        }
        let baseline
        for (let i = 0; i < 7; i++) {
          for (const t of [0, 0.76, 1.6, 2.5, 4.58, 5.2, 5.65, 6.03, 6.7, 8.5, 10.7, 12]) {
            sample(t)
            check(
              l.intercepting &&
                l.launchTime === 51.6 &&
                l.remaining === 0 &&
                !l.impacts &&
                document.getElementById('clock').hidden,
              'countdown',
            )
          }
          check(
            l.finished && !w.source && !sparks.visible && !chunks.visible && !e.smoke.mesh.visible,
            'peace',
          )
          if (i === 1) baseline = memory()
          if (i > 1) check(memory() === baseline, 'resources ' + memory())
          press('watch')
          check(l.elapsed === 0, 'watch again')
        }
        sample(6.7)
        dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
        render(0)
        check(
          l.finished && !w.source && !chunks.visible && localStorage.getItem('t60.progress.v1') === saved,
          'skip',
        )
        press('replay')
        render(0)
        check(
          l.remaining === 60 &&
            !sparks.visible &&
            !rock.body.visible &&
            Math.abs(missile.doors[0].position.x + 99.085) < 1e-6,
          'reset',
        )
        render(60)
        check(l.phase === 'impact' && !sparks.visible && !chunks.visible, 'failure')
        render(4)
        check(l.phase === 'rewinding' && !w.source, 'rewind')
        render(8)
        check(l.remaining === 60 && !rock.body.visible && !sparks.visible && !chunks.visible, 'restored')
        return { gaps, flash, reduced, baseline }
      }),
    )
  },
  { viewport: { width: 1440, height: 900 } },
)
