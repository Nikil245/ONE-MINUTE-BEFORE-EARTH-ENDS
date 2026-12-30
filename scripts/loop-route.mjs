// Browser-side route used by both QA and the demo. Drive WASD relative to the
// camera, with continuous mouse yaw, without moving bodies between waypoints.
export function route() {
  const { control: c, physics: p } = review
  const points = (side) => [
    [side * 4.3, 4.5],
    [side * 4.3, -4.5],
    [0, -18.8],
    [side * 3.5, -21.6],
    [side * 3.5, -26],
    [side * 95, -26],
    [side * 95, -31.7],
  ]
  let path = [],
    interact = true
  const key = (code) => {
    dispatchEvent(new KeyboardEvent('keydown', { code }))
    dispatchEvent(new KeyboardEvent('keyup', { code }))
  }
  return {
    to(side) {
      interact = true
      path = points(side)
    },
    returnToPark() {
      interact = false
      path = [
        [95, -26],
        [0, -26],
      ]
    },
    cross() {
      path = [
        [95, -26],
        [-95, -26],
        [-95, -31.7],
      ]
    },
    get done() {
      return !path.length
    },
    step() {
      if (!path.length) return
      const [x, z] = path[0],
        dx = x - p.feet.x,
        dz = z - p.feet.z
      const distance = Math.hypot(dx, dz)
      if (distance < (path.length === 1 ? 0.45 : 1.05)) {
        path.shift()
        if (!path.length) {
          c.keys.clear()
          if (interact) key('KeyE')
          return
        }
      }
      const yaw = Math.atan2(-dx, -dz)
      const a = yaw - c.desired.x
      c.desired.x += Math.atan2(Math.sin(a), Math.cos(a))
      c.keys.clear()
      if (Math.cos(yaw - c.yaw) > 0.7) {
        c.keys.add('KeyW')
        if (path.length > 1 || distance > 1.7) c.keys.add('ShiftLeft')
      }
    },
  }
}
