import * as T from 'three'
import { Kit, standard, tau, V } from './Kit'

export class Planting {
  private leaves = standard({ roughness: 0.94 })
  private crown = new T.IcosahedronGeometry(1, 1).scale(0.899, 0.918, 0.895)
  private bud = new T.IcosahedronGeometry(1, 0)
  private fir = new T.ConeGeometry(1, 1, 11, 3)
  private foliage: T.BufferGeometry
  private blade = new T.ConeGeometry(1, 1, 5).translate(0, 0.5, 0)
  constructor(private k: Kit) {
    this.leaves.onBeforeCompile = (s) => {
      s.uniforms.clock = k.time
      s.vertexShader =
        'uniform float clock;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 loc=instanceMatrix[3].xyz;
          // Broad gusts travel through neighbouring crowns. Smaller
          // eddies ripple the exposed tips without shifting the trunks.
          float gust=sin(clock*1.18-dot(loc.xz,vec2(.27,.14)));
          float flutter=sin(clock*4.61+dot(loc.xz,vec2(.85,.49))+position.x*3.9+position.z*2.2);
          float flex=clamp(.51+.5*position.y,0.,1.);
          float breeze=(.052*gust+.013*flutter)*flex;
          transformed+=vec3(.91*breeze,.006*flutter*flex,.45*breeze);
        #endif
      `,
        )
    }
    // Irregular crowns with smaller sunlit leaf clusters along the silhouette.
    const verts: number[] = [],
      colors: number[] = [],
      normals: number[] = []
    for (let i = 0; i < 235; i++) {
      const radial = V(k.rand() - 0.5, k.rand() - 0.5, k.rand() - 0.5).normalize()
      const p = radial.clone().multiplyScalar(0.84 + k.rand() * 0.28)
      const a = V(k.rand() - 0.5, k.rand() - 0.25, k.rand() - 0.5)
        .normalize()
        .multiplyScalar(0.072 + k.rand() * 0.129)
      const b = radial.clone().cross(a).multiplyScalar(0.73)
      const shade = 0.46 + k.rand() * 0.66 + radial.y * 0.14
      for (const q of [p.clone().add(a), p.clone().add(b), p.clone().sub(a)]) {
        verts.push(...q)
        normals.push(...radial)
        colors.push(shade * 1.14, shade, shade * 0.76)
      }
    }
    this.foliage = new T.BufferGeometry()
    for (const [name, array] of Object.entries({ position: verts, color: colors, normal: normals })) {
      this.foliage.setAttribute(name, new T.Float32BufferAttribute(array, 3))
    }
    this.leaves.vertexColors = true
    this.crown.computeVertexNormals()
    for (const g of [this.crown, this.bud, this.fir, this.blade]) {
      const p = g.attributes.position,
        col = []
      for (let i = 0; i < p.count; i++) {
        const shade = 0.9 + p.getY(i) * 0.32
        col.push(shade, shade, shade)
      }
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    }
  }
  tree(x: number, z: number, s = 1, rich = false) {
    const k = this.k
    const trunk = k.pick([0x624233, 0x513932, 0x593d2c]),
      h = 2.55 * s
    const color = k.pick([0x639034, 0x7d9837, 0x548347, 0x96a537, 0x648735, 0x46784b, 0xa5a23e])
    k.shade(x, z, 4.4 * s, 4 * s, rich ? 0.21 : 0.16)
    k.post(x, 0.13 + h * 0.5, z, 0.226 * s, h, trunk, true)
    k.post(x, 0.3 * s, z, 0.315 * s, 0.44 * s, trunk, true)
    const p = k.at(x, 1.45, z)
    k.physics.cylinder(p.x, p.y, p.z, 0.24 * s, 2.9)
    const a0 = k.rand() * tau
    for (let i = 0; i < 6; i++) {
      const a = i * 2.42 + a0,
        radius = i === 5 ? 0 : s * (0.81 + k.rand() * 0.54)
      const dx = Math.cos(a) * radius,
        dz = Math.sin(a) * radius
      const y = (i === 5 ? 5 : 3.28 + k.rand() * 1.25) * s
      const w = s * (0.99 + k.rand() * 0.54),
        height = w * (0.81 + k.rand() * 0.39)
      if (i < 5) {
        k.line(
          [x, h * (0.59 + i * 0.069), z],
          [x + dx * 0.81, y * 0.8, z + dz * 0.81],
          s * 0.116,
          trunk,
          true,
        )
        if (rich)
          k.line(
            [x + dx * 0.57, y * 0.69, z + dz * 0.57],
            [x + dx * 1.41, y * 0.87, z + dz * 1.4],
            s * 0.057,
            trunk,
            true,
          )
      }
      const c = new T.Color(color).multiplyScalar(0.67 + k.rand() * 0.5)
      k.place(this.crown, this.leaves, c, x + dx, y, z + dz, w, height, w * 0.95, a)
      k.place(
        this.foliage,
        this.leaves,
        c,
        x + dx,
        y,
        z + dz,
        w * 1.06,
        height * 1.07,
        w * 1.05,
        a,
        false,
        true,
      )
    }
  }
  palm(x: number, z: number, h: number) {
    const k = this.k
    k.shade(x, z, 2.67, 2.67, 0.17)
    k.obstacle(x, h / 2, z, 0.39, h, 0.395)
    k.post(x, h / 2 + 0.1, z, 0.28, h, 0x70533b, true)
    for (let i = 0; i < 10; i++) k.post(x, h * 0.087 * i + 0.4, z, 0.293 - i * 0.007, 0.087, 0x583f31)
    for (let i = 0; i < 12; i++) {
      const a = i * 2.402,
        up = i % 3
      k.local(x, z, a, () => {
        const p = (t: number) =>
          V(0, h + 0.149 + (4.45 + up * 1.32) * t - 5.64 * t * t, (3.41 - up * 0.45) * t)
        for (let j = 0; j < 6; j++) {
          const start = p(j / 6),
            end = p((j + 1) / 6),
            d = end.clone().sub(start),
            mid = start.lerp(end, 0.5)
          const width = 0.168 + 0.31 * Math.sin(j * 0.59)
          k.place(
            this.bud,
            this.leaves,
            [0x4d7735, 0x72923f, 0x859e39][up],
            0,
            mid.y,
            mid.z,
            width,
            0.092,
            d.length() * 0.928,
            new T.Quaternion().setFromUnitVectors(V(0, 0, 1), d.normalize()),
          )
        }
      })
    }
  }
  pine(x: number, z: number, h: number) {
    this.k.post(x, 0.53, z, 0.105, 1, 0x67503b)
    for (let i = 0; i < 3; i++) {
      const w = (0.23 - i * 0.041) * h
      this.k.place(
        this.fir,
        this.leaves,
        [0x335c34, 0x53793a, 0x748e31][i],
        x,
        0.55 + h * (0.24 + i * 0.236),
        z,
        w,
        h * 0.54,
        w,
        i,
      )
    }
    this.k.shade(x, z, 2.7, 2.7, 0.208)
    this.k.obstacle(x, h * 0.45, z, 0.65, h * 0.86, 0.65)
  }
  bush(x: number, z: number, r: number, y = 0.17) {
    const k = this.k
    k.shade(x, z, 3 * r, 2.7 * r, y + 0.013)
    const c = k.pick([0x618526, 0x789237, 0x4c7d38, 0x8caa32, 0x46672a])
    k.place(this.crown, this.leaves, c, x, y + 0.45 * r, z, r, r * 0.78, r * 0.88, k.rand() * tau)
    k.place(
      this.foliage,
      this.leaves,
      c,
      x,
      y + 0.52 * r,
      z,
      r * 1.04,
      r * 0.89,
      r,
      k.rand() * tau,
      false,
      true,
    )
  }
  flowers(x: number, z: number, r: number) {
    const k = this.k
    const color = k.pick([0xff6633, 0xffb41a, 0xac7fee, 0xffefd0, 0xf34e54])
    for (let i = 0; i < 20; i++) {
      const a = k.rand() * tau,
        d = Math.sqrt(k.rand()) * r
      const px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d,
        h = 0.18 + k.rand() * 0.32
      k.place(
        this.blade,
        this.leaves,
        0x629632,
        px,
        0.18,
        pz,
        0.094,
        h,
        0.075,
        new T.Quaternion().setFromEuler(new T.Euler(k.rand() * 0.44, 0, k.rand() - 0.5)),
        false,
        true,
      )
      if (i % 2 === 0)
        k.place(this.bud, this.leaves, color, px, 0.17 + h, pz, 0.084, 0.067, 0.078, a, false, true)
    }
  }
}
