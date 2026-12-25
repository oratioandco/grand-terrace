import test from 'node:test'
import assert from 'node:assert/strict'
import { Toy, ball, launch, step } from '../engine/toy.ts'
import {
  profiles,
  roll,
  shape,
  deform,
  softest,
  drag,
  deadness,
  patch,
  breathe,
} from '../engine/balls.ts'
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
  assert.ok(b.x > 0.5)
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
  assert.ok(events.includes('splash'))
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

import { solids } from '../engine/props.ts'
const courses = [...expanded, lodge]
// Twenty seconds: a high drop onto the ice takes about twelve to run out.
function still(sim, b, limit = 2400) {
  let t = 0
  while (t < limit && (b.out || b.rest < 0.25)) {
    sim.advance()
    t++
  }
  return t < limit
}
for (const [i, h] of courses.entries())
  for (const kind of i === 3 ? ['snow'] : ['golf', 'beach'])
    test(`${h.name}: a ${kind} ball dropped anywhere settles and can leave`, () => {
      const sim = new Toy(h)
      const { left, right } = bounds(h)
      const trapped = []
      for (let x = left + 0.7; x < right - 0.6; x += 0.9)
        for (let z = -5.3; z <= 5.3; z += 0.88) {
          const b = ball([x, 3.2, z], 0, false, kind)
          b.rest = 0
          b.safe = { x: h.teePosition[0], y: b.radius, z: h.teePosition[2] }
          sim.balls = [b]
          let free = still(sim, b)
          if (free) {
            free = false
            const start = { ...b }
            for (let a = 0; a < 8 && !free; a++)
              for (const hop of [false, true]) {
                Object.assign(b, start)
                launch(b, (a * Math.PI) / 4, 0.5)
                if (hop) sim.action(b, 'hop')
                for (let t = 0; t < 60 && !free; t++) {
                  sim.advance()
                  free = Math.hypot(b.x - start.x, b.z - start.z) > 1.2
                }
                if (free) break
              }
          }
          if (!free) trapped.push([x, z, b.x, b.y, b.z])
        }
      sim.dispose()
      assert.deepEqual(trapped, [])
    })
