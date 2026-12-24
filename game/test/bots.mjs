// Plays noisy but sensible bots around the summer holes and reports pacing and
// fairness: node test/bots.mjs [rounds] [game folder to compare]
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const rounds = Number(process.argv[2] ?? 6)
const root = pathToFileURL(resolve(process.argv[3] ?? '.') + '/')
const { hydrate } = await import(new URL('engine/course.ts', root))
const { Toy, launch } = await import(new URL('engine/toy.ts', root))
const { Round } = await import(new URL('modes/round.ts', root))
const holes = hydrate(
  JSON.parse(readFileSync(new URL('holes.json', root), 'utf8')),
)
let seed = 20261224 + Number(process.env.SEED ?? 0)
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const noise = (s) => s * (rand() + rand() + rand() - 1.5)
function choose(r, p) {
  let best = { score: Infinity }
  const [cx, , cz] = r.hole.cupPosition
  const direct = Math.atan2(cz - p.ball.z, cx - p.ball.x)
  for (let i = 0; i < 13; i++)
    for (const ratio of [0.3, 0.5, 0.7, 0.9]) {
      const angle = direct + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 9
      const sim = new Toy(r.hole)
      sim.obs = structuredClone(r.sim.obs)
      sim.time = r.sim.time
      sim.cup = r.sim.cup
      sim.balls = r.sim.balls.map((b) => ({ ...b }))
      const b = sim.balls[r.sim.balls.indexOf(p.ball)]
      launch(b, angle, ratio)
      let t = 0
      while (t++ < 420 && !b.out && b.rest < 0.25) sim.advance()
      sim.dispose()
      const score = b.potted
        ? -1
        : Math.hypot(b.x - cx, b.z - cz) + (b.out ? 12 : 0)
      if (score < best.score) best = { score, angle, ratio }
    }
  return best
}
// HOLE=3 plays only that hole.
for (const hole of holes.filter(
  (_, i) => !process.env.HOLE || i + 1 === Number(process.env.HOLE),
)) {
  const log = { strokes: [], potted: 0, shot: [], events: {} }
  for (let n = 0; n < rounds; n++) {
    const r = new Round(hole, [1, 0, 0], (name) => {
      log.events[name] = (log.events[name] ?? 0) + 1
    })
    for (let i = 0; i < 100 + n * 211; i++) r.sim.advance()
    while (r.timer > 0) r.update()
    while (r.state !== 'HOLE_SUMMARY') {
      const p = r.active[0]
      const { angle, ratio } = choose(r, p)
      p.angle = angle + noise(0.07)
      p.ratio = Math.max(0.1, Math.min(1, ratio + noise(0.05)))
      r.shoot(p)
      let ticks = 0
      while (!['AIMING', 'HOLE_SUMMARY'].includes(r.state)) {
        r.update()
        if (++ticks > 7200) throw Error('Turn never ended on ' + hole.name)
      }
      log.shot.push(ticks / 120)
    }
    for (const p of r.players) {
      log.strokes.push(p.strokes)
      if (p.ball.potted) log.potted++
    }
    r.sim.dispose()
  }
  const mean = (a) => (a.reduce((s, v) => s + v, 0) / a.length).toFixed(2)
  log.shot.sort((a, b) => a - b)
  const { water = 0, flat = 0, helium = 0, step = 0 } = log.events
  console.log(
    `${hole.name}: par ${hole.par}, ${mean(log.strokes)} strokes, ` +
      `${log.potted}/${log.strokes.length} holed, shot ${mean(log.shot)} s ` +
      `(longest ${log.shot.at(-1).toFixed(1)} s), water ${water}, ` +
      `punctures ${flat}, helium ${helium}, steps ${step}`,
  )
}
