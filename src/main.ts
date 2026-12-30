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
  sensitivity = get<HTMLInputElement>('[type=range]'),
  sound = get<HTMLInputElement>('#sound')
const prefs = preferences(),
  assets = new Assets(),
  audio = new Ambience()
let engine: Renderer | undefined, explorer: Explorer | undefined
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
function settings() {
  if (modal.open) return
  if (explorer) {
    explorer.locked = true
    explorer.clear()
  }
  document.exitPointerLock?.()
  modal.showModal()
}
get('#settings').onclick = settings
modal.onclose = () => {
  if (explorer) {
    explorer.locked = false
    explorer.capture()
  }
}
addEventListener('keydown', (e) => {
  if (modal.open) return
  if (e.code === 'F3') {
    e.preventDefault()
    debug.hidden = !debug.hidden
  }
  if (!title.hidden) {
    if (e.code === 'Enter' && !enter.hidden && document.activeElement === document.body) {
      e.preventDefault()
      e.stopImmediatePropagation()
      enter.click()
    }
  } else if (e.code === 'Tab') {
    e.preventDefault()
    settings()
  }
})
const afterPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
async function main() {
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
  const { mixer, gates } = facilities(k, plants)
  const water = waterfront(k, s, plants)
  k.seal()
  const comet = new Comet(k)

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
  let timer = 0
  control.onMode = () => {
    hint.hidden = true
    clearTimeout(timer)
    get('#skip').hidden = control.mode !== 'intro'
    if (control.mode === 'free' || control.mode === 'walk') {
      hint.textContent =
        control.mode === 'free'
          ? 'Free camera   /   E ↑    Q ↓    F2  Return'
          : 'WASD  Jog   ·   Ctrl  Walk   ·   Shift  Sprint   ·   Space  Jump   ·   Tab  Settings'
      hint.hidden = false
      timer = window.setTimeout(() => (hint.hidden = true), 3600)
    }
  }
  progress(90, 'Lighting scene')
  await afterPaint()
  let then = performance.now(),
    start = then,
    frames = 0,
    handle = 0
  function frame(now: number) {
    const dt = document.hidden ? 0 : Math.max(0, (now - then) / 1000)
    then = now
    if (!manual) render(dt)
    handle = requestAnimationFrame(frame)
  }
  function render(dt: number) {
    if (!modal.open) control.update(dt, k.time.value)
    k.time.value += Math.min(dt, 0.1)
    mixer.update(dt)
    k.lod(camera.position, quality[prefs.preset].range)
    water(prefs.preset === 'Low')
    sky.update()
    signals()
    renderer.draw(hero)
    audio.update(camera.position)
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
  document.addEventListener('visibilitychange', () => {
    then = performance.now()
    control.clear()
  })
  frame(then)
  progress(100, 'Ready')
  await afterPaint()
  loader.hidden = true
  enter.hidden = false
  enter.onclick = () => {
    if (title.hidden) return
    title.hidden = true
    audio.enable(prefs.sound)
    then = performance.now()
    control.start()
  }
  if (import.meta.env.DEV)
    Object.assign(window, {
      review: {
        renderer,
        comet,
        vehicle,
        control,
        physics,
        gates,
        k,
        hero,
        audio,
        render,
        pause: (value: boolean) => {
          manual = value
        },
      },
    })
  function dispose() {
    cancelAnimationFrame(handle)
    mixer.stopAllAction()
    mixer.uncacheRoot(mixer.getRoot())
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
    { once: true },
  )
  if (import.meta.hot) import.meta.hot.dispose(dispose)
}
main().catch((error) => {
  console.error(error)
  stage.textContent = 'Unable to load city. Reload to retry.'
  get('#percent').hidden = true
})