test('a rolling ball never passes through a prop that is drawn on the deck', () => {
  for (const h of courses) {
    const sim = new Toy({ ...h, obstacles: [] })
    for (const s of solids(h)) {
      if (!('r' in s) || s.y > 0.1) continue
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const gap = s.r + 0.6
        const from = [s.x - dx * gap, 0, s.z - dz * gap]
        const floor = sim.floor({ x: from[0], z: from[2] })
        if (['water', 'void'].includes(floor.type) || floor.y !== s.y) continue
        const b = ball([from[0], s.y + 0.22, from[2]], 0)
        sim.balls = [b]
        launch(b, Math.atan2(dz, dx), 0.7)
        for (let t = 0; t < 40; t++) {
          sim.advance()
          assert.ok(
            b.out || Math.hypot(b.x - s.x, b.z - s.z) > s.r,
            `${h.name}: through the prop at ${s.x}, ${s.z}`,
          )
        }
      }
    }
    sim.dispose()
  }
})
test('an agave punctures a beach ball for this shot and the next', () => {
  const events = []
  const sim = new Toy(expanded[0], (name) => events.push(name))
  const b = ball([15, 0.38, -0.9], 0, false, 'beach')
  sim.balls.push(b)
  launch(b, Math.PI, 0.4)
  for (let t = 0; t < 60; t++) sim.advance()
  assert.equal(b.fill, 'flat')
  assert.equal(events.filter((n) => n === 'flat').length, 1)
  assert.equal(b.radius, 0.38)
  assert.ok(still(sim, b))
  launch(b, 0, 0.1)
  sim.action(b, 'hop')
  assert.equal(b.fill, 'flat')
  assert.ok(b.vy < 6)
  assert.ok(still(sim, b))
  launch(b, Math.PI / 2, 0.1)
  assert.equal(b.fill, undefined)
  assert.equal(b.radius, 0.38)
  sim.advance()
  assert.ok(b.y >= 0.37)
  sim.dispose()
})
// Issue 11. A punctured ball used to shrink to 0.29 in one tick and pop back
// in one tick. The three tests below are the traps from the first attempt at
// this (spinforge-3d#131): snapping, vanishing and rolling backwards.
const full = profiles.beach.radius
const open = { ...expanded[0], obstacles: [], solids: [], decor: [] }
function puncture(b) {
  Object.assign(b, { fill: 'flat', fillShots: 1, air: softest })
  return b
}
// What the renderer draws, in metres: width, height and the lowest point.
function outline(b, turn = 0) {
  const { wide, tall } = shape(b.air, turn)
  return {
    width: 2 * b.radius * wide,
    height: 2 * b.radius * tall,
    bottom: b.y - b.radius,
  }
}
test('a punctured ball keeps its width and sags without a jump or sinking', () => {
  const sim = new Toy(expanded[0])
  const b = ball([15, full, -0.9], 0, false, 'beach')
  sim.balls.push(b)
  launch(b, Math.PI, 0.4)
  let turn = 0,
    before = outline(b),
    last = { ...b },
    sagging = 0
  for (let t = 0; t < 600; t++) {
    sim.advance()
    turn += roll(b.x - last.x, b.z - last.z, b.radius).angle
    const now = outline(b, turn)
    assert.equal(b.radius, full)
    assert.ok(now.width >= 2 * full, `narrower than a full ball at tick ${t}`)
    assert.ok(now.bottom >= sim.floor(b).y - 1e-9, `in the ground at ${t}`)
    // One tick is 1/120 s. A step of a centimetre would show as a snap.
    assert.ok(Math.abs(now.height - before.height) < 0.01, `shape at ${t}`)
    assert.ok(Math.abs(now.width - before.width) < 0.01, `width at ${t}`)
    assert.ok(
      Math.abs(b.y - last.y) <= Math.abs(last.vy) * step + 0.01,
      `height jumped at ${t}`,
    )
    if (b.air > softest && b.air < 1) sagging++
    before = now
    last = { ...b }
  }
  assert.equal(b.fill, 'flat')
  assert.equal(b.air, softest)
  assert.ok(sagging > 30, 'the air went out in ' + sagging + ' ticks')
  assert.ok(before.height < 0.75 * 2 * full, 'visibly soft')
  sim.dispose()
})
test('a flat ball is still there after its last shot and fills up gradually', () => {
  const sim = new Toy(open)
  const b = puncture(ball([-4, full, 4], 0, false, 'beach'))
  sim.balls.push(b)
  launch(b, 0, 0.3)
  assert.ok(still(sim, b))
  assert.equal(b.fill, 'flat')
  assert.equal(b.air, softest)
  launch(b, 0, 0.3)
  assert.equal(b.fill, undefined)
  let before = outline(b),
    filling = 0
  for (let t = 0; t < 240; t++) {
    sim.advance()
    const now = outline(b)
    assert.ok(!b.out, 'the ball is gone')
    assert.equal(b.radius, full)
    assert.ok(now.width >= 2 * full && now.height > 0.5 * 2 * full)
    assert.ok(Math.abs(now.height - before.height) < 0.01, `shape at ${t}`)
    assert.ok(now.bottom >= sim.floor(b).y - 1e-9)
    if (b.air > softest && b.air < 1) filling++
    before = now
  }
  assert.equal(b.air, 1)
  assert.deepEqual(shape(b.air), { wide: 1, tall: 1 })
  assert.ok(filling > 20, 'refilled in ' + filling + ' ticks')
  sim.dispose()
})
test('a flat ball rolls the way it travels and never back', () => {
  // The top of the ball has to lead. Turn the top point by the roll of a
  // small step and see which way it went.
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0.6, -0.8],
  ]) {
    const { x, z, angle } = roll(dx * 0.01, dz * 0.01, full)
    assert.ok(angle > 0)
    assert.ok(Math.abs(Math.hypot(x, z) - 1) < 1e-9)
    // Rodrigues for the point (0, 1, 0) about the level axis (x, 0, z).
    const top = [-z * Math.sin(angle), Math.cos(angle), x * Math.sin(angle)]
    assert.ok(top[0] * dx + top[2] * dz > 0, `backwards for ${dx}, ${dz}`)
  }
  const sim = new Toy(open)
  const b = puncture(ball([-4, full, 4], 0, false, 'beach'))
  sim.balls.push(b)
  launch(b, 0, 0.45)
  let x = b.x
  for (let t = 0; t < 600; t++) {
    sim.advance()
    assert.ok(b.x >= x - 1e-9 && b.vx >= 0, `rolled back at tick ${t}`)
    x = b.x
  }
  assert.ok(b.rest > 0.25 && x > -3.5)
  assert.equal(roll(0, 0, full).angle, 0)
  sim.dispose()
})
test('a flat ball bounces lower and rolls less far than a full one', () => {
  const run = (flat, act) => {
    const sim = new Toy(open)
    const b = ball([-4, full, 4], 0, false, 'beach')
    if (flat) puncture(b)
    sim.balls.push(b)
    const result = act(sim, b)
    sim.dispose()
    return result
  }
  const rolled = (sim, b) => {
    launch(b, 0, 0.45)
    assert.ok(still(sim, b))
    return b.x + 4
  }
  // Highest point after the first landing, for a hop and for a plain drop.
  const rebound = (drop) => (sim, b) => {
    if (drop) b.y = 2.5
    else {
      launch(b, 0, 0.2)
      sim.action(b, 'hop')
    }
    let landed = false,
      peak = 0,
      apex = 0
    for (let t = 0; t < 600; t++) {
      const falling = b.vy < 0
      sim.advance()
      apex = Math.max(apex, b.y - full)
      if (falling && b.vy >= 0) landed = true
      if (landed) peak = Math.max(peak, b.y - full)
    }
    return { apex, peak }
  }
  const far = [run(false, rolled), run(true, rolled)]
  assert.ok(far[1] > 0.5 && far[1] < 0.75 * far[0], `rolled ${far}`)
  const hop = [run(false, rebound(false)), run(true, rebound(false))]
  assert.ok(hop[1].apex < 0.6 * hop[0].apex, 'hops as high as a full ball')
  assert.ok(hop[0].peak > 0.1 && hop[1].peak < 0.5 * hop[0].peak)
  const drop = [run(false, rebound(true)), run(true, rebound(true))]
  assert.ok(drop[0].peak > 0.2 && drop[1].peak < 0.5 * drop[0].peak)
})
test('the aim line of a flat ball matches its shot, and it can be holed', () => {
  const sim = new Toy(expanded[0])
  const b = puncture(ball([-4.6, full, 4], 0, false, 'beach'))
  sim.balls.push(b)
  const path = sim.preview(b, -0.5, 0.7)
  assert.equal(b.fillShots, 1)
  launch(b, -0.5, 0.7)
  const actual = []
  let last = { ...b }
  for (let i = 0; i < 144; i++) {
    sim.advance()
    if (Math.hypot(b.x - last.x, b.z - last.z) > 0.31) {
      actual.push([b.x, b.y - 0.1, b.z])
      last = { ...b }
    }
  }
  assert.ok(path.length > 3)
  assert.deepEqual(path, actual.slice(0, path.length))
  sim.dispose()
  const [cx, , cz] = expanded[0].cupPosition
  const green = new Toy(open)
  green.cup = expanded[0].cupPosition
  const p = puncture(ball([cx - 2, full, cz], 0, false, 'beach'))
  green.balls.push(p)
  launch(p, 0, 0.42)
  for (let t = 0; t < 600 && !p.potted; t++) green.advance()
  assert.ok(p.potted, 'a flat ball does not drop into the cup')
  green.dispose()
})
// Issue 12. The ball used to step 13 to 20 cm down in one tick on reaching
// water and 36 cm up on leaving it.
test('the ball never changes height in one tick at the water edge', () => {
  const sim = new Toy({ ...expanded[0], obstacles: [] })
  const b = ball([-2, 0.38, 3], 0, false, 'beach')
  sim.balls.push(b)
  const watch = (ticks) => {
    let wet = false,
      deck = false
    for (let t = 0; t < ticks; t++) {
      const y = b.y,
        vy = Math.abs(b.vy)
      sim.advance()
      assert.ok(!b.out)
      assert.ok(
        Math.abs(b.y - y) <= Math.max(vy, Math.abs(b.vy)) / 120 + 0.03,
        `height stepped ${(b.y - y).toFixed(3)} m at tick ${t}`,
      )
      wet ||= b.afloat
      deck ||=
        wet && sim.floor(b).type === 'stone' && Math.abs(b.y - 0.38) < 1e-9
    }
    return { wet, deck }
  }
  // Rolls off the deck into the pool and comes to float.
  launch(b, -Math.PI / 2, 0.3)
  assert.ok(watch(480).wet)
  assert.ok(b.afloat && Math.abs(b.y - (-0.23 + 0.38 * 0.66)) < 1e-9)
  // Back out over the rim, on to the deck at its full height.
  launch(b, Math.PI / 2, 0.75)
  assert.ok(watch(240).deck, 'never stood on the deck again')
  // A hop from the deck that comes down in the water.
  Object.assign(b, {
    x: -2,
    y: 0.38,
    z: 3,
    vx: 0,
    vy: 0,
    vz: 0,
    afloat: false,
  })
  launch(b, -Math.PI / 2, 0.45)
  sim.action(b, 'hop')
  assert.ok(watch(480).wet)
  sim.dispose()
})
// The ball also drops low over the pool and then reaches the deck or the raft,
// and leaves its floating line without a hop. Both used to snap it up by 5 to
// 23 cm.
test('no random shot from the tee steps the ball in height at the water, deck or raft', () => {
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const tee = expanded[0].teePosition
  let wet = 0
  for (let n = 0; n < 60; n++) {
    const sim = new Toy(expanded[0])
    const b = ball([tee[0], 0.38, tee[2]], 0, false, 'beach')
    sim.balls.push(b)
    for (let i = 0; i < n * 37; i++) sim.advance()
    for (let s = 0; s < 3; s++) {
      launch(b, (rand() - 0.5) * 2.4 - 0.3, 0.3 + 0.7 * rand())
      if (rand() < 0.4) sim.action(b, 'hop')
      for (let t = 0; t < 1200 && b.rest < 0.25; t++) {
        const p = { ...b }
        sim.advance()
        if (p.out || b.out || b.fill !== p.fill) continue
        wet += !p.afloat && b.afloat
        const slack = Math.max(Math.abs(p.vy), Math.abs(b.vy)) / 120 + 0.03
        assert.ok(
          Math.abs(b.y - p.y) <= slack,
          `height stepped ${(b.y - p.y).toFixed(3)} m in shot ${n}.${s}, tick ${t}`,
        )
      }
    }
    sim.dispose()
  }
  assert.ok(wet > 20, 'the shots never reached the water')
})
test('the balloon cart lifts a beach ball, golf and brass balls just bounce', () => {
  const peak = {}
  for (const kind of ['beach', 'golf', 'brass']) {
    const sim = new Toy(expanded[0])
    const b = ball([6, 0.38, 1.2], 0, false, kind)
    sim.balls.push(b)
    launch(b, 0, 0.35)
    peak[kind] = 0
    for (let t = 0; t < 200; t++) {
      sim.advance()
      peak[kind] = Math.max(peak[kind], b.y)
    }
    assert.equal(b.fill, kind === 'beach' ? 'helium' : undefined)
    assert.ok(still(sim, b))
    sim.dispose()
  }
  assert.ok(peak.beach > 1.5)
  assert.ok(peak.golf < 0.5 && peak.brass < 0.5)
})
test('the raft drifts gently and guests turn back for a resting ball', () => {
  const sim = new Toy(expanded[0])
  const [raft, swimmer] = sim.obs
  let fastest = 0
  const b = ball([0, 0.02, -1.42], 0, false, 'beach')
  sim.balls.push(b)
  sim.advance()
  const at = { x: b.x, z: b.z }
  let turns = 0
  for (let t = 0; t < 120 * 30; t++) {
    const x = raft.pos[0],
      way = swimmer.way
    sim.advance()
    fastest = Math.max(fastest, Math.abs(raft.pos[0] - x) / (1 / 120))
    if (swimmer.way !== way) turns++
  }
  assert.ok(fastest < 0.75)
  assert.ok(turns >= 4)
  assert.ok(Math.hypot(b.x - at.x, b.z - at.z) < 0.01)
  assert.ok(b.rest >= 0.25)
  // Without the ball in the lane the swimmer covers all of it.
  sim.balls = []
  let far = -9
  for (let t = 0; t < 120 * 20; t++) {
    sim.advance()
    far = Math.max(far, swimmer.pos[0])
  }
  assert.ok(far > 2.9)
  sim.dispose()
})
test('guests are solid and the aim line knows where they will be', () => {
  const sim = new Toy(expanded[1])
  const guest = sim.obs.find((o) => o.type === 'guest' && !o.swim)
  for (let t = 0; t < 240; t++) sim.advance()
  const b = ball([guest.pos[0] + 0.4, 0.22, 3.6], 0)
  sim.balls.push(b)
  sim.advance()
  const path = sim.preview(b, -Math.PI / 2, 0.45)
  launch(b, -Math.PI / 2, 0.45)
  const actual = []
  let last = { x: b.x, z: b.z },
    nearest = 9
  for (let t = 0; t < 144; t++) {
    sim.advance()
    nearest = Math.min(
      nearest,
      Math.hypot(b.x - guest.pos[0], b.z - guest.pos[2]),
    )
    if (Math.hypot(b.x - last.x, b.z - last.z) > 0.31) {
      actual.push([b.x, b.y - 0.1, b.z])
      last = { x: b.x, z: b.z }
    }
  }
  assert.ok(guest.hit > 0)
  assert.ok(nearest > 0.29 + 0.2)
  assert.ok(path.length > 5)
  path.forEach((p, i) =>
    p.forEach((v, k) => assert.ok(Math.abs(v - actual[i][k]) < 0.02)),
  )
  sim.dispose()
})
test('steps cost speed on the way up, turn a slow ball back and drop freely', () => {
  function roll(power) {
    const sim = new Toy(expanded[2])
    const b = ball([7.4, 0.27, 0], 0, false, 'brass')
    sim.balls.push(b)
    launch(b, 0, power)
    let top = 0
    for (let t = 0; t < 600; t++) {
      sim.advance()
      top = Math.max(top, b.y)
    }
    sim.dispose()
    return { x: b.x, top, out: b.out }
  }
  const slow = roll(0.1),
    fast = roll(0.8)
  assert.ok(slow.x < 8.7 && slow.top < 0.4)
  assert.ok(fast.top > 0.5 && fast.x > 12.5)
})
test('the terrace stairs can be climbed from the deck', () => {
  const sim = new Toy(expanded[1])
  const b = ball([4.2, 0.22, 1], 0)
  sim.balls.push(b)
  launch(b, -Math.PI / 2, 0.85)
  let top = 0
  for (let t = 0; t < 240; t++) {
    sim.advance()
    top = Math.max(top, b.y)
  }
  assert.ok(top > 1.85, 'reached ' + top)
  sim.dispose()
})
test('the aim line keeps up with a walking guest while the aim stays still', () => {
  const sim = new Toy(expanded[1])
  const guest = sim.obs.find((o) => o.type === 'guest' && !o.swim)
  const b = ball([15, 0.22, 4.4], 0)
  b.rest = 1
  sim.balls.push(b)
  const aim = -Math.PI / 2
  const lengths = new Set()
  for (let t = 0; t < 120 * 12; t++) {
    sim.advance()
    if (t % 10) continue
    // What the player sees, asked for on every frame with an unchanged aim.
    const shown = sim.preview(b, aim, 0.45)
    if (t % 120) continue
    const fresh = new Toy(expanded[1])
    fresh.obs = structuredClone(sim.obs)
    fresh.time = sim.time
    fresh.balls = sim.balls.map((o) => ({ ...o }))
    const truth = fresh.preview(fresh.balls[0], aim, 0.45)
    fresh.dispose()
    assert.equal(shown.length, truth.length, 'stale line at ' + sim.time)
    shown.forEach((p, i) =>
      p.forEach((v, k) => assert.ok(Math.abs(v - truth[i][k]) < 0.05)),
    )
    lengths.add(shown.at(-1)[2].toFixed(1))
  }
  assert.ok(guest.way !== undefined)
  assert.ok(lengths.size > 1, 'the guest crossed the line at some point')
  sim.dispose()
})

