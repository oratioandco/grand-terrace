import test from 'node:test'
import assert from 'node:assert/strict'
import { Toy, ball, launch } from '../engine/toy.ts'
import { Round } from '../modes/round.ts'
import holes from '../holes.json' with { type: 'json' }
function setup(index, pos) {
  const events = [],
    sim = new Toy(holes[index], (name) => events.push(name)),
    b = ball(pos, 0)
  sim.balls.push(b)
  return {
    events,
    b,
    sim,
    tick(n = 1) {
      while (n--) sim.advance()
    },
  }
}
test('preview agrees with a reflected bank shot and leaves the toy untouched', () => {
  const { sim, b, tick, events } = setup(0, [6, 0.22, 1])
  const path = sim.preview(b, 0, 0.52)
  assert.equal(b.x, 6)
  assert.equal(sim.time, 0)
  launch(b, 0, 0.52)
  const actual = []
  let x = b.x
  for (let i = 0; i < 144; i++) {
    tick()
    if (Math.abs(b.x - x) > 0.31) {
      actual.push([b.x, b.y - 0.1, b.z])
      x = b.x
    }
  }
  assert.deepEqual(events, ['wall'])
  assert.deepEqual(path, actual)
})
test('hop only fires once until landing on a canopy', () => {
  const { sim, b, tick, events } = setup(1, [-2.15, 1, 2.55])
  launch(b, 0, 0)
  b.vx = 0
  sim.action(b, 'hop')
  tick(2)
  sim.action(b, 'hop')
  assert.ok(b.vy < 9.5)
  tick(105)
  assert.deepEqual(events, ['hop', 'bounce'])
  assert.equal(b.hop, true)
})
test('a cabana carries the ball up and redirects even a slow entry', () => {
  const { b, tick, events } = setup(1, [-6, 0.22, -1.1])
  tick()
  assert.equal(events[0], 'portal')
  assert.equal(b.vz, 6)
  assert.ok(b.y > 1.8)
})
test('switch opens the bridge and wind pushes an airborne ball', () => {
  const { sim, b, tick } = setup(2, [-5.3, 0.22, 0])
  tick(98)
  assert.equal(sim.obs[0].angle, Math.PI / 2)
  assert.equal(sim.floor({ x: 2, z: 0 }).type, 'stone')
  b.x = 0
  b.y = 1
  tick()
  assert.ok(b.vz > 0)
})
test('raft carries a resting ball', () => {
  const { b, tick } = setup(0, [0, 0.18, 0])
  tick(95)
  assert.ok(b.x > 1)
  assert.equal(b.out, undefined)
})
test('power charges, water protection, rescue and the jack impulse', () => {
  const { sim, b, tick, events } = setup(0, [2, 0.22, 4])
  const jack = ball([3, 0.22, 4], 0, true)
  sim.balls.push(jack)
  launch(b, 0, 0)
  sim.action(b, 'pop')
  assert.equal(jack.vx, 12)
  sim.action(b, 'anchor')
  assert.equal(b.vx, 2)
  launch(b, 0, 0)
  sim.action(b, 'anchor')
  tick()
  assert.equal(b.vx, 0)
  assert.equal(b.vy, 0)
  sim.balls.pop()
  b.z = -2
  launch(b, 0, 0)
  sim.action(b, 'float')
  b.vx = 0
  tick(200)
  assert.ok(!b.out)
  tick(50)
  assert.equal(events.at(-1), 'water')
  tick(60)
  assert.equal(b.z, 4)
})
test('cup skips fast shots, accepts slow shots and scores against par', () => {
  for (let fast of [true, false]) {
    const r = new Round(holes[0], [0, 0, 0], () => {})
    for (let i = 0; i < 100; i++) r.update()
    let p = r.players[0]
    Object.assign(p.ball, { x: 5.2, z: -3.6 })
    p.angle = 0
    p.ratio = fast ? 1 : 0.2
    r.shoot(p)
    for (let i = 0; i < (fast ? 9 : 120); i++) r.update()
    assert.equal(Boolean(p.ball.potted), !fast)
    if (!fast) {
      assert.equal(r.state, 'HOLE_SUMMARY')
      assert.equal(p.strokes, 1)
    }
  }
})
for (const h of hydrate(holes))
  for (const mode of [0, 1])
    for (const style of [0, 1]) {
      test(
        [
          h.name,
          mode ? 'bocce' : 'golf',
          style ? 'simultaneous' : 'hot-seat',
        ].join(' / '),
        () => {
          const r = new Round(h, [3, mode, style], () => {})
          for (let i = 0; i < 100; i++) r.update()
          for (let n = 0; r.state !== 'HOLE_SUMMARY' && n < 33; n++) {
            for (const p of r.active) {
              p.ratio = 0.52
              r.shoot(p)
            }
            let ticks = 0
            while (
              !['AIMING', 'HOLE_SUMMARY'].includes(r.state) &&
              ticks++ < 2400
            )
              r.update()
            assert.ok(ticks < 2400)
          }
          assert.equal(r.state, 'HOLE_SUMMARY')
          assert.ok(
            r.players.every((p) => (mode ? p.strokes === 3 : p.strokes <= 8)),
          )
          if (mode) assert.ok(r.players.some((p) => p.points > 0))
        },
      )
    }
