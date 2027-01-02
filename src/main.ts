import { Opening } from './opening/Opening'
import { Street } from './life/Street'
import { Simulation } from './life/Simulation'
import { Crowd } from './life/Crowd'
import { Traffic } from './life/Traffic'
import { Minimap } from './ui/Minimap'
import { campaignKey } from './loop/Campaign'
import { loadNotes, forget } from './life/Overheard'
import { journal } from './ui/Journal'
import { lab } from './world/Lab'
import { vault } from './world/Vault'
import { Secrets } from './loop/Secrets'
import { Aftermath } from './loop/Aftermath'
import { Loop } from './loop/Loop'
import { terminals } from './loop/Terminals'
import { TyreTrail } from './vehicle/TyreTrail'
import { Vehicle } from './vehicle/Vehicle'
import { Comet } from './vehicle/Comet'
import './ui/style.css'
import { Assets } from './core/Assets'
import { Renderer } from './core/Renderer'
import { Character } from './player/Character'
import { Explorer } from './core/Explorer'
import { Ambience } from './core/Ambience'
import { preferences, quality, type Preset } from './config'
import { Kit } from './world/Kit'
import { surfaces } from './world/Surfaces'
import { Planting } from './world/Planting'
import { atmosphere, waterfront } from './world/Horizon'
import { park } from './world/Park'
import { roads } from './world/Roads'
import { architecture } from './world/Architecture'
import { facilities } from './world/Facilities'

const get = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const title = get('#title'),
  enter = get<HTMLButtonElement>('#enter'),
  loader = get('#loader')
const stage = get('#stage'),
  debug = get('#debug'),
  hint = get('#hint'),
  modal = get<HTMLDialogElement>('dialog')
const preset = get<HTMLSelectElement>('select'),
  sensitivity = get<HTMLInputElement>('#sensitivity'),
  sound = get<HTMLInputElement>('#sound')
const prefs = preferences(),
  assets = new Assets(),
  audio = new Ambience()
