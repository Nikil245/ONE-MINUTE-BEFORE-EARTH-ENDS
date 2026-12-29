import './ui/style.css'
import { Assets } from './core/Assets'
import { Renderer } from './core/Renderer'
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
  const mixer = facilities(k, plants)
  const water = waterfront(k, s, plants)
  k.seal()
  physics.reset()
  const camera = renderer.camera
  const control = (explorer = new Explorer(camera, physics, renderer.gl.domElement, prefs))
  let timer = 0
  control.onMode = () => {
    hint.hidden = true
    clearTimeout(timer)
    get('#skip').hidden = control.mode !== 'intro'
    if (control.mode === 'free' || control.mode === 'walk') {
      hint.textContent =
        control.mode === 'free'
          ? 'Free camera   /   E ↑    Q ↓    F2  Return'
          : 'WASD  Move   ·   Shift  Sprint   ·   Tab  Settings'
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
    if (!modal.open) control.update(dt, k.time.value)
    k.time.value += Math.min(dt, 0.1)
    mixer.update(dt)
    k.lod(camera.position, quality[prefs.preset].range)
    water(prefs.preset === 'Low')
    sky.update()
    signals()
    renderer.draw()
    audio.update(camera.position)
    frames++
    if (now - start >= 500) {
      const info = renderer.gl.info.render
      if (!debug.hidden)
        debug.textContent = [
          'T−60  /  ' + prefs.preset.toUpperCase(),
          Math.round((1000 * frames) / (now - start)) + ' FPS',
          info.calls + ' draw calls',
          info.triangles.toLocaleString() + ' triangles',
          'XYZ  ' +
            camera.position
              .toArray()
              .map((v) => v.toFixed(1))
              .join('  '),
          assets.count + ' resources loaded',
        ].join('\n')
      start = now
      frames = 0
    }
    handle = requestAnimationFrame(frame)
  }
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
  if (import.meta.env.DEV) Object.assign(window, { review: { renderer, control, physics, k } })
  function dispose() {
    cancelAnimationFrame(handle)
    mixer.stopAllAction()
    mixer.uncacheRoot(mixer.getRoot())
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
