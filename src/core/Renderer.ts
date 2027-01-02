import * as T from 'three'
import { contactTime, splitTime } from '../loop/Interception'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'
import contact from '../shaders/contact.glsl?raw'
import { quality, type Preset } from '../config'
import { sunDirection } from '../world/Horizon'
import type { Character } from '../player/Character'

export class Renderer {
  occupied?: T.Group
  private caster = new T.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.05, 8)
  private depth = new T.MeshDepthMaterial({ side: T.DoubleSide })
  private shadow = new T.WebGLRenderTarget(512, 512, { depthTexture: new T.DepthTexture(512, 512) })
  private aim = new T.Vector3()
  private focus = new T.Vector3()
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(52, 1, 0.065, 1350)
  gl = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  private composer = new EffectComposer(
    this.gl,
    new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      depthTexture: new T.DepthTexture(1, 1),
    }),
  )
  private contact = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      zBuffer: { value: null },
      quality: { value: 1 },
      film: { value: 0 },
      plume: { value: new T.Vector4() },
      pressure: { value: new T.Vector4() },
      focalDistance: { value: 0 },
      player: { value: false },
      playerDepth: { value: null },
      viewToSun: { value: new T.Matrix4() },
      viewToWorld: { value: null },
      leftFoot: { value: new T.Vector3() },
      rightFoot: { value: new T.Vector3() },
      scale: { value: new T.Vector2() },
      clipRange: { value: new T.Vector2(this.camera.near, this.camera.far) },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv;gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: contact,
  })
  private bloom = new UnrealBloomPass(new T.Vector2(256, 144), 0.192, 0.61, 0.88)
  private aa = new ShaderPass(FXAAShader)
  readonly sun = new T.DirectionalLight(0xffce85, 5.26)
  private anchor = new T.Vector3(999, 999, 999)
  private preset: Preset = 'High'
  constructor(preset: Preset) {
    this.contact.uniforms.playerDepth.value = this.shadow.depthTexture
    this.contact.uniforms.viewToWorld.value = this.camera.matrixWorld
    this.caster.layers.set(1)
    this.depth.colorWrite = false
    this.gl.outputColorSpace = T.SRGBColorSpace
    this.gl.toneMapping = T.ACESFilmicToneMapping
    this.gl.toneMappingExposure = 1.01
    this.gl.shadowMap.enabled = true
    this.gl.shadowMap.type = T.PCFSoftShadowMap
    this.gl.shadowMap.autoUpdate = false
    this.gl.info.autoReset = false
    document.body.prepend(this.gl.domElement)
    this.sun.castShadow = true
    this.sun.shadow.bias = -0.00017
    this.sun.shadow.normalBias = 0.035
    this.scene.add(this.sun, this.sun.target)
    // Bloom is a chain of full-screen filters. None of its eleven
    // intermediate textures needs a depth attachment.
    for (const target of [
      this.bloom.renderTargetBright,
      ...this.bloom.renderTargetsHorizontal,
      ...this.bloom.renderTargetsVertical,
    ])
      target.depthBuffer = false
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.composer.addPass(this.contact)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
    this.composer.addPass(this.aa)
    this.configure(preset)
    window.addEventListener('resize', this.resize)
  }
  configure(preset: Preset) {
    this.preset = preset
    const q = quality[preset]
    this.bloom.enabled = q.bloom
    this.contact.uniforms.quality.value = preset === 'High' ? 1 : 0
    const sh = this.sun.shadow
    sh.mapSize.setScalar(q.shadow)
    if (sh.map) {
      sh.map.dispose()
      sh.map = null!
    }
    this.anchor.setScalar(999)
    this.resize()
  }
  private resize = () => {
    const width = innerWidth,
      height = innerHeight
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    const ratio = Math.min(devicePixelRatio, quality[this.preset].ratio, 2160 / Math.max(width, height))
    this.gl.setPixelRatio(ratio)
    this.gl.setSize(width, height)
    // The composer owns a custom target with pixel ratio one. Resize once
    // in physical pixels so changing presets doesn't resize every pass twice.
    this.composer.setSize(Math.floor(width * ratio), Math.floor(height * ratio))
    this.bloom.setSize(Math.round(width * ratio * 0.5), Math.round(height * ratio * 0.5))
    this.aa.uniforms.resolution.value.set(1 / (width * ratio), 1 / (height * ratio))
  }
  // Layer 1 contains the skin and, while occupied, the opaque Comet silhouette.
  private castPlayer(hero: Character) {
    const uniforms = this.contact.uniforms
    const c = this.caster
    const vehicle = this.occupied
    const size = vehicle ? 3.55 : 1.5
    if (c.right !== size) {
      Object.assign(c, { left: -size, right: size, top: size, bottom: -size, far: vehicle ? 13 : 8 })
      c.updateProjectionMatrix()
    }
    this.aim.copy((vehicle ?? hero.root).position)
    this.aim.y += vehicle ? 0.7 : 0.92
    c.position.copy(this.aim).addScaledVector(sunDirection, vehicle ? 6 : 3)
    c.lookAt(this.aim)
    hero.actor.overrideMaterial = this.depth
    this.gl.setRenderTarget(this.shadow)
    this.gl.render(hero.actor, c)
    this.gl.setRenderTarget(null)
    hero.actor.overrideMaterial = null
    uniforms.viewToSun.value
      .multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
      .multiply(this.camera.matrixWorld)
    uniforms.leftFoot.value.set(0, -0.091, 0.057).applyMatrix4(hero.left.matrixWorld)
    uniforms.rightFoot.value.set(0, -0.091, 0.057).applyMatrix4(hero.right.matrixWorld)
  }
  focusFilm(distance: number, active: boolean) {
    this.contact.uniforms.film.value = Number(active)
    this.contact.uniforms.focalDistance.value = distance
  }
  private projected = new T.Vector3()
  // Compile the hidden impact and breakup materials for the composer's linear target.
  // Compiling against the canvas would cache a different output transform.
  prepare(group: T.Group) {
    const previous = this.gl.getRenderTarget()
    this.gl.setRenderTarget(this.composer.readBuffer)
    try {
      void this.gl.compileAsync(group, this.camera, this.scene)
    } finally {
      this.gl.setRenderTarget(previous)
    }
  }
  interception(t: number, exhaust: T.Vector3, hit: T.Vector3, pulse: number, steady: boolean) {
    const { plume, pressure } = this.contact.uniforms
    const night = t >= 0 ? 1 - T.MathUtils.smoothstep(t, 8.6, 10.5) : 0
    this.gl.toneMappingExposure = 1.01 - night * (0.23 + 0.36 * T.MathUtils.smoothstep(t, 2, 5.9))
    this.bloom.strength = 0.192 - 0.088 * night + pulse * 0.062
    plume.value.w = pressure.value.w = 0
    if (t < 0 || t >= 8 || steady) return
    this.camera.updateMatrixWorld()
    const pos = this.projected.copy(t < contactTime ? exhaust : hit).project(this.camera)
    if (pos.z > 1 || pos.z < 0) return
    if (t > 0.8 && t < 4.18) plume.value.set(0.5 + 0.5 * pos.x, 0.5 + 0.5 * pos.y, t, 1)
    if (t >= contactTime && t < 7.5)
      pressure.value.set(
        0.5 + 0.5 * pos.x,
        0.5 + 0.5 * pos.y,
        t < splitTime ? t - contactTime : t - splitTime,
        t < splitTime ? 0.48 : 1,
      )
  }
  draw(hero?: Character) {
    const p = this.camera.position
    const aerial = p.y > 14
    // Keep a small overlap between street cells. Turning the camera or
    // idling on a boundary should not rebuild the static shadow atlas.
    const cell = (v: number, last: number) =>
      this.anchor.y === 4 && Math.abs(v - last) < 14 ? last : Math.round(v / 22) * 22
    const focus = this.focus.set(
      aerial ? Math.round(p.x / 55) * 55 : cell(p.x, this.anchor.x),
      aerial ? 25 : 4,
      aerial ? Math.round(p.z / 55) * 55 - 46 : cell(p.z, this.anchor.z + 7) - 7,
    )
    if (!focus.equals(this.anchor)) {
      this.anchor.copy(focus)
      const size = aerial ? 145 : 60
      const c = this.sun.shadow.camera
      Object.assign(c, { left: -size, right: size, top: size, bottom: -size, near: 0.2, far: 454 })
      c.updateProjectionMatrix()
      this.sun.target.position.copy(focus)
      this.sun.position.copy(focus).addScaledVector(sunDirection, 219)
      this.gl.shadowMap.needsUpdate = true
    }
    this.gl.info.reset()
    this.camera.updateMatrixWorld()
    const visible = hero?.root.visible && hero.root.position.distanceToSquared(p) < 65 * 65
    this.contact.uniforms.player.value = !!visible
    if (visible) this.castPlayer(hero)
    const proj = this.camera.projectionMatrix.elements
    this.contact.uniforms.scale.value.set(1 / proj[0], 1 / proj[5])
    this.contact.uniforms.zBuffer.value = this.composer.readBuffer.depthTexture
    this.composer.render()
  }
  dispose() {
    window.removeEventListener('resize', this.resize)
    const resources = new Set<T.Material | T.BufferGeometry | T.Texture | T.InstancedMesh>()
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        resources.add(o.geometry)
        if (o instanceof T.InstancedMesh) resources.add(o)
        const m = o.material as T.Material
        resources.add(m)
        for (const v of Object.values(m)) if (v instanceof T.Texture) resources.add(v)
        if (m.userData.warning instanceof T.Texture) resources.add(m.userData.warning)
        if (m instanceof T.ShaderMaterial)
          for (const u of Object.values(m.uniforms))
            if (u.value instanceof T.Texture) resources.add(u.value)
      }
    })
    for (const r of resources) r.dispose()
    this.scene.environment?.dispose()
    this.depth.dispose()
    this.shadow.dispose()
    this.sun.shadow.dispose()
    this.composer.passes.forEach((p) => p.dispose())
    this.composer.dispose()
    this.gl.dispose()
    this.gl.domElement.remove()
  }
}