test('Rapier transfers momentum between active and resting balls', () => {
  const { sim, b, tick, events } = setup(0, [-3, 0.22, 4])
  const other = ball([-2, 0.22, 4], 1)
  sim.balls.push(other)
  launch(b, 0, 0.6)
  tick(14)
  assert.ok(other.vx > 7)
  assert.ok(b.vx < 2)
  assert.equal(events.filter((x) => x === 'contact').length, 1)
  sim.dispose()
})
test('rescue lasts 54 ticks, adds exactly one penalty and hands off immediately', () => {
  const r = new Round({ ...holes[0], ballType: 'golf' }, [1, 0, 0], () => {})
  for (let i = 0; i < 96; i++) r.update()
  assert.equal(r.state, 'AIMING')
  const p = r.players[0]
  p.angle = -Math.PI / 4
  p.ratio = 0.58
  r.shoot(p)
  for (let i = 0; !p.ball.out && i < 120; i++) r.update()
  assert.equal(r.state, 'HAZARD_RESET')
  for (let i = 0; i < 53; i++) r.update()
  assert.equal(p.ball.out, true)
  r.update()
  assert.equal(p.ball.out, false)
  assert.equal(p.strokes, 2)
  assert.equal(r.active[0].id, 1)
  assert.equal(r.state, 'AIMING')
  r.sim.dispose()
})
test('anchor stops immediately and hands off after 30 rest ticks', () => {
  const r = new Round(holes[2], [2, 0, 0], () => {})
  for (let i = 0; i < 96; i++) r.update()
  const p = r.players[0]
  p.pick = 1
  r.shoot(p)
  r.action(p, 'power')
  for (let i = 0; i < 29; i++) r.update()
  assert.equal(r.active[0].id, 0)
  r.update()
  assert.equal(r.active[0].id, 1)
  r.sim.dispose()
})
test('a hop clears the lip and shadow height follows deck, water and canopy', () => {
  const { sim, b, tick } = setup(1, [-4, 0.22, 0])
  assert.equal(sim.shadowHeight(b), 0)
  launch(b, 0, 0.48)
  sim.action(b, 'hop')
  tick(40)
  assert.ok(b.y > 1.9)
  assert.equal(sim.shadowHeight(b), -0.23)
  b.x = 0
  b.z = 1.4
  assert.ok(sim.shadowHeight(b) > 0.84)
  sim.dispose()
})
test('a complete tee shot can spring across two parasols and finish under par', () => {
  const r = new Round(holes[1], [0, 0, 0], () => {})
  for (let i = 0; i < 96; i++) r.update()
  const p = r.players[0]
  p.ratio = 0.52
  r.shoot(p)
  for (let i = 0; i < 480; i++) r.update()
  assert.equal(p.strokes, 1)
  assert.equal(r.state, 'HOLE_SUMMARY')
  assert.ok(p.ball.potted)
  r.sim.dispose()
})

