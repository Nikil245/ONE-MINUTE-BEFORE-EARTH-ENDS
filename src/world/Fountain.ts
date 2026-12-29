import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Kit, standard, tau, V } from './Kit'
import type { Surfaces } from './Surfaces'

const travertine = 0xe8c9a2,
  pale = 0xffe5c6,
  gold = 0xb0874a
export function fountain(k: Kit, s: Surfaces) {
  const basin = new T.Group()
  k.scene.add(basin)
  const marble = s.stone.clone()
  marble.onBeforeCompile = s.stone.onBeforeCompile
  marble.customProgramCacheKey = s.stone.customProgramCacheKey
  marble.color.setRGB(1.94, 1.96, 1.94)
  function turn(profile: number[][], segments: number, c: number, m: T.Material = marble) {
    const g = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      segments,
      Math.PI / segments,
    )
    k.place(g, m, c, 0, 0, 0)
  }
  turn(
    [
      [0.02, 0.163],
      [3.66, 0.163],
      [3.66, 0.245],
      [3.59, 0.314],
      [3.53, 0.34],
      [3.51, 0.425],
      [3.41, 0.47],
      [3.39, 0.82],
      [3.43, 0.89],
      [3.13, 0.89],
      [3.12, 0.38],
      [0.02, 0.38],
    ],
    8,
    travertine,
  )
  turn(
    [
      [3.38, 0.785],
      [3.53, 0.845],
      [3.54, 0.946],
      [3.49, 0.99],
      [3.085, 0.99],
      [3.04, 0.946],
      [3.04, 0.87],
      [3.21, 0.819],
    ],
    8,
    pale,
  )
  turn(
    [
      [3.402, 0.5],
      [3.442, 0.51],
      [3.44, 0.55],
      [3.403, 0.566],
    ],
    8,
    gold,
    k.metal,
  )
  for (let i = 0; i < 8; i++)
    k.local(0, 0, (i * tau) / 8, () => {
      for (const dx of [-0.85, 0, 0.85]) {
        k.box(dx, 0.674, 3.145, 0.74, 0.19, 0.04, 0x977c61)
        k.box(dx, 0.674, 3.17, 0.68, 0.146, 0.04, 0xd9bd9f)
      }
      k.shade(0, 3.11, 5.9, 2)
    })
  for (let i = 0; i < 4; i++) {
    const angle = (i * tau) / 8
    k.barrier(0, 0.599, 0, 2.765, 1.073, 6.707, 2.4, angle)
  }
  // Protect the orbit camera from the projecting bowls and the arcing spray.
  k.physics.cylinder(0, 1.22, 0, 2.18, 2.44)
  k.physics.cylinder(0, 2.93, 0, 1.01, 1.86)
  const base = [
    [0.82, 0.54],
    [0.82, 0.88],
    [0.76, 0.96],
    [0.59, 1],
    [0.52, 1.095],
    [0.42, 1.16],
    [0.34, 1.35],
    [0.43, 1.52],
    [0.64, 1.59],
    [0.83, 1.64],
    [1.025, 1.71],
    [1.19, 1.86],
    [1.225, 1.97],
    [1.24, 2.05],
    [1.23, 2.11],
    [1.14, 2.11],
    [1.08, 1.99],
    [0.085, 1.98],
  ]
  turn(base, 48, pale)
  turn(
    base.map(([r, y]) => [r * 0.558, 2 + (y - 0.67) * 0.689]),
    40,
    pale,
  )
  for (const [h, r] of [
    [1.145, 0.498],
    [1.988, 1.25],
    [2.34, 0.279],
    [2.919, 0.698],
    [3.08, 0.113],
  ]) {
    turn(
      [
        [r * 0.87, h - 0.045],
        [r, h - 0.033],
        [r, h + 0.032],
        [r * 0.87, h + 0.047],
      ],
      48,
      gold,
      k.metal,
    )
  }
  const pool = standard({ color: 0x44c8cb, roughness: 0.17, metalness: 0.29, emissive: 0x094652 })
  pool.onBeforeCompile = (shader) => {
    shader.uniforms.clock = k.time
    shader.fragmentShader =
      'uniform float clock;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec2 wp = (vec4(-vViewPosition,1.) * viewMatrix).xz + cameraPosition.xz;
      float ripple = sin(length(wp)*23.-clock*4.1+sin(13.*wp.x+clock)*1.3);
      normal=normalize(normal+vec3(.18*sin(17.*wp.y+clock+ripple),.1*ripple,.23*sin(31.*wp.x+wp.y+clock*2.)));
      diffuseColor.rgb+=.08*ripple;
    `,
      )
  }
  for (const [h, r, n] of [
    [0.868, 3.108, 8],
    [2.099, 1.171, 48],
    [2.984, 0.635, 40],
  ]) {
    const mesh = new T.Mesh(new T.CircleGeometry(r, n, Math.PI / n).rotateX(-Math.PI / 2), pool)
    mesh.position.y = h
    mesh.receiveShadow = true
    basin.add(mesh)
  }
  // Parabolic spillways, thin jets and ballistic spray share the same landing radii.
  const streams: T.BufferGeometry[] = [],
    foam: T.BufferGeometry[] = []
  const drops: number[] = [],
    phase: number[] = [],
    splash: number[] = []
  for (const [y0, y1, r0, r1, count, arc, size] of [
    [3.04, 2.095, 0.06, 0.9, 10, 0.78, 0.026],
    [2.99, 2.09, 0.63, 1, 12, 0.09, 0.043],
    [2.11, 0.87, 1.17, 1.77, 24, 0.11, 0.051],
    [0.93, 0.873, 0.74, 2.58, 12, 1.19, 0.033],
  ]) {
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count + y0 * 0.29,
        dx = Math.cos(a),
        dz = Math.sin(a)
      const points = Array.from({ length: 15 }, (_, j) => {
        const t = j / 14,
          r = r0 + (r1 - r0) * t
        return V(dx * r, y0 + (y1 - y0) * t * t + arc * 4 * t * (1 - t), dz * r)
      })
      const curve = new T.CatmullRomCurve3(points)
      streams.push(new T.TubeGeometry(curve, 20, size, 6, false))
      for (let j = 0; j < 26; j++) {
        const t = k.rand(),
          p = curve.getPoint(t)
        drops.push(p.x, p.y, p.z)
        phase.push(k.rand(), size, t)
        splash.push(dx * r1 + (k.rand() - 0.5) * 0.28, y1, dz * r1 + (k.rand() - 0.5) * 0.28)
      }
      for (let j = 0; j < 3; j++)
        foam.push(
          new T.IcosahedronGeometry(1, 0)
            .scale(0.16, 0.056, 0.137)
            .translate(dx * r1 + (k.rand() - 0.5) * 0.18, y1 + 0.012, dz * r1 + (k.rand() - 0.5) * 0.19),
        )
    }
  }
  const liquid = standard({
    color: 0xa3ecfb,
    emissive: 0x7ca5b2,
    roughness: 0.1,
    metalness: 0.38,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  })
  liquid.onBeforeCompile = (s) => {
    s.uniforms.clock = k.time
    s.vertexShader =
      'uniform float clock;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    transformed.xz*=1.+.009*sin(position.y*24.+clock*9.+position.z*12.);
    `,
      )
    s.fragmentShader =
      'uniform float clock;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      diffuseColor.a*=.77+.23*sin(vViewPosition.y*30.-clock*8.);
    `,
      )
  }
  basin.add(new T.Mesh(mergeGeometries(streams), liquid), new T.Mesh(mergeGeometries(foam), liquid))
  const g = new T.BufferGeometry()
  for (const [name, array] of Object.entries({ position: drops, phase, splash }))
    g.setAttribute(name, new T.Float32BufferAttribute(array, 3))
  const spray = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: k.time },
    vertexShader: `attribute vec3 phase,splash; uniform float clock; varying float intensity;
    void main(){
      float t=fract(clock*(1.65+phase.y*11.)+phase.x);
      vec3 p=position;
      if(phase.x<.5){
        p=splash+vec3(sin(phase.z*70.)*.19*t,.88*t*(1.-t),cos(phase.z*44.)*.2*t);
      }else{
        p+=vec3(.063*sin(phase.x*73.),.19*(.5-t),.087*cos(phase.x*103.));
      }
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(20.*(1.+phase.z)/-mv.z,1.,7.);
      intensity=sin(t*3.14159);
    }`,
    fragmentShader: `varying float intensity;
    void main(){
      gl_FragColor=vec4(1.75,2.,2.1,intensity*(1.-smoothstep(.18,.5,length(gl_PointCoord-.5))));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  basin.add(new T.Points(g, spray))
}
