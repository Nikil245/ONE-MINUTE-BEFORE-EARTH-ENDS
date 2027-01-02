import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { reach } from '../player/reach'
import { Gestures } from './Gestures'
import { wardrobe } from './Wardrobe'
import type { Simulation } from './Simulation'
import shader from '../shaders/crowd.glsl?raw'

const shirts = [
  0x258781, 0xaf4130, 0x608ac6, 0xe3c793, 0x343e52, 0x728739, 0xc77a56, 0xd1dbde, 0x793754, 0x496fa2,
  0xd58b3d,
]
const trousers = [0x2d3442, 0x37557c, 0x51433a, 0x213439, 0x96846a, 0x303544]
const complexions = [0xffefdf, 0xb98265, 0xfed8af, 0x966854, 0xdcad87, 0xfffffd, 0xe2bd9e]
const hair = [0x231715, 0x67412a, 0x351e18, 0x96816d, 0x392822, 0x171311, 0x754323, 0x261b19]

// A single scratch rig evaluates clips. Each row in the GPU palette holds
// an individual's 23 bone transforms and four wardrobe colours.
export class Crowd {
  readonly gestures: Gestures
  private rig: T.Object3D
  private skeleton!: T.Skeleton
  private mixer: T.AnimationMixer
  private actions: T.AnimationAction[]
  private bones: Record<string, T.Bone> = {}
  private frames = new Float64Array(40).fill(-Infinity)
  readonly poses: T.DataTexture
  readonly batches: T.InstancedMesh[]
  private relatives: T.InstancedMesh
  private frame = new T.Object3D()
  private target = new T.Vector3()
  private up = new T.Vector3(0, 1, 0)
  private elbow = new T.Vector3()
  readonly frustum = new T.Frustum()
  private clip = new T.Matrix4()
  private bounds = new T.Sphere(new T.Vector3(), 1.55)
  constructor(scene: T.Scene, model: GLTF) {
    this.gestures = new Gestures(scene)
    this.rig = clone(model.scene)
    this.rig.traverse((o) => {
      if (o instanceof T.Bone) this.bones[o.name] = o
      if (o instanceof T.SkinnedMesh) this.skeleton = o.skeleton
    })
    this.mixer = new T.AnimationMixer(this.rig)
    this.actions = ['IDLE', 'WALK', 'RUN', 'LOOK_UP'].map((name) => {
      const a = this.mixer.clipAction(T.AnimationClip.findByName(model.animations, name)!)
      a.paused = true
      return a.play()
    })
    const stride = this.skeleton.bones.length * 4 + 4
    const data = new Float32Array(stride * 4 * 43)
    this.poses = new T.DataTexture(data, stride, 43, T.RGBAFormat, T.FloatType)
    for (let i = 0; i < 43; i++) {
      const offset = 4 * ((i + 1) * stride - 4)
      ;[shirts, trousers, complexions, hair].forEach((palette, j) => {
        new T.Color(palette[i % palette.length]).toArray(data, offset + j * 4)
      })
      data[offset + 3] = i % 5
      data[offset + 15] = i % 4
      if (i >= 40) {
        data[offset + 15] = [2, 0, 1][i - 40]
        new T.Color(shirts[[1, 0, 10][i - 40]]).toArray(data, offset)
      }
    }
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide })
    mat.onBeforeCompile = (s) => {
      s.uniforms.poses = { value: this.poses }
      // Interpolate in bind space so cloth edges stay straight across
      // irregular triangles, even on the reduced mesh.
      s.fragmentShader =
        'varying vec4 tailoring;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        vec3 cloth=tailoring.xyz;
        float stripe=abs(cloth.y-1.284);
        float edge=abs(cloth.x)-.077;
        float aa=clamp(fwidth(cloth.x),.001,.025);
        if(abs(tailoring.w-2.)<.01 && stripe<.032)
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.74,.56),.85);
        if(abs(tailoring.w-3.)<.01 && cloth.z>.025 && cloth.y<1.45){
          float seam=1.-smoothstep(-aa,aa,edge);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.71,.64),seam);
          diffuseColor.rgb*=.52+.48*smoothstep(.0,.006+aa,abs(edge));
        }
        `,
        )
      s.vertexShader =
        shader +
        s.vertexShader
          .replace(
            '#include <beginnormal_vertex>',
            `
        mat4 pose=skin(joints.x)*weights.x+skin(joints.y)*weights.y+skin(joints.z)*weights.z+skin(joints.w)*weights.w;
        vec3 objectNormal=mat3(pose)*normal;
        `,
          )
          .replace(
            '#include <begin_vertex>',
            `
        vec3 fit=position;
        vColor.xyz=wardrobe(fit);
        vec3 transformed=(pose*vec4(fit,1.)).xyz;
        `,
          )
    }
    this.batches = wardrobe(model).map((geo) => {
      geo.setAttribute('citizen', new T.InstancedBufferAttribute(new Float32Array(40), 1))
      const batch = new T.InstancedMesh(geo, mat, 40)
      batch.receiveShadow = true
      batch.frustumCulled = false
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(batch)
      return batch
    })
    const family = this.batches[0].geometry.clone()
    family.setAttribute('citizen', new T.InstancedBufferAttribute(new Float32Array([40, 41, 42]), 1))
    this.relatives = new T.InstancedMesh(family, mat, 3)
    this.relatives.receiveShadow = true
    this.relatives.frustumCulled = false
    scene.add(this.relatives)
  }
  private animate(w: Simulation['people'][number], t: number) {
    const { track, id, sit, look } = w
    const run = t >= w.flee
    const moving = T.MathUtils.smoothstep(track.speed, 0, run ? 2.6 : 1.16)
    this.actions[0].weight = (1 - moving) * (1 - look)
    this.actions[1].weight = run ? 0 : moving
    this.actions[2].weight = run ? moving : 0
    this.actions[3].weight = (1 - moving) * look
    for (let i = 0; i < this.actions.length; i++) {
      const a = this.actions[i]
      const duration = a.getClip().duration
      a.time =
        i === 1 || i === 2
          ? ((track.stride + id * 0.373) % 1) * duration
          : T.MathUtils.euclideanModulo(t + id * 0.84, duration)
    }
    this.mixer.update(0)
    const b = this.bones
    if (sit > 0) {
      b.Hips.position.y -= 0.332 * sit
      b.Spine02.rotateX(0.13 * sit)
      for (const sign of [-1, 1]) {
        const side = sign === 1 ? 'Left' : 'Right'
        const foot = b[side + 'Foot']
        reach(
          b[side + 'UpLeg'],
          b[side + 'Leg'],
          foot,
          new T.Vector3(0.16 * sign, 0.103, 0.46),
          new T.Vector3(0.1 * sign, 0.8, 1),
          sit,
        )
        foot.quaternion.slerp(foot.parent!.getWorldQuaternion(new T.Quaternion()).invert(), sit)
        reach(
          b[side + 'Arm'],
          b[side + 'ForeArm'],
          b[side + 'Hand'],
          new T.Vector3(0.14 * sign, 0.74, 0.32),
          new T.Vector3(sign, -1, -1),
          sit,
        )
      }
    }
    this.gestures.pose(b, w, t)
    this.react(w)
    this.upload(id)
  }
  private react(w: Pick<Simulation['people'][number], 'contact' | 'yaw'>) {
    const b = this.bones
    const reaction = w.contact.hit
    const stumble = Math.sin(Math.PI * (1 - reaction) ** 0.63) * reaction * 1.45
    const lean = Math.min(1, Math.hypot(w.contact.x, w.contact.z))
    if (lean > 0 || reaction > 0) {
      const sign = w.contact.x * Math.cos(w.yaw) - w.contact.z * Math.sin(w.yaw) > 0 ? 1 : -1
      b.Spine02.rotateX(0.48 * stumble)
      b.Spine.rotateZ(-sign * (0.18 * lean + 0.19 * stumble))
      b.Head.rotateY(-sign * 0.34 * lean)
      b.Hips.position.y -= 0.085 * stumble
      b.LeftArm.rotateZ(0.7 * stumble)
      b.RightArm.rotateZ(-0.7 * stumble)
      b.LeftUpLeg.rotateX(-sign * 0.33 * stumble)
      b.RightUpLeg.rotateX(sign * 0.33 * stumble)
    }
  }
  private upload(id: number) {
    this.rig.updateMatrixWorld(true)
    this.skeleton.update()
    const image = this.poses.image
    ;(image.data as Float32Array).set(this.skeleton.boneMatrices, 4 * image.width * id)
    this.poses.needsUpdate = true
  }
  draw(sim: Simulation, camera: T.PerspectiveCamera, shotTime?: number) {
    const eye = camera.position
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    this.gestures.phones.count = 0
    sim.visible.fill(0)
    for (const b of this.batches) b.count = 0
    for (let i = 0; i < sim.count; i++) {
      const w = sim.people[i],
        dist = w.p.distanceTo(eye)
      if (dist > 155) continue
      this.bounds.center.copy(w.p)
      this.bounds.center.y += 0.95
      if (!this.frustum.intersectsSphere(this.bounds)) continue
      sim.visible[i] = 1
      const batch = this.batches[dist < 14 ? 0 : 1]
      const fps = dist < 16 ? 60 : dist < 44 ? 24 : 10
      const frame = Math.floor(sim.time * fps) / fps
      if (this.frames[i] !== frame || sim.time === 0) {
        this.animate(w, frame)
        this.frames[i] = frame
      }
      const f = this.frame
      f.position.copy(w.p)
      f.rotation.y = w.yaw
      f.scale.set(w.width, w.height, 0.48 * w.width + 0.52 * w.height)
      f.updateMatrix()
      batch.geometry.attributes.citizen.setX(batch.count, i)
      this.gestures.place(i, f.matrix)
      batch.setMatrixAt(batch.count++, f.matrix)
    }
    this.relatives.visible = false
    if (sim.family && sim.family.group[2].p.distanceToSquared(eye) < 120 ** 2) {
      this.bounds.center.copy(sim.family.group[2].p).y += 0.8
      if (this.frustum.intersectsSphere(this.bounds)) {
        this.relatives.visible = true
        for (const [i, w] of sim.family.group.entries()) {
          const t = shotTime ?? sim.family.time
          const run = T.MathUtils.smoothstep(w.track.speed, 1.8, 3.4)
          const move = T.MathUtils.smoothstep(w.track.speed, 0, 1.35)
          this.actions.forEach((a, k) => {
            a.weight = [1 - move, move - run, run, 0][k]
            a.time =
              k === 0
                ? (t + 0.36 * i) % a.getClip().duration
                : ((w.track.stride + 0.3 * i) % 1) * a.getClip().duration
          })
          this.mixer.update(0)
          const b = this.bones
          b.Head.rotateX((1 - move) * ([0.1, 0.36, -0.34][i] + 0.055 * Math.sin(t * 5)))
          b.Head.rotateY((1 - move) * [-0.19, 0.24, -0.51][i] + 0.09 * Math.sin(t * 4))
          if (i !== 0) {
            const child = i === 2
            const partner = sim.family.group[child ? 1 : 2]
            const target = this.target.copy(partner.p).sub(w.p).multiplyScalar(0.5)
            target.applyAxisAngle(this.up, -w.yaw)
            target.x /= w.width
            target.z = (target.z + 0.06) / w.height
            target.y = 0.82 / w.height
            const side = target.x < 0 ? 'Right' : 'Left'
            reach(
              b[side + 'Arm'],
              b[side + 'ForeArm'],
              b[side + 'Hand'],
              target,
              this.elbow.set(Math.sign(target.x), -1, -1),
              0.96,
            )
          }
          this.react(w)
          this.upload(w.id)
          const f = this.frame
          f.position.copy(w.p)
          f.rotation.y = w.yaw
          f.scale.set(w.width, w.height, w.height)
          f.updateMatrix()
          this.relatives.setMatrixAt(i, f.matrix)
        }
        this.relatives.instanceMatrix.needsUpdate = true
      }
    }
    this.gestures.phones.instanceMatrix.needsUpdate = true
    for (const b of this.batches) {
      if (!b.count) continue
      b.instanceMatrix.needsUpdate = true
      b.geometry.attributes.citizen.needsUpdate = true
    }
  }
}
