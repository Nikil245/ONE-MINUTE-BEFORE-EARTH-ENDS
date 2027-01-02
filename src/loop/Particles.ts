import * as T from 'three'
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js'

export const seed = (i: number) => T.MathUtils.euclideanModulo(Math.sin(i * 12.9898 + 17.4) * 43758.5453, 1)
let index = 0
export const noise = new SimplexNoise({ random: () => seed(index++) })

// Billboards store centre + diameter, colour + opacity and a spin. Cloud density
// is baked once, so soft lit plumes need no per-pixel noise loops or new textures.
function cloud() {
  const size = 128,
    data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) + 0.5) / 64 - 1,
      y = (Math.floor(i / size) + 0.5) / 64 - 1
    let n = 0
    for (let f = 3; f <= 96; f *= 2) n += (noise.noise(x * f, y * f) * 1.3) / f
    const r = Math.hypot(x, y)
    data[i * 4] =
      255 * T.MathUtils.smoothstep(1 - r + n * 0.46, 0, 0.64) * (1 - T.MathUtils.smoothstep(r, 0.76, 1))
    data[i * 4 + 1] = 255 * T.MathUtils.clamp(0.53 + n * 0.73 + 0.17 * y, 0, 1)
  }
  const t = new T.DataTexture(data, size, size)
  t.magFilter = t.minFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}

export class Particles {
  private center: T.InstancedBufferAttribute
  private tint: T.InstancedBufferAttribute
  private spin: T.InstancedBufferAttribute
  private mesh: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  private count = 0
  constructor(
    scene: T.Object3D,
    private max: number,
    glow = false,
  ) {
    const geo = new T.InstancedBufferGeometry()
    // A circumscribed octagon clips only the zero-alpha corners of the
    // additive radial kernel. Keep the full square for turbulent smoke.
    if (glow) {
      const h = 0.5,
        d = Math.SQRT1_2 - h
      geo.setAttribute(
        'position',
        new T.Float32BufferAttribute(
          [-d, -h, 0, d, -h, 0, h, -d, 0, h, d, 0, d, h, 0, -d, h, 0, -h, d, 0, -h, -d, 0],
          3,
        ),
      )
      geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7])
    } else {
      const quad = new T.PlaneGeometry()
      geo.index = quad.index
      geo.setAttribute('position', quad.attributes.position)
    }
    const attribute = (name: string, n: number) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(T.DynamicDrawUsage)
      geo.setAttribute(name, a)
      return a
    }
    this.center = attribute('centerSize', 4)
    this.tint = attribute('tint', 4)
    this.spin = attribute('spin', 1)
    const material = new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: glow ? T.AdditiveBlending : T.NormalBlending,
      uniforms: glow ? {} : { density: { value: cloud() } },
      vertexShader: `
      attribute vec4 centerSize,tint;
      attribute float spin;
      varying vec4 paint;
      varying vec2 coord;
      void main(){
        paint=tint;
        coord=position.xy;
        float c=cos(spin),s=sin(spin);
        vec4 p=modelViewMatrix*vec4(centerSize.xyz,1.);
        p.xy+=mat2(c,s,-s,c)*coord*centerSize.w;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      uniform sampler2D density;
      varying vec4 paint;
      varying vec2 coord;
      void main(){
        ${
          glow
            ? `float r=max(0.,1.-2.*length(coord));
        gl_FragColor=vec4(paint.rgb,paint.a*r*r*r);`
            : `
        vec2 tex=texture2D(density,coord+.5).rg;
        gl_FragColor=vec4(paint.rgb*(.26+tex.g*1.46),paint.a*tex.r);`
        }
      }`,
    })
    this.mesh = new T.Mesh(geo, material)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.mesh.renderOrder = glow ? 9 : 8
    scene.add(this.mesh)
  }
  add(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a = 1, rotation = 0) {
    if (this.count === this.max || a <= 0 || size <= 0) return
    const i = this.count++
    this.center.setXYZW(i, x, y, z, size)
    this.tint.setXYZW(i, r, g, b, a)
    this.spin.setX(i, rotation)
  }
  flush() {
    this.mesh.visible = this.count > 0
    this.mesh.geometry.instanceCount = this.count
    if (this.count) {
      for (const attr of [this.center, this.tint, this.spin]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, this.count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
    this.count = 0
  }
}
