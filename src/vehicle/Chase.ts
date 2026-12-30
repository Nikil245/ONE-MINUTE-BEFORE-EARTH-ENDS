import * as T from 'three'
import { controls } from '../config'
import type { Physics } from '../core/Physics'
import type { Drive } from './Drive'

const { damp, clamp, lerp, smoothstep } = T.MathUtils
export const arc = (diff: number) => Math.atan2(Math.sin(diff), Math.cos(diff))

export class Chase {
  private focus = new T.Vector3()
  private origin = new T.Vector3()
  private back = new T.Vector3()
  private startYaw = 0
  private startPitch = 0
  private startFov = 0
  private startDistance = 0
  private yaw = 0
  private orbit = 0
  private tilt = 0
  private pitch = -0.185
  private delay = 0
  private lift = 0
  distance = 0
  constructor(
    private camera: T.PerspectiveCamera,
    private physics: Physics,
    private drive: Drive,
  ) {}
  begin(distance: number) {
    const camera = this.camera
    this.yaw = this.startYaw = camera.rotation.y
    this.startPitch = camera.rotation.x
    this.startFov = camera.fov
    this.startDistance = this.distance = distance
    camera.getWorldDirection(this.origin).multiplyScalar(distance).add(camera.position)
    this.orbit = this.tilt = this.delay = this.lift = 0
  }
  mouse(dx: number, dy: number) {
    this.orbit = arc(this.orbit - dx)
    this.tilt = clamp(this.tilt - dy, -0.72, 0.3)
    this.delay = 1.6
  }
  update(
    dt: number,
    mode: 'entering' | 'driving' | 'exiting',
    progress: number,
    exit: T.Vector3,
    side: number,
  ) {
    const { camera, drive } = this
    const car = drive.car
    const yaw = car.root.rotation.y
    const speed = Math.abs(drive.speed)
    const ratio = speed / 24
    car.anchors.CameraTarget.getWorldPosition(this.focus)
    let pitch = -0.185,
      length = 5 + ratio * 0.4,
      fov = 60 + ratio * 8
    if (mode === 'driving') {
      this.delay -= dt
      if (this.delay <= 0 && speed > 2) {
        this.orbit = damp(this.orbit, 0, 3.4, dt)
        this.tilt = damp(this.tilt, 0, 3.4, dt)
      }
      this.yaw += arc(yaw + Math.PI / 2 + this.orbit - this.yaw) * (1 - Math.exp(-dt * 7))
      pitch = damp(this.pitch, pitch + this.tilt, 11, dt)
      fov = damp(camera.fov, fov, 5, dt)
    } else {
      const entering = mode === 'entering'
      const t = smoothstep(progress, 0, entering ? 0.47 : 0.43)
      const u = smoothstep(progress, entering ? 0.61 : 0.68, 1)
      const doorYaw = yaw + (side > 0 ? 0.39 : Math.PI - 0.39)
      const endYaw = entering ? yaw + Math.PI / 2 : doorYaw
      const midYaw = this.startYaw + arc(doorYaw - this.startYaw) * t
      this.yaw = midYaw + arc(endYaw - midYaw) * u
      this.focus.y -= 0.22
      this.focus.x += 0.72 * side * Math.sin(yaw)
      this.focus.z += 0.72 * side * Math.cos(yaw)
      this.focus.lerp(this.origin, 1 - t)
      if (entering) this.focus.lerp(car.anchors.CameraTarget.getWorldPosition(this.back), u)
      else {
        this.back.copy(exit).y += controls.target
        this.focus.lerp(this.back, u)
      }
      pitch = lerp(lerp(this.startPitch, -0.19, t), entering ? pitch : controls.pitch, u)
      length = lerp(lerp(this.startDistance, 3.64, t), entering ? length : controls.boom, u)
      fov = lerp(lerp(this.startFov, 55, t), entering ? fov : controls.fov, u)
    }
    this.pitch = pitch
    camera.rotation.set(pitch, this.yaw, 0, 'YXZ')
    const back = this.back.set(0, 0, 1).applyQuaternion(camera.quaternion)
    let max = this.physics.boom(this.focus, back, length, drive.collider)
    // Above the rear deck a short horizontal boom puts the eye inside the cabin.
    // Pivot up against nearby walls and check the new ray too, including overhangs.
    const lift = 1 - smoothstep(max, 1.45, 3.6)
    this.lift = Math.max(lift, damp(this.lift, lift, 5, dt))
    if (this.lift > 0.001) {
      camera.rotation.x = lerp(pitch, -1.19, this.lift)
      back.set(0, 0, 1).applyQuaternion(camera.quaternion)
      max = this.physics.boom(this.focus, back, length, drive.collider)
    }
    this.distance = Math.min(max, this.distance + dt * 9)
    camera.position.copy(this.focus).addScaledVector(back, this.distance)
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
  }
}
