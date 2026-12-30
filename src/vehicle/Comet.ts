import * as T from 'three'
import type { Kit } from '../world/Kit'

export const spawn = new T.Vector3(0, 0, -21.62)
export const spawnYaw = 0.025
export const radius = 0.351

export class Comet {
  readonly root: T.Group
  readonly lamps: Record<string, T.MeshStandardMaterial> = {}
  readonly wheels: T.Object3D[]
  readonly knuckles: T.Object3D[]
  readonly steering: T.Object3D
  readonly base: T.Quaternion
  readonly chassis: T.Object3D
  readonly doors: T.Object3D[]
  readonly anchors: Record<string, T.Object3D> = {}
  private opaque: T.Mesh[] = []
  constructor(kit: Kit) {
    this.root = kit.assets.cars.comet
    const find = (name: string) => {
      const part = this.root.getObjectByName(name)
      if (!part) throw Error('Missing Comet part ' + name)
      return part
    }
    this.chassis = find('ChassisBody')
    this.wheels = ['FL', 'FR', 'RL', 'RR'].map((id) => find('Wheel_' + id))
    this.knuckles = [find('Steer_FL'), find('Steer_FR')]
    this.steering = find('SteeringWheel')
    this.base = this.steering.quaternion.clone()
    this.doors = [find('Door_L'), find('Door_R')]
    this.root.traverse((o) => {
      if (o.name.startsWith('Anchor_')) this.anchors[o.name.slice(7)] = o
      if (!(o instanceof T.Mesh)) return
      const m = o.material as T.MeshStandardMaterial
      if (m.name === 'Comet_Glass') {
        m.depthWrite = false
        o.renderOrder = 2
      } else {
        o.castShadow = o.receiveShadow = true
        if (['Comet_Paint', 'Comet_Rubber', 'Comet_ExteriorTrim', 'Comet_Interior'].includes(m.name))
          o.layers.enable(1)
        this.opaque.push(o)
      }
      if (m.emissive.getHex()) this.lamps[m.name.slice(6)] = m
    })
    const contact = new T.Mesh(new T.PlaneGeometry(6.6, 3.35), kit.contact)
    contact.rotation.x = -Math.PI / 2
    contact.position.y = 0.014
    this.root.add(contact)
    this.root.position.copy(spawn)
    this.root.rotation.y = spawnYaw
    kit.scene.add(this.root)
  }
  parked(value: boolean) {
    for (const part of this.opaque) part.castShadow = value
  }
}
