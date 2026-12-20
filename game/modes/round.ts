import { profiles, type BallType } from '../engine/balls.ts'
import type { Hole } from '../engine/course.ts'
import type { Feedback, Ball } from '../engine/toy.ts'
export type Player = {
  id: number
  strokes: number
  pick: number
  points: number
  ball: Ball
  angle: number
  ratio: number
  fired: boolean
  charging: boolean
  drag: boolean
  aiming?: boolean
}
type State =
  | 'HOLE_INTRO'
  | 'AIMING'
  | 'BALL_IN_MOTION'
  | 'HAZARD_RESET'
  | 'BALL_POTTED'
  | 'BALL_RESTING'
  | 'HOLE_SUMMARY'
  | 'DIORAMA_TRANSITION'
import { Toy, ball, launch, step } from '../engine/toy.ts'
export const powers = ['pop', 'anchor', 'float'] as const
export class Round {
  hole: Hole
  kind: BallType
  mode: 'mini_golf' | 'terrace_bocce'
  bocce: boolean
  chaos: boolean
  jack: boolean
  players: Player[]
  active: Player[] = []
  sim: Toy
  turn: number
  state: State
  timer: number
  constructor(hole: Hole, [n, bocce, chaos]: number[], effect: Feedback) {
    this.mode = bocce ? 'terrace_bocce' : 'mini_golf'
    this.hole = hole
    this.kind = bocce ? 'golf' : (hole.ballType ?? 'golf')
    this.bocce = !!bocce
    this.chaos = !!chaos
    this.jack = !!bocce
    this.sim = new Toy(hole, (name, b, v) => {
      if (name === 'water' && !bocce)
        this.players[b.owner].strokes = Math.min(
          8,
          this.players[b.owner].strokes + 1,
        )
      effect(name, b, v)
    })
    if (!bocce) this.sim.cup = hole.cupPosition
    this.players = Array.from({ length: n + 1 }, (_, i) => ({
      id: i,
      strokes: 0,
      pick: 0,
      points: 0,
      ball: ball(hole.teePosition, i),
      angle: 0,
      ratio: 0,
      fired: false,
      charging: false,
      drag: false,
    }))
    this.turn = 0
    this.state = 'HOLE_INTRO'
    this.timer = 0.8
    if (!bocce) for (const p of this.players) this.spawn(p)
    this.prepare()
  }
  spawn(p: Player, jack = false) {
    let pos: typeof this.hole.teePosition = [...this.hole.teePosition]
    const radius = profiles[this.kind].radius
    const spacing = Math.max(0.62, radius * 2 + 0.06)
    const half = ((this.players.length - 1) * spacing) / 2
    pos[1] += radius - 0.22
    if (!jack)
      pos[2] = Math.min(pos[2], 5.76 - radius - half) + p.id * spacing - half
    const b = ball(pos, p.id, jack, this.kind)
    let i = 0
    while (
      this.sim.balls.some(
        (o) =>
          !o.out &&
          Math.hypot(o.x - b.x, o.z - b.z) < b.radius + o.radius + 0.02,
      ) &&
      i++ < 5
    )
      b.x += 2 * radius + 0.04
    b.safe.x = b.x
    this.sim.balls.push(b)
    p.ball = b
  }
  done(p: Player) {
    return this.bocce ? p.strokes >= 3 : p.ball.potted || p.strokes >= 8
  }
  prepare() {
    this.active = this.jack
      ? [this.players[0]]
      : this.chaos
        ? this.players.filter((p) => !this.done(p))
        : [this.players[this.turn]]
    for (const p of this.active) {
      if (this.bocce) this.spawn(p, this.jack)
      let b = p.ball,
        [x, , z] = this.hole.cupPosition
      Object.assign(p, {
        angle: Math.atan2(z - b.z, x - b.x),
        ratio: 0.48,
        fired: false,
        charging: false,
        drag: false,
      })
    }
  }
  shoot(p: Player) {
    if (
      !this.active.includes(p) ||
      p.fired ||
      p.ball.out ||
      this.timer > 0 ||
      this.state === 'HOLE_SUMMARY'
    )
      return
    launch(p.ball, p.angle, p.ratio)
    if (!this.jack) p.strokes++
    p.fired = true
    p.charging = false
    p.drag = false
    this.state = 'BALL_IN_MOTION'
    this.sim.event('launch', p.ball, p.ratio)
  }
  action(p: Player, kind: 'hop' | 'power') {
    if (this.timer > 0 || this.state === 'HOLE_SUMMARY') return
    if (p.fired)
      this.sim.action(
        p.ball,
        kind === 'hop'
          ? kind
          : p.pick === 2 && (this.kind === 'beach' || this.kind === 'snow')
            ? 'gust'
            : powers[p.pick],
      )
    else if (kind === 'power') p.pick = (p.pick + 1) % 3
  }
  update() {
    if (this.state === 'HOLE_SUMMARY') return
    this.sim.advance()
    if (this.timer > 0) {
      this.timer -= step
      if (this.timer < 1e-8) {
        this.timer = 0
        this.state = 'AIMING'
      }
      return
    }
    if (!this.active.some((p) => p.fired)) return
    let balls = this.sim.balls
    this.state = balls.some((b) => b.wait && !b.potted)
      ? 'HAZARD_RESET'
      : balls.some((b) => b.wait)
        ? 'BALL_POTTED'
        : 'BALL_IN_MOTION'
    if (
      this.active.some(
        (p) => !p.fired && !p.ball.potted && p.strokes < (this.bocce ? 3 : 8),
      ) ||
      balls.some((b) => b.wait || (!b.out && b.rest + 1e-8 < 0.25))
    )
      return
    this.state = 'BALL_RESTING'
    if (this.jack) this.jack = false
    else if (this.players.every((p) => this.done(p))) {
      this.state = 'HOLE_SUMMARY'
      if (this.bocce) {
        let [jack, ...throws] = balls
        let sorted = throws
          .map((b) => ({
            id: b.owner,
            d: Math.hypot(jack.x - b.x, jack.z - b.z),
          }))
          .sort((a, b) => a.d - b.d)
        for (let b of sorted) {
          if (b.id !== sorted[0].id) break
          this.players[b.id].points++
        }
      }
      return
    } else {
      do {
        this.turn = (this.turn + 1) % this.players.length
      } while (this.done(this.players[this.turn]))
    }
    this.prepare()
    this.state = 'AIMING'
  }
}
