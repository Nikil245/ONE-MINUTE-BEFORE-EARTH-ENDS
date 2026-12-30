import * as T from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { Animation } from './Animation'
import type { Ambience } from '../core/Ambience'

// Use bind-space coordinates so the rib knit follows the sleeves through
// deformation. Fade the fine pattern out below pixel resolution.
function cuffs(material: T.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 clothPosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nclothPosition = position;',
      )
    shader.fragmentShader =
      'varying vec3 clothPosition;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 p = clothPosition;
        float wrist = abs(p.x) - .432 + .62 * (p.y - .976);
        float rib = 32. * atan(p.z-.015, wrist+.00001);
        float coverage = 1. - smoothstep(1.,3.1,fwidth(rib));
        float height = p.y - wrist*.5;
        float cuff = step(.32,abs(p.x)) * smoothstep(.928,.95,height) * (1.-smoothstep(.994,1.009,height));
        diffuseColor.rgb *= 1. - cuff * (.084 + .16 * cos(rib) * coverage);`,
      )
  }
}

export class Character {
  // A nested scene lets the dynamic shadow pass visit only the player.
  readonly actor = new T.Scene()
  readonly root: T.Group
  readonly motion: Animation
  private readonly skeletons = new Set<T.Skeleton>()
  readonly left: T.Object3D
  readonly right: T.Object3D
  triangles = 0
  constructor(scene: T.Scene, model: GLTF, audio: Ambience) {
    this.root = model.scene
    this.root.traverse((o) => {
      if (!(o instanceof T.SkinnedMesh)) return
      this.skeletons.add(o.skeleton)
      this.triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3
      if (o.material.name === 'Saffron fleece and ink twill') cuffs(o.material)
      o.layers.enable(1)
      o.receiveShadow = true
      o.frustumCulled = false
    })
    this.left = this.root.getObjectByName('LeftFoot')!
    this.right = this.root.getObjectByName('RightFoot')!
    this.motion = new Animation(this.root, model.animations, audio)
    this.root.visible = false
    this.actor.add(this.root)
    scene.add(this.actor)
  }
  place(feet: T.Vector3, heading: number) {
    this.root.rotation.y = heading
    this.root.position.copy(feet)
    this.root.position.y -= 0.009
  }
  dispose() {
    this.motion.dispose()
    this.skeletons.forEach((s) => s.dispose())
  }
}