let engine: Renderer | undefined, explorer: Explorer | undefined, loop: Loop | undefined
let opening: Opening | undefined
let focused = document.hasFocus()
let then = performance.now()
function syncPause() {
  if (!explorer || !loop) return
  explorer.inactive = !focused || document.hidden
  loop.clock.paused = explorer.inactive || modal.open
  audio.setPaused(loop.clock.paused)
  if (loop.clock.paused) {
    explorer.clear()
    explorer.physics.speed = 0
    audio.warnings?.stop()
  }
  then = performance.now()
}
for (const key of ['reduceFlash', 'reduceShake', 'subtitles', 'minimap'] as const) {
  const input = get<HTMLInputElement>('#' + key)
  input.checked = prefs[key]
  input.onchange = () => {
    prefs[key] = input.checked
    save()
  }
}
function progress(percent: number, text: string) {
  stage.textContent = text
  get('#percent').textContent = Math.round(percent) + '%'
  get<HTMLProgressElement>('progress').value = percent
}
function save() {
  try {
    localStorage.setItem('t60.settings', JSON.stringify(prefs))
  } catch {
    /* Private mode */
  }
  sound.checked = prefs.sound
  get('#audio span').textContent = prefs.sound ? 'Sound on' : 'Sound off'
  get('#audio svg').style.opacity = prefs.sound ? '1' : '.5'
  if (title.hidden) audio.enable(prefs.sound)
}
for (const key of ['musicVolume', 'narratorVolume'] as const) {
  const slider = get<HTMLInputElement>('#' + key)
  slider.value = String(prefs[key])
  slider.oninput = () => {
    prefs[key] = Number(slider.value)
    save()
  }
}
const volume = get<HTMLInputElement>('#voiceVolume')
volume.value = String(prefs.voiceVolume)
volume.oninput = () => {
  prefs.voiceVolume = Number(volume.value)
  save()
}
preset.value = prefs.preset
sensitivity.value = String(prefs.sensitivity)
save()
preset.onchange = () => {
  prefs.preset = preset.value as Preset
  engine?.configure(prefs.preset)
  save()
}
sensitivity.oninput = () => {
  prefs.sensitivity = Number(sensitivity.value)
  save()
}
get('#audio').onclick = sound.onchange = () => {
  prefs.sound = !prefs.sound
  save()
}
let showJournal: (() => void) | undefined
function openPanel(journal: boolean) {
  if (modal.open) return
  // Decode the launch cue while a returning player chooses a screening.
  // The Journal gesture creates a suspended context and never starts playback.
  if (journal && !title.hidden && prefs.sound && !audio.warnings && loop?.clock.endings.size)
    audio.enable(false)
  modal.querySelector('form')!.hidden = journal
  get('#journal').hidden = !journal
  if (explorer) {
    explorer.locked = true
    explorer.clear()
  }
  document.exitPointerLock?.()
  modal.showModal()
  syncPause()
}
get('#settings').onclick = () => openPanel(false)
modal.onclose = () => {
  // Close is queued. J followed by Tab can already have opened the other panel.
  if (modal.open) return
  modal.querySelector('form')!.hidden = false
  get('#journal').hidden = true
  syncPause()
  if (explorer) {
    explorer.locked = false
    explorer.capture()
  }
}
const events = new AbortController()
// A pending requestPointerLock can finish after the next panel opens.
document.addEventListener(
  'pointerlockchange',
  () => {
    if ((modal.open || loop?.clock.phase === 'victory') && document.pointerLockElement)
      document.exitPointerLock()
  },
  { signal: events.signal },
)
addEventListener(
  'keydown',
  (e) => {
    if (opening?.active && !modal.open) {
      if (e.code === 'Tab') {
        e.preventDefault()
        openPanel(false)
      } else opening.key(e)
      return
    }
    if (loop?.watching && !modal.open && e.code === 'KeyJ') return
    if (e.code === 'KeyJ' && !e.repeat && !e.ctrlKey && !e.metaKey) {
      if (modal.open && !get('#journal').hidden) modal.close()
      else if (!modal.open) showJournal?.()
      return
    }
    if (modal.open) return
    loop?.key(e)
    if (import.meta.env.DEV && e.code === 'F3') {
      e.preventDefault()
      debug.hidden = !debug.hidden
    }
    if (!title.hidden) {
      if (e.code === 'Enter' && !enter.hidden && document.activeElement === document.body) {
        e.preventDefault()
        e.stopImmediatePropagation()
        get<HTMLButtonElement>('#modes .primary').click()
      }
    } else if (e.code === 'Tab') {
      e.preventDefault()
      openPanel(false)
    }
  },
  { signal: events.signal },
)
const afterPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
async function main() {
  if (!document.createElement('canvas').getContext('webgl2')) {
    stage.textContent = 'Enable WebGL2 and hardware acceleration, then reload.'
    get('#percent').hidden = true
    return
  }
  if (matchMedia('(pointer: coarse)').matches) get('.genre').textContent = 'Keyboard and mouse required'
  const { Physics } = await assets.load((p) => progress(70 * p, 'Loading assets'))
  progress(72, 'Building city')
  await afterPaint()
  const renderer = (engine = new Renderer(prefs.preset)),
    physics = new Physics()
  const k = new Kit(renderer.scene, assets, physics),
    s = surfaces(k),
    plants = new Planting(k)
  const sky = atmosphere(k)
  park(k, s, plants)
  const signals = roads(k, s, plants)
  progress(79, 'Building districts')
  await afterPaint()
  architecture(k, s, plants)
  const site = facilities(k, plants)
  const { mixer, gates } = site
  const water = waterfront(k, s, plants)
  const targets = terminals(k)
  const shelter = vault(k)
  const research = lab(k)
  k.seal()
  const comet = new Comet(k)

  const map = new Minimap(k, events.signal)
  const life = new Simulation(physics.feet, comet)
  physics.street = life.street = new Street(life, physics, comet, k.parking, () => {
    renderer.gl.shadowMap.needsUpdate = true
  })
  const traffic = new Traffic(k)
  const crowd = new Crowd(renderer.scene, assets.protagonist)
  const camera = renderer.camera
  const hero = new Character(renderer.scene, assets.protagonist, audio)
  const vehicle = new Vehicle(comet, physics, hero, camera, audio, (active) => {
    renderer.gl.shadowMap.needsUpdate = true
    if (active === (comet.root.parent === hero.actor)) return
    comet.parked(!active)
    const parent = active ? hero.actor : renderer.scene
    parent.add(comet.root)
    renderer.occupied = active ? comet.root : undefined
  })
  physics.reset()
  const control = (explorer = new Explorer(camera, physics, hero, renderer.gl.domElement, prefs, vehicle))
  const game = (loop = new Loop(control, renderer, targets, hero, life))
  const secrets = new Secrets(game, control, shelter, hero, research, site)
  game.titlePlayback = (active) => {
    title.hidden = active
    audio.enable(active && prefs.sound)
    if (!active) {
      hero.root.visible = false
      control.update(0, k.time.value)
    }
  }
  showJournal = journal(game, modal, () => openPanel(true))
  get('#openJournal').hidden = false
  const effects = new Aftermath(renderer, k, hero, sky.alarm, sky.burst, prefs)
  const film = (opening = new Opening(renderer, hero, research, effects, prefs, (watch) => {
    then = performance.now()
    control.cinematic = false
    if (watch) {
      title.hidden = false
      audio.enable(false)
      control.update(0, k.time.value)
    } else control.reset()
  }))
  get('#filmSettings').onclick = () => openPanel(false)
  const tyres = new TyreTrail(renderer.scene)
  let taught = false
  control.onMode = () => {
    if (control.mode === 'walk') game.clock.begin()
    hint.hidden = true
    get('#skip').hidden = control.mode !== 'intro'
    if (control.mode === 'free' || (control.mode === 'walk' && !taught && game.clock.number === 1)) {
      hint.textContent =
        control.mode === 'free'
          ? 'Free camera   /   E ↑    Q ↓    F2  Return'
          : 'WASD Move  ·  Shift Sprint  ·  Space Jump  ·  E Interact / Drive  ·  L Look up  ·  J Journal  ·  Tab Settings'
      if (control.mode === 'walk') taught = true
      hint.hidden = false
    }
  }
  progress(90, 'Lighting scene')
  await afterPaint()
  then = performance.now()
  let start = then,
    frames = 0,
    handle = 0
  function frame(now: number) {
    const dt = document.hidden ? 0 : Math.min(0.25, Math.max(0, (now - then) / 1000))
    then = now
    if (!manual) render(dt)
    handle = requestAnimationFrame(frame)
  }
  function advance(dt: number) {
    if (game.clock.paused) return
    game.update(dt, k.time.value)
    game.story.update()
    if (!game.watching) tyres.sample(game.clock, vehicle.drive, control.mode === 'driving')
    life.impact = vehicle.drive.impact
    life.onFoot = control.mode === 'walk'
    // The 36 s Journal launch pose is for the rock. Seeking street history
    // to that time from the title would step 1,080 ticks on the first frame.
    const holdStreet =
      game.watching && game.clock.intercepting && !(game.clock.finale && game.clock.sceneTime >= 10)
    life.advance(game.clock, prefs.preset, control.introTime, holdStreet ? life.time : undefined)
    game.family.update()
    if (game.clock.phase === 'intro') {
      k.time.value += dt
      mixer.update(dt)
    } else {
      k.time.value = game.clock.worldTime
      mixer.setTime(k.time.value)
    }
  }
  function drawCity() {
    k.lod(camera.position, quality[prefs.preset].range)
    sky.update()
    signals(life.time)
    crowd.draw(life, camera, film.active ? film.time : undefined)
    water(prefs.preset === 'Low', crowd.frustum)
    traffic.draw(life, camera.position, physics.feet, comet, prefs.reduceFlash, crowd.frustum)
  }
  function render(dt: number) {
    if (film.active) {
      film.update(dt, game.clock.paused)
      if (film.active) {
        k.time.value = film.clock.worldTime
        mixer.setTime(k.time.value)
        life.advance(film.clock, prefs.preset, 0, film.streetTime)
        game.family.update()
        film.draw()
        drawCity()
        renderer.draw(hero)
        effects.restoreCamera()
        film.restore()
        return
      }
      dt = 0
    }
    advance(dt)
    if (control.mode === 'walk' && game.clock.elapsed >= 7) hint.hidden = true
    tyres.draw(game.clock.exploring ? game.clock.elapsed : life.time)
    const flash = effects.sample(game.clock, control.mode === 'driving' ? life.impact : 0)
    secrets.sample(renderer)
    game.display(effects.rock.body.visible ? effects.rock.body.position : null, flash)
    map.draw(game, control, hero, camera, prefs.minimap)
    drawCity()
    if (prefs.sound) audio.street?.update(life, game.clock, camera.position)
    if (!game.clock.paused) {
      if (game.story.line) audio.voices?.stop()
      if (!audio.narration?.update(game.story, prefs)) audio.voices?.update(life, game.clock, camera, prefs)
    }
    game.story.poseHead(prefs.reduceFlash)
    renderer.draw(hero)
    game.story.restore()
    effects.restoreCamera()
    if (prefs.sound && !game.clock.paused) audio.warnings?.update(game.clock)
    audio.update(camera.position, game.clock.intercepting && game.clock.elapsed < 9.4)
    const now = performance.now()
    frames++
    if (now - start >= 500) {
      const info = renderer.gl.info.render
      const driving = control.mode === 'driving'
      if (!debug.hidden)
        debug.textContent = [
          'T−60  /  ' + prefs.preset.toUpperCase(),
          Math.round((1000 * frames) / (now - start)) + ' FPS',
          info.calls + ' draw calls',
          info.triangles.toLocaleString() + ' triangles',
          driving
            ? 'DRIVING  /  ' + vehicle.drive.speed.toFixed(2) + ' m/s'
            : hero.motion.state + '  /  ' + physics.speed.toFixed(2) + ' m/s',
          driving ? 'Procedural seated pose' : 'Clip  ' + hero.motion.active,
          driving
            ? 'Steer  ' + vehicle.drive.steer.toFixed(2) + ' rad'
            : 'Grounded  ' + (physics.grounded ? 'yes' : 'no'),
          'Character  ' + hero.triangles.toLocaleString() + ' tris',
          'Camera distance  ' +
            (control.mode === 'walk' || driving
              ? control.distance
              : camera.position.distanceTo(hero.root.position)
            ).toFixed(2) +
            ' m',
          'Player  ' +
            (driving ? comet.root.position : physics.feet)
              .toArray()
              .map((v) => v.toFixed(2))
              .join('  '),
          'Camera  ' +
            camera.position
              .toArray()
              .map((v) => v.toFixed(1))
              .join('  '),
          assets.count + ' resources loaded',
        ].join('\n')
      start = now
      frames = 0
    }
  }
  let manual = false
  const options = { signal: events.signal }
  document.addEventListener('visibilitychange', syncPause, options)
  window.addEventListener(
    'blur',
    () => {
      focused = false
      syncPause()
    },
    options,
  )
  window.addEventListener(
    'focus',
    () => {
      focused = true
      syncPause()
    },
    options,
  )
  syncPause()
  frame(then)
  secrets.prepare(renderer)
  progress(100, 'Ready')
  await afterPaint()
  loader.hidden = true
  enter.hidden = false
  const resume = get<HTMLButtonElement>('#resumeStory'),
    fresh = get<HTMLButtonElement>('#newStory'),
    explore = get<HTMLButtonElement>('#explore')
  let saved = false
  try {
    saved = !!localStorage.getItem(campaignKey)
  } catch {
    /* session only */
  }
  function book(story: boolean, reset = false) {
    if (!reset && story === game.clock.storyMode) return
    game.clock.load(story, reset)
    loadNotes(story)
    if (reset) {
      game.story.clear()
      forget()
    } else game.story.load()
    game.pin = undefined
  }
  book(saved)
  explore.disabled = game.clock.chapter !== 8
  explore.title = explore.disabled ? 'Complete Story to unlock' : ''
  resume.disabled = !saved || !explore.disabled
  ;(!explore.disabled ? explore : resume.disabled ? fresh : resume).className = 'primary'
  get('#modes').hidden = false
  get('#switchBook').onclick = () => {
    book(!game.clock.storyMode)
    modal.close()
    showJournal?.()
  }
  get('#watchIntro').onclick = () => startMode(game.clock.storyMode, false, true)
  enter.onclick = () => startMode(false)
  fresh.onclick = () => {
    if (!saved || confirm('Replace your Story progress and Story memories? Classic Mode is unaffected.'))
      startMode(true, true)
  }
  resume.onclick = explore.onclick = () => startMode(true)
  function startMode(story: boolean, reset = false, watch = false) {
    if (title.hidden) return
    book(story, reset)
    title.hidden = true
    audio.enable(prefs.sound)
    then = performance.now()
    if (watch || reset) {
      control.cinematic = true
      film.start(audio.context, watch)
    } else control.start()
  }
  if (import.meta.env.DEV)
    Object.assign(window, {
      review: {
        film,
        life,
        crowd,
        traffic,
        tyres,
        renderer,
        comet,
        vehicle,
        control,
        physics,
        gates,
        k,
        hero,
        audio,
        game,
        effects,
        secrets,
        advance,
        render,
        pause: (value: boolean) => {
          manual = value
        },
      },
    })
  function dispose() {
    film.mix.stop()
    events.abort()
    cancelAnimationFrame(handle)
    mixer.stopAllAction()
    mixer.uncacheRoot(mixer.getRoot())
    crowd.poses.dispose()
    hero.dispose()
    control.dispose()
    physics.dispose()
    renderer.dispose()
    audio.dispose()
  }
  addEventListener(
    'pagehide',
    (e) => {
      if (!e.persisted) dispose()
    },
    { once: true, signal: events.signal },
  )
  if (import.meta.hot) import.meta.hot.dispose(dispose)
}
main().catch((error) => {
  console.error(error)
  stage.textContent = 'Unable to load city. Reload to retry.'
  get('#percent').hidden = true
})