import { hydrate, bounds } from '../engine/course.ts'
import { follow, overview, project } from '../engine/framing.ts'
const expanded = hydrate(holes)
const routes = [
  [
    [6, 4, 0.65, 0.1],
    [6, -3, 0.55, 0.09],
    [15.6, -2.85, 0.54],
  ],
  [
    [6, -1.7, 0.52, 0.11],
    [15.4, -1.55, 0.49, 0.15, 1],
  ],
  [
    [-5.3, 0, 0.4, 0.06],
    [15.5, -0.35, 0.86, 0.55],
    [15.55, -2.55, 0.36],
  ],
]
expanded.forEach((h, i) => {
  test(h.name + ' extended route from tee to cup', () => {
    const r = new Round(h, [0, 0, 0], () => {})
    const p = r.players[0]
    for (let i = 0; i < 96; i++) r.update()
    assert.equal(bounds(h).width, 26)
    for (const [x, z, ratio, stop, hop] of routes[i]) {
      const b = p.ball
      p.angle = Math.atan2(z - b.z, x - b.x)
      p.ratio = ratio
      p.pick = 1
      r.shoot(p)
      for (let t = 0; t < 1200; t++) {
        if (t === hop) r.action(p, 'hop')
        if (stop && Math.hypot(x - b.x, z - b.z) < stop && !b.out && b.power)
          r.action(p, 'power')
        r.update()
        if (r.state === 'HOLE_SUMMARY' || r.state === 'AIMING') break
      }
    }
    assert.equal(r.state, 'HOLE_SUMMARY')
    assert.ok(p.ball.potted)
    assert.equal(p.strokes, routes[i].length)
    r.sim.dispose()
  })
})
test('follow view opens up for separated players, full course includes both rims', () => {
  const h = expanded[0]
  for (const [w, height] of [
    [390, 844],
    [844, 390],
    [1280, 800],
    [1024, 768],
  ]) {
    const map = overview(h, w, height)
    const b = ball(h.teePosition, 0)
    const close = follow(h, w, height, [b], h.cupPosition, map, 1)
    assert.ok(close.scale > 1.5 * map.scale)
    for (const [x, z] of [
      [17.55, -5.55],
      [17.55, 5.55],
      [-7.55, 5.55],
      [-7.55, -5.55],
    ]) {
      const other = ball([x, 0.22, z], 1)
      const shared = follow(
        h,
        w,
        height,
        [b, other],
        h.cupPosition,
        close,
        0.016,
      )
      for (const actor of [b, other]) {
        const v = project(actor.x, actor.y, actor.z)
        for (const f of [shared, map]) {
          assert.ok(Math.abs(v.x - f.x) * f.scale < w * 0.49)
          assert.ok(Math.abs(v.y - f.y) * f.scale < height * 0.46)
        }
      }
    }
  }
})

test('a beach ball settles in the pool and can play back onto the deck without a penalty', () => {
  const events = []
  const r = new Round(expanded[0], [0, 0, 0], (name) => events.push(name))
  for (let i = 0; i < 96; i++) r.update()
  const p = r.players[0],
    b = p.ball
  assert.equal(b.kind, 'beach')
  p.angle = -Math.PI / 4
  p.ratio = 0.52
  r.shoot(p)
  for (let t = 0; t < 900 && r.state !== 'AIMING'; t++) r.update()
  assert.equal(r.state, 'AIMING')
  assert.equal(p.strokes, 1)
  assert.equal(b.afloat, true)
  assert.equal(events.filter((n) => n === 'splash').length, 1)
  assert.ok(!events.includes('water'))
  assert.ok(b.y < r.sim.floor(b).y + b.radius)
  p.angle = Math.PI / 2
  p.ratio = 0.58
  p.pick = 2
  r.shoot(p)
  const speed = b.vz
  r.action(p, 'power')
  assert.ok(b.vz > speed + 7)
  assert.equal(b.float, 0)
  assert.equal(b.power, false)
  for (let i = 0; i < 65; i++) r.update()
  assert.equal(b.afloat, false)
  assert.equal(b.out, undefined)
  assert.equal(p.strokes, 2)
  r.sim.dispose()
})
test('Bocce retains its original balls and jack on every themed course', () => {
  for (const hole of expanded) {
    const r = new Round(hole, [3, 1, 1], () => {})
    assert.equal(r.kind, 'golf')
    assert.equal(r.players[0].ball.jack, true)
    assert.equal(r.players[0].ball.radius, 0.22)
    r.sim.dispose()
  }
})
test('brass resists the palm wind and beach balls catch it', () => {
  const impulse = ['brass', 'golf', 'beach'].map((kind) => {
    const sim = new Toy(expanded[2])
    const b = ball([0, 1, 0], 0, false, kind)
    sim.balls.push(b)
    b.vx = 2
    sim.advance()
    sim.dispose()
    return b.vz
  })
  assert.ok(impulse[0] < impulse[1] && impulse[1] < impulse[2])
})
test('four beach balls fit on every tee with no overlapping colliders', () => {
  for (const h of expanded) {
    const r = new Round({ ...h, ballType: 'beach' }, [3, 0, 1], () => {})
    const balls = r.sim.balls
    for (const b of balls) {
      assert.ok(b.z + b.radius < 5.8)
      for (const other of balls)
        if (other !== b) assert.ok(Math.abs(other.z - b.z) > b.radius * 2)
    }
    for (let i = 0; i < 120; i++) r.update()
    assert.ok(balls.every((b) => b.rest === 1))
    r.sim.dispose()
  }
})

