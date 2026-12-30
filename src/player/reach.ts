import * as T from 'three'

// Solve in world space so the hands follow the moving handle and tilted steering rim.
// The pole chooses the direction of the knee or elbow, even at maximum extension.
export function reach(
  start: T.Object3D,
  middle: T.Object3D,
  end: T.Object3D,
  target: T.Vector3,
  pole: T.Vector3,
  weight: number,
) {
  if (!weight) return
  const a = middle.position.length(),
    b = end.position.length()
  const origin = start.getWorldPosition(new T.Vector3())
  const dir = target.clone().sub(origin)
  const d = T.MathUtils.clamp(dir.length(), Math.abs(a - b) + 0.001, a + b - 0.001)
  dir.normalize()
  const x = (a * a - b * b + d * d) / (2 * d)
  const bend = pole.addScaledVector(dir, -pole.dot(dir)).normalize()
  const first = bend.multiplyScalar(Math.sqrt(Math.max(0, a * a - x * x))).addScaledVector(dir, x)
  const second = dir.multiplyScalar(d).sub(first)
  const align = (bone: T.Object3D, child: T.Object3D, direction: T.Vector3) => {
    const inv = bone.parent!.getWorldQuaternion(new T.Quaternion()).invert()
    const q = new T.Quaternion().setFromUnitVectors(
      child.position.clone().normalize(),
      direction.applyQuaternion(inv).normalize(),
    )
    bone.quaternion.slerp(q, weight)
  }
  align(start, middle, first)
  align(middle, end, second)
}
