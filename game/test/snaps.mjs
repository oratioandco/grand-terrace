// Counts one-tick jumps of the ball on Morning Poolside that its own speed does
// not explain, over 900 random shots: node test/snaps.mjs [game folder]
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const root = pathToFileURL(resolve(process.argv[2] ?? '.') + '/')
const { hydrate } = await import(new URL('engine/course.ts', root))
const { Toy, ball, launch, step } = await import(new URL('engine/toy.ts', root))
const hole = hydrate(
  JSON.parse(readFileSync(new URL('holes.json', root), 'utf8')),
)[0]
let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const tally = {},
  worst = {}
let shots = 0,
  ticks = 0,
  wet = 0
for (let n = 0; n < 300; n++) {
  const sim = new Toy(hole)
  const b = ball(
    [hole.teePosition[0], 0.38, hole.teePosition[2]],
    0,
    false,
    'beach',
  )
  sim.balls.push(b)
  for (let i = 0; i < n * 37; i++) sim.advance()
  for (let s = 0; s < 3; s++) {
    launch(b, (rand() - 0.5) * 2.4 - 0.3, 0.3 + 0.7 * rand())
    shots++
    if (rand() < 0.4) sim.action(b, 'hop')
    let t = 0,
      entered = false
    while (t++ < 1200 && b.rest < 0.25) {
      const p = { ...b }
      sim.advance()
      ticks++
      if (p.out || b.out) continue
      const dy = Math.abs(b.y - p.y),
        slack = Math.max(Math.abs(p.vy), Math.abs(b.vy)) * step + 0.02
      const dxz = Math.hypot(b.x - p.x, b.z - p.z),
        vxz =
          Math.max(Math.hypot(p.vx, p.vz), Math.hypot(b.vx, b.vz)) * step + 0.02
      let why
      if (dy > slack)
        why =
          !p.afloat && b.afloat
            ? 'into water (height)'
            : p.afloat && !b.afloat
              ? 'out of water (height)'
              : b.fill !== p.fill
                ? 'fill (height)'
                : 'other (height)'
      else if (dxz > vxz) why = 'sideways'
      if (!p.afloat && b.afloat) entered = true
      if (why) {
        tally[why] = (tally[why] ?? 0) + 1
        worst[why] = Math.max(worst[why] ?? 0, why === 'sideways' ? dxz : dy)
      }
    }
    if (entered) wet++
  }
  sim.dispose()
}
console.log(JSON.stringify({ shots, wet, tally, worst }, null, 1))