import winterDefinition from '../winter.json' with { type: 'json' }
import { minSnow, maxSnow } from '../engine/balls.ts'
const [lodge] = hydrate([winterDefinition])
test('snow packs then melts with distance, with one sound for each surface', () => {
  const events = []
  const sim = new Toy(lodge, (name) => events.push(name))
  const b = ball([-5, 0.31, 3.8], 0, false, 'snow')
  sim.balls.push(b)
  const path = sim.preview(b, 0, 0.7)
  assert.equal(b.radius, 0.31)
  assert.ok(path.some(([, y]) => y > 0.46))
  launch(b, 0, 0.7)
  for (let i = 0; i < 76; i++) sim.advance()
  assert.equal(b.radius, maxSnow)
  assert.equal(b.y, sim.floor(b).y + b.radius)
  for (let i = 0; i < 70; i++) sim.advance()
  assert.equal(b.radius, minSnow)
  assert.deepEqual(events, ['pack', 'melt'])
  sim.dispose()
})
test('resting and hopping over powder preserve size, larger snowballs hop lower', () => {
  const sim = new Toy(lodge)
  const b = ball([-3, 0.325, 3.8], 0, false, 'snow')
  sim.balls.push(b)
  for (let i = 0; i < 100; i++) sim.advance()
  assert.equal(b.radius, 0.31)
  launch(b, 0, 0.45)
  sim.action(b, 'hop')
  const hop = b.vy
  for (let i = 0; i < 54; i++) sim.advance()
  assert.equal(b.radius, 0.31)
  b.radius = maxSnow
  launch(b, 0, 0.45)
  sim.action(b, 'hop')
  assert.ok(b.vy < hop)
  sim.dispose()
})
test('the slalom gate admits a melted ball and blocks a fully packed one', () => {
  function cross(radius) {
    const sim = new Toy(lodge)
    const b = ball([4.15, radius + 0.015, 0.46], 0, false, 'snow')
    b.radius = radius
    sim.balls.push(b)
    launch(b, 0, 0.4)
    for (let i = 0; i < 60; i++) sim.advance()
    sim.dispose()
    return b.x
  }
  assert.ok(cross(maxSnow) < 4.7)
  assert.ok(cross(minSnow) > 5.9)
})
test('Alpine Lodge can be completed through the gate with two shots', () => {
  const r = new Round(lodge, [0, 0, 0], () => {})
  const p = r.players[0]
  for (let t = 0; t < 100; t++) r.update()
  p.angle = -0.321
  for (const power of [0.84, 0.43]) {
    p.ratio = power
    r.shoot(p)
    for (
      let t = 0;
      t < 2400 && !['AIMING', 'HOLE_SUMMARY'].includes(r.state);
      t++
    )
      r.update()
  }
  assert.equal(p.strokes, 2)
  assert.ok(p.ball.potted)
  assert.equal(r.state, 'HOLE_SUMMARY')
  r.sim.dispose()
})
test('winter gives each player a separate snowball, keeping bocce ball sizes fixed', () => {
  for (const chaos of [0, 1]) {
    const r = new Round(lodge, [3, 0, chaos], () => {})
    for (let t = 0; t < 100; t++) r.update()
    assert.equal(r.active.length, chaos ? 4 : 1)
    const p = r.players[0]
    p.angle = 0
    p.ratio = 0.7
    r.shoot(p)
    for (let i = 0; i < 60; i++) r.update()
    assert.ok(p.ball.radius > 0.5)
    assert.ok(r.players.slice(1).every((p) => p.ball.radius === 0.31))
    r.sim.dispose()
  }
  const b = new Round(lodge, [1, 1, 0], () => {})
  assert.equal(b.players[0].ball.kind, 'golf')
  assert.ok(b.jack)
  b.sim.dispose()
})
test('a packed snowball pushes a rival harder at equal speed', () => {
  function transfer(radius) {
    const sim = new Toy(lodge)
    const a = ball([6.7, radius + 0.015, 3], 0, false, 'snow')
    const b = ball([8.3, 0.325, 3], 1, false, 'snow')
    a.radius = radius
    a.vx = 6
    sim.balls.push(a, b)
    for (let i = 0; i < 30; i++) sim.advance()
    sim.dispose()
    return b.vx
  }
  assert.ok(transfer(maxSnow) > transfer(minSnow) * 1.5)
})