// Issue 15. A punctured ball used to be a squashed full one. A real one keeps
// some air, lies on a flat patch, sags on top and creases along its seams, and
// it drags and lands dead more the more air it has lost.
test('a puncture leaves the ball partly inflated, not empty', () => {
  let air = 1
  for (let t = 0; t < 1200; t++) air = breathe(air, true, step)
  assert.equal(air, softest)
  assert.ok(softest > 0.2 && softest < 0.5)
  for (let t = 0; t < 1200; t++) air = breathe(air, false, step)
  assert.equal(air, 1)
})
// Sample the skin: every direction on the unit sphere, with a seam pattern.
function skin(air, turn = 0) {
  const out = []
  for (let i = 0; i <= 40; i++)
    for (let j = 0; j < 64; j++) {
      const lat = (Math.PI * i) / 40,
        lon = (2 * Math.PI * j) / 64,
        dir = {
          x: Math.sin(lat) * Math.cos(lon),
          y: Math.cos(lat),
          z: Math.sin(lat) * Math.sin(lon),
        }
      out.push({ dir, p: deform(air, dir, Math.cos(8 * (lon + turn))) })
    }
  return out
}
test('a full ball is drawn exactly as it is', () => {
  for (const { dir, p } of skin(1)) assert.deepEqual(p, dir)
})
test('a soft ball has a flat patch, a sagging top and never bulges out', () => {
  const pts = skin(softest),
    low = Math.min(...pts.map(({ p }) => p.y))
  assert.ok(Math.abs(low - (patch(softest) - 1)) < 1e-9, 'lowest point')
  assert.ok(pts.filter(({ p }) => p.y === low).length > 100, 'a flat patch')
  assert.ok(Math.max(...pts.map(({ p }) => p.y)) < 0.9, 'the top sags')
  for (const { p } of pts)
    assert.ok(Math.hypot(p.x, p.y, p.z) <= 1 + 1e-9, 'outside a full ball')
  // The seams crease inward, in the middle of the ball more than at the poles.
  const at = (lon, lat) =>
    Math.hypot(
      ...Object.values(
        deform(
          softest,
          {
            x: Math.sin(lat) * Math.cos(lon),
            y: Math.cos(lat),
            z: Math.sin(lat) * Math.sin(lon),
          },
          Math.cos(8 * lon),
        ),
      ),
    )
  assert.ok(at(0, Math.PI / 2) < at(Math.PI / 8, Math.PI / 2) - 0.05)
  assert.ok(
    at(Math.PI / 8, 0.1) - at(0, 0.1) <
      at(Math.PI / 8, Math.PI / 2) - at(0, Math.PI / 2),
  )
  // The creases follow the skin: turn it and they move, the patch does not.
  const turned = skin(softest, 0.2)
  assert.ok(turned.some(({ p }, i) => Math.abs(p.x - pts[i].p.x) > 0.01))
  assert.equal(Math.min(...turned.map(({ p }) => p.y)), low)
})
test('the skin changes smoothly while the air goes out', () => {
  let before = skin(1),
    worst = 0
  for (let air = 1; air >= softest - 1e-9; air -= 1 / 120 / 0.6) {
    const now = skin(Math.max(air, softest))
    now.forEach(({ p }, i) => {
      const q = before[i].p
      worst = Math.max(worst, Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z))
    })
    before = now
  }
  // One tick may move a point by about a centimetre of a 38 cm radius.
  assert.ok(worst < 0.03, 'a point moved ' + worst + ' of a radius in a tick')
})
test('drag and landing follow the air, with no step', () => {
  assert.equal(drag(1), 1)
  assert.equal(deadness(1), 1)
  let a = 1
  for (let air = 1; air > softest; air -= 0.01) {
    assert.ok(drag(air) >= drag(air + 0.01) - 1e-9)
    assert.ok(deadness(air) <= deadness(air + 0.01) + 1e-9)
    assert.ok(Math.abs(drag(air) - drag(air + 0.01)) < 0.03)
    a = air
  }
  assert.ok(drag(softest) > 1.5 && deadness(softest) < 0.5)
  // A ball dropped half way through the leak lands between full and flat.
  const peak = (air) => {
    const sim = new Toy(open),
      b = ball([-4, 2.5, 4], 0, false, 'beach')
    sim.balls.push(b)
    Object.assign(b, { fill: 'flat', fillShots: 2, air })
    b.y = 2.5
    let apex = 0,
      landed = false
    for (let t = 0; t < 400; t++) {
      const falling = b.vy < 0
      sim.advance()
      b.air = air
      if (falling && b.vy >= 0) landed = true
      if (landed) apex = Math.max(apex, b.y - full)
    }
    sim.dispose()
    return apex
  }
  const [hi, mid, lo] = [peak(1), peak(0.65), peak(softest)]
  assert.ok(hi > mid && mid > lo, `rebound ${hi} ${mid} ${lo}`)
})
// Review of the first attempt: the grooves along the seams of a full beach
// ball (a few per cent short of the radius) were dropped the moment the air
// began to leak, and for good after a refill.
test('the grooves along the seams stay when the air starts to leak', () => {
  const dir = { x: 1, y: 0, z: 0 },
    groove = 0.967,
    len = (p) => Math.hypot(p.x, p.y, p.z)
  assert.ok(Math.abs(len(deform(1, dir, 1, groove)) - groove) < 1e-12)
  let last = len(deform(1, dir, 1, groove))
  for (let air = 1; air >= softest; air -= 1 / 120 / 0.6) {
    const now = len(deform(air, dir, 1, groove))
    assert.ok(Math.abs(now - last) < 0.01, `groove stepped at air ${air}`)
    assert.ok(now <= groove + 1e-12)
    last = now
  }
  // A refilled ball draws exactly what a new one does.
  assert.deepEqual(deform(1, { x: 0, y: 1, z: 0 }, 0, 1), { x: 0, y: 1, z: 0 })
})
