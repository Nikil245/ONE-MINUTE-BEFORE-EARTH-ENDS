import * as T from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'

const surfaces = [
  'asphalt_02',
  'asphalt_02_nor_gl',
  'asphalt_02_rough',
  'concrete_pavement',
  'concrete_pavement_nor_gl',
  'grass_ground',
  'large_floor_tiles_02',
  'white_plaster_02',
] as const
export class Assets {
  textures = {} as Record<(typeof surfaces)[number], T.Texture>
  cars: Record<string, T.Group> = {}
  count = 0
  protagonist!: GLTF
  async load(progress: (p: number) => void) {
    const textures = new T.TextureLoader(),
      gltf = new GLTFLoader()
    const physics = import('./Physics').then(async (module) => {
      await module.Physics.init()
      return module
    })
    const jobs = [
      ...surfaces.map(async (key) => {
        const t = await textures.loadAsync('./textures/' + key + '.jpg')
        t.wrapS = t.wrapT = T.RepeatWrapping
        t.anisotropy = 4
        if (!key.endsWith('_gl') && !key.endsWith('_rough')) t.colorSpace = T.SRGBColorSpace
        this.textures[key] = t
      }),
      ...['comet', 'sedan'].map(async (key) => {
        const car = await gltf.loadAsync('./models/vehicles/' + key + '.glb')
        this.cars[key] = car.scene
      }),
      gltf.loadAsync('./models/characters/meridian.glb').then((gltf) => {
        this.protagonist = gltf
      }),
      physics,
      document.fonts.load('800 28px "Barlow Condensed"'),
      document.fonts.load('600 20px "Manrope Variable"'),
    ]
    await Promise.all(jobs.map((job) => job.then(() => progress(++this.count / jobs.length))))
    return physics
  }
}
