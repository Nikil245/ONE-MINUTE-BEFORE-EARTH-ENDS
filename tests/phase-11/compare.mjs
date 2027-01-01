import { session } from './browser.mjs'
await session(async (p) => {
  const snap = (name) =>
    p.screenshot({
      path: 'docs/screenshots/phase-11/' + (process.env.LABEL || 'after') + '-' + name + '.jpg',
      quality: 90,
    })
  console.log(
    await p.evaluate(() => {
      const { life, physics, vehicle: v, advance, render } = review
      const c = life.cars.find((a) => !a.bend && a.track.speed > 2)
      physics.feet.set(c.x + c.dz, 0, c.z - c.dx)
      advance(1 / 30)
      const footPush = Math.hypot(c.contact.x, c.contact.z)
      board()
      road(4.68, -39, -Math.PI / 2, 20)
      let parked
      physics.world.forEachCollider((b) => {
        const t = b.translation()
        if (Math.abs(t.x - 4.68) < 0.1 && Math.abs(t.z + 49) < 0.1) parked = b
      })
      const before = parked.translation()
      steps(60, ['KeyW'])
      render(0)
      const after = parked.translation()
      return {
        footPush,
        parkedMotion: Math.hypot(after.x - before.x, after.z - before.z),
        comet: v.drive.position.toArray(),
        before,
        after,
      }
    }),
  )
  await snap('parked')
  console.log(
    await p.evaluate(() => {
      road(0, -56, -Math.PI / 2, 18)
      tap('KeyE')
      steps(15)
      review.render(0)
      return { notice: document.querySelector('#notice').textContent, speed: review.vehicle.drive.speed }
    }),
  )
  await snap('exit')
  console.log(
    await p.evaluate(() => {
      steps(165)
      return { mode: review.control.mode, speed: review.vehicle.drive.speed }
    }),
  )
})
