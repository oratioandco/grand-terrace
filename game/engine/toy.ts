import {
  profiles,
  feel,
  breathe,
  drag as softDrag,
  deadness,
  minSnow,
  maxSnow,
  snowMass,
  type BallType,
  type Fill,
} from './balls.ts'
import { gadgets, guestSize, heading, solids } from './props.ts'
import { bounds } from './course.ts'
import RAPIER from '@dimforge/rapier3d-compat'
import type { Device, Hole, Point, Surface, Wall } from './course.ts'
await RAPIER.init()

type XZ = { x: number; z: number }
export type Ball = XZ & {
  y: number
  owner: number
  kind: BallType
  radius: number
  afloat: boolean
  jack: boolean
  vx: number
  vy: number
  vz: number
  safe: XZ & { y: number }
  float: number
  rest: number
  hop: boolean
  power: boolean
  anchored?: boolean
  out?: boolean
  potted?: boolean
  wait?: number
  onSwitch?: boolean
  snowSurface?: Surface
  zip?: number
  fill?: Fill
  fillShots?: number
  // 1 is a full ball, 0 a flat one. It changes over time, never in one tick.
  air: number
  // Still on its way to the waterline, or from the water up to the deck.
  wet?: boolean
  perch?: number
}
export type Ability = 'hop' | 'pop' | 'float' | 'anchor' | 'gust'
export type Feedback = (name: string, b: Ball, v?: number) => void
type Floor = { type: Surface | 'void'; y: number; device?: Device }
export const step = 1 / 120
// Radians per second. The mattress drifts at 0.7 m/s at most.
const raftPace = 0.3
export const raftSpeed = (t: number) => 2.3 * raftPace * Math.cos(t * raftPace)
const dist = (a: XZ, x: number, z: number) => Math.hypot(a.x - x, a.z - z),
  speed = (b: Ball) => Math.hypot(b.vx, b.vz)
const inside = (b: XZ, x: number, z: number, w: number, d: number) =>
  Math.abs(b.x - x) <= w / 2 && Math.abs(b.z - z) <= d / 2
const material: Record<Surface, number[]> = {
  powder: [0.82, 0.54, 0.08],
  ice: [0.145, 0.09, 0.26],
  heat: [0.47, 0.38, 0.18],
  sand: [3.8, 1.8, 0.05],
  tile: [0.08, 0.05, 0.3],
  stone: [0.55, 0.35, 0.25],
  water: [0, 0, 0],
}
export function ball(
  pos: Point,
  owner: number,
  jack = false,
  kind: BallType = 'golf',
): Ball {
  const [x, y, z] = pos
  return {
    x,
    y,
    z,
    owner,
    kind,
    radius: profiles[kind].radius,
    afloat: false,
    jack,
    vx: 0,
    vy: 0,
    vz: 0,
    safe: { x, y, z },
    float: 0,
    rest: 1,
    hop: false,
    power: false,
    air: 1,
  }
}
// Changing size keeps the ball standing on the same spot.
function inflate(b: Ball, fill?: Fill) {
  b.fill = fill
  b.fillShots = fill && 1
  const radius = feel(b).radius
  b.y += radius - b.radius
  b.radius = radius
}
export function launch(b: Ball, a: number, p: number) {
  if (b.fill && b.fillShots!-- <= 0) inflate(b)
  const v = (2 + 20 * p * p) * (b.kind === 'snow' ? 1.17 - 0.55 * b.radius : 1)
  Object.assign(b, {
    vx: Math.cos(a) * v,
    vz: Math.sin(a) * v,
    hop: true,
    power: true,
    anchored: false,
    rest: 0,
  })
}

// Rapier owns free flight, wall contacts and all ball interactions. The one-way
// deck solver below lets a ball roll off a balcony or skim back onto a ledge.
export class Toy {
  hole: Hole
  time = 0
  obs: Device[]
  balls: Ball[] = []
  cup?: Point
  event: Feedback
  private world = new RAPIER.World({ x: 0, y: -24, z: 0 })
  private queue = new RAPIER.EventQueue(true)
  private bodies = new Map<Ball, RAPIER.RigidBody>()
  private previews = new WeakMap<Ball, { key: string; path: Point[] }>()
  private owners = new Map<number, Ball>()
  private fitted = new Map<Ball, { radius: number; fill?: Fill }>()
  private guests = new Map<number, RAPIER.RigidBody>()
  private touched = new Map<number, number>()
  constructor(hole: Hole, event: Feedback = () => {}) {
    this.hole = hole
    this.obs = structuredClone(hole.obstacles)
    this.event = event
    this.world.timestep = step
    const walls: Wall[] = [...hole.walls]
    const { center, width, depth } = bounds(hole)
    for (const sign of [-1, 1])
      walls.push(
        [center, 0.27, sign * (depth / 2 - 0.1), width, 0.2],
        [center + sign * (width / 2 - 0.1), 0.27, 0, 0.2, depth],
      )
    const hard = (shape: RAPIER.ColliderDesc, body?: RAPIER.RigidBody) =>
      this.world.createCollider(
        shape
          .setFriction(0.15)
          .setRestitution(0.78)
          .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min),
        body,
      )
    const box = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) =>
      hard(
        RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(
          x,
          y + h / 2,
          z,
        ),
      )
    // A post is upright at ball height and domed on top, so nothing balances
    // on it. Its lower cap sits below the deck.
    const post = (x: number, y: number, z: number, r: number, h: number) =>
      hard(
        RAPIER.ColliderDesc.capsule((h - r) / 2, r).setTranslation(
          x,
          y + (h - r) / 2,
          z,
        ),
      )
    for (const [x, h, z, w, d] of walls) box(x, 0, z, w, h, d)
    for (const s of solids(hole)) {
      if ('r' in s) post(s.x, s.y, s.z, s.r, s.h)
      else box(s.x, s.y, s.z, s.w, s.h, s.d)
    }
    this.obs.forEach((o, i) => {
      const [x, y, z] = o.pos
      if (o.type === 'bouncing_parasol') post(x, -1, z, 0.06, y + 0.7)
      if (o.type === 'agave' || o.type === 'balloon_cart') {
        const { r, h } = gadgets[o.type]
        this.touched.set(post(x, y, z, r, h).handle, i)
      }
      if (o.type === 'guest') {
        o.from ??= [...o.pos]
        o.way ??= 1
        const body = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z),
        )
        const { stroll, swim } = guestSize
        let shape: RAPIER.ColliderDesc
        if (o.swim) {
          // Lay the capsule along the lane.
          const a = Math.PI / 2 - heading(o.from, o.to)
          const half = Math.SQRT1_2
          shape = RAPIER.ColliderDesc.capsule(swim.half, swim.r)
            .setRotation({
              x: half * Math.cos(a / 2),
              y: half * Math.sin(a / 2),
              z: -half * Math.sin(a / 2),
              w: half * Math.cos(a / 2),
            })
            .setTranslation(0, 0.1, 0)
        } else
          shape = RAPIER.ColliderDesc.capsule(
            (stroll.h - stroll.r) / 2,
            stroll.r,
          ).setTranslation(0, (stroll.h - stroll.r) / 2, 0)
        this.touched.set(hard(shape, body).handle, i)
        this.guests.set(i, body)
      }
    })
  }
  dispose() {
    this.queue.free()
    this.world.free()
    this.bodies.clear()
    this.owners.clear()
    this.fitted.clear()
    this.guests.clear()
    this.touched.clear()
  }
  private body(b: Ball) {
    const existing = this.bodies.get(b)
    if (existing) return existing
    const profile = feel(b)
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(b.x, b.y, b.z)
        .setGravityScale(profile.gravity)
        .setCanSleep(false)
        .setCcdEnabled(true),
    )
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.ball(b.radius)
        .setMass(b.kind === 'snow' ? snowMass(b.radius) : profile.mass)
        .setFriction(0)
        .setRestitution(profile.rebound)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body,
    )
    this.owners.set(collider.handle, b)
    this.bodies.set(b, body)
    this.fitted.set(b, { radius: b.radius, fill: b.fill })
    return body
  }
  floor(b: XZ): Floor {
    let base: Floor = { type: 'void', y: -0.23 }
    for (let [type, x, y, z, w, d] of this.hole.blocks) {
      if (!inside(b, x, z, w, d) || y < base.y) continue
      if (type === 'sand') {
        if (this.hole.crescents) {
          let side = x < this.hole.cupPosition[0] ? -1 : 1
          let dx = ((b.x - x) * side) / w + 0.5,
            dz = ((b.z - z) * 2) / d
          const r = Math.hypot(dx, dz)
          if (r < 0.53 || r > 1 || Math.abs(Math.atan2(dz, dx)) > 1.85) continue
        } else if (Math.hypot((b.x - x) / w, (b.z - z) / d) > 0.5) continue
      }
      base = { type, y }
    }
    for (const o of this.obs) {
      if (!('width' in o)) continue
      let [x, y, z] = o.pos,
        c = Math.cos(o.angle || 0),
        s = Math.sin(o.angle || 0)
      if (
        Math.abs(c * (b.x - x) - s * (b.z - z)) <= o.width / 2 &&
        Math.abs(s * (b.x - x) + c * (b.z - z)) <= o.depth / 2 &&
        y >= base.y
      )
        base = { type: 'stone', y, device: o }
    }
    return base
  }
  action(b: Ball, kind: Ability) {
    if (!b || b.out || b.wait) return
    if (kind === 'hop') {
      if (!b.hop) return
      b.hop = false
      b.afloat = false
      b.vy = b.kind === 'snow' ? 12 - 8 * b.radius : feel(b).hop
    } else {
      if (!b.power) return
      b.power = false
      if (kind === 'anchor') {
        b.vx = b.vz = 0
        b.vy = -12
        b.anchored = true
      }
      if (kind === 'float') b.float = 2
      if (kind === 'gust') {
        const v = speed(b)
        if (v > 0.01) {
          const boost = Math.min(24, v + 7.5) / v
          b.vx *= boost
          b.vz *= boost
        }
      }
      if (kind === 'pop')
        for (let other of this.balls) {
          let d = dist(other, b.x, b.z)
          if (other === b || other.out || other.wait || !d || d > 2.6) continue
          other.vx += (12 * (other.x - b.x)) / d
          other.vz += (12 * (other.z - b.z)) / d
          other.rest = 0
        }
    }
    b.rest = 0
    this.event(kind, b)
  }
  // Someone strolling or swimming. They keep to a line, and turn round when a
  // resting ball is in the way, so a waiting shot is never disturbed and a turn
  // cannot be held up by a ball being nudged along.
  private walk(o: Device & { type: 'guest' }, body: RAPIER.RigidBody) {
    const [x, y, z] = o.pos,
      from = o.from!,
      way = o.way!
    body.setTranslation({ x, y, z }, true)
    const [tx, tz] = way > 0 ? o.to : [from[0], from[2]]
    const left = dist({ x, z }, tx, tz)
    const move = Math.min(1, (o.speed * step) / Math.max(left, 1e-6))
    const nx = x + (tx - x) * move,
      nz = z + (tz - z) * move
    const room = o.swim ? guestSize.swim.half + 0.3 : guestSize.stroll.r
    const blocked = this.balls.some(
      (b) =>
        !b.out &&
        speed(b) < 0.08 &&
        dist(b, nx, nz) < room + b.radius + 0.3 &&
        dist(b, nx, nz) < dist(b, x, z),
    )
    if (blocked || move === 1) o.way = way > 0 ? -1 : 1
    if (!blocked) o.pos = [nx, y, nz]
    const [px, py, pz] = o.pos
    body.setNextKinematicTranslation({ x: px, y: py, z: pz })
  }
  // The front of a step. Rolling up costs the energy of the climb, a ball that
  // is too slow rebounds, and a drop is ordinary free fall.
  private climb(b: Ball, from: Floor, x: number, z: number) {
    const to = this.floor({ x, z }),
      rise = to.y - from.y
    if (
      rise < 0.05 ||
      from.type === 'water' ||
      from.type === 'void' ||
      b.y - b.radius > to.y - 0.02
    )
      return false
    const v = speed(b),
      cost = 2 * 24 * feel(b).gravity * rise * 0.8
    if (v > 1) this.event('step', b, v)
    if (rise < 0.3 && v * v > cost * 1.05) {
      const k = Math.sqrt(1 - cost / (v * v))
      b.vx *= k
      b.vz *= k
      return false
    }
    const alongX = this.floor({ x, z: b.z }).y > from.y + 0.05,
      alongZ = this.floor({ x: b.x, z }).y > from.y + 0.05
    if (alongX || !alongZ) b.vx *= -0.5
    if (alongZ || !alongX) b.vz *= -0.5
    return true
  }
  advance() {
    this.time += step
    this.guests.forEach((body, i) => {
      const o = this.obs[i]
      if (o.type === 'guest') this.walk(o, body)
    })
    for (let o of this.obs) {
      if (o.type === 'moving_raft') {
        let x = 2.3 * Math.sin(this.time * raftPace)
        for (let b of this.balls)
          if (!b.out && b.y < b.radius - 0.02 && this.floor(b).device === o)
            b.x += x - o.pos[0]
        o.pos[0] = x
      }
      if (o.type === 'rotating_bridge') {
        let target = o.open ? Math.PI / 2 : 0
        o.angle =
          (o.angle || 0) +
          Math.max(
            (-step * Math.PI) / 0.8 / 2,
            Math.min((step * Math.PI) / 0.8 / 2, target - (o.angle || 0)),
          )
      }
    }

    for (const [b, body] of this.bodies)
      if (!this.balls.includes(b)) {
        this.owners.delete(body.collider(0).handle)
        this.world.removeRigidBody(body)
        this.bodies.delete(b)
        this.fitted.delete(b)
      }
    for (const b of this.balls) {
      if (b.wait) {
        b.wait -= step
        if (b.wait < 1e-8) {
          b.wait = 0
          if (!b.potted) Object.assign(b, b.safe, { out: false, rest: 1 })
        }
      }
      const body = this.body(b)
      if (body.isEnabled() !== !b.out) body.setEnabled(!b.out)
      const fit = this.fitted.get(b)!
      if (fit.radius !== b.radius || fit.fill !== b.fill) {
        const collider = body.collider(0)
        collider.setRadius(b.radius)
        collider.setRestitution(feel(b).rebound)
        if (b.kind === 'snow') collider.setMass(snowMass(b.radius))
        else collider.setMass(feel(b).mass)
        body.setGravityScale(feel(b).gravity, true)
        this.fitted.set(b, { radius: b.radius, fill: b.fill })
      }
      b.air = breathe(b.air, b.fill === 'flat', step)
      if (b.out) continue
      b.float = Math.max(0, b.float - step)
      const g = this.floor(b),
        grounded = b.y <= g.y + b.radius + 0.015 && b.vy <= 0
      if (b.kind === 'beach' && !grounded && speed(b) > 0.12) {
        // Light offshore breeze during flight, with no perpetual idle drift.
        b.vx += step * 0.84
        b.vz -= step * 0.58
        if (b.fill === 'helium') {
          // A balloon has no carry, so a sky-high hop still lands on the course.
          b.vx *= 1 - step * 0.55
          b.vz *= 1 - step * 0.55
        }
      }
      if (grounded && g.type !== 'void') {
        const [drag, friction] =
            g.type === 'water' && b.kind === 'beach'
              ? [1.32, 0.82]
              : material[g.type],
          heavy = softDrag(b.air),
          v = speed(b)
        const k =
          v < 0.12 ? 0 : Math.max(0, 1 - step * heavy * (drag + friction / v))
        b.vx *= k
        b.vz *= k
      }
      const skim = g.type === 'water' && b.float > 0 && grounded ? 0.75 : 1
      body.setTranslation({ x: b.x, y: b.y, z: b.z }, true)
      body.setLinvel({ x: b.vx * skim, y: b.vy, z: b.vz * skim }, true)
    }
    this.world.step(this.queue)
    const filled = new Map<Ball, Fill>()
    this.queue.drainCollisionEvents((i, j, started) => {
      if (!started) return
      const a = this.owners.get(i),
        b = this.owners.get(j),
        actor = a || b
      if (!actor) return
      const prop = this.touched.get(a ? j : i)
      if (prop !== undefined && !(a && b)) {
        const o = this.obs[prop]
        o.hit = this.time + 0.6
        if (actor.kind === 'beach' && o.type in gadgets)
          filled.set(actor, gadgets[o.type as keyof typeof gadgets].fill)
      }
      const v =
        a && b
          ? Math.hypot(a.vx - b.vx, a.vy - b.vy, a.vz - b.vz)
          : speed(actor)
      if (v > 0.2) this.event(a && b ? 'contact' : 'wall', actor, v)
    })
    for (const [b, body] of this.bodies) {
      if (b.out) continue
      const { x, y, z } = body.translation(),
        v = body.linvel(),
        oldY = b.y
      const floor = this.floor(b)
      const skim =
        floor.type === 'water' &&
        b.float > 0 &&
        b.y <= floor.y + b.radius + 0.015 &&
        b.vy <= 0
          ? 0.75
          : 1
      let adjustment = 0
      if (
        b.kind === 'snow' &&
        oldY <= floor.y + b.radius + 0.018 &&
        b.vy <= 0
      ) {
        const distance = Math.hypot(x - b.x, z - b.z)
        const rate =
          floor.type === 'powder' ? 0.076 : floor.type === 'heat' ? -0.126 : 0
        if (rate && distance > 0.00001) {
          const radius = Math.min(
            maxSnow,
            Math.max(minSnow, b.radius + distance * rate),
          )
          adjustment = radius - b.radius
          if (adjustment) {
            if (b.snowSurface !== floor.type)
              this.event(floor.type === 'powder' ? 'pack' : 'melt', b)
            b.radius = radius
          }
        }
        if (floor.type !== 'void') b.snowSurface = floor.type
      }
      const moved = { x, y: y + adjustment, z }
      const before = { x: b.x, z: b.z }
      const pace = Math.abs(b.vy)
      Object.assign(b, { vx: v.x / skim, vy: v.y, vz: v.z / skim })
      if (this.climb(b, floor, x, z)) Object.assign(moved, before)
      Object.assign(b, moved)
      this.resolve(b, oldY + adjustment)
      // In and out of the water (also when it drops low over a pool and reaches
      // the deck or a raft that slides under it) the ball gets to its floating line or back up
      // to the deck at a speed and never in one tick: up over the pool rim at
      // 3 m/s, down to the waterline at 1.6 m/s.
      if (
        !b.out &&
        (b.afloat || b.wet || floor.y < -0.03 || this.floor(b).y < -0.03) &&
        b.x === moved.x &&
        b.z === moved.z
      ) {
        const want = b.y
        b.y = Math.min(
          oldY + adjustment + (pace + 3) * step,
          Math.max(oldY + adjustment - (pace + 1.6) * step, want),
        )
        b.wet = b.afloat || b.y !== want
      }
      const fill = filled.get(b)
      if (!fill || b.out) continue
      const fresh = b.fill !== fill
      inflate(b, fill)
      if (!fresh) continue
      if (fill === 'helium') {
        b.vy = 4.4
        b.hop = true
      } else {
        b.vx *= 0.45
        b.vz *= 0.45
      }
      b.rest = 0
      this.event(fill, b)
    }
  }
  private resolve(b: Ball, oldY: number) {
    const t = this.time,
      R = b.radius,
      profile = feel(b)
    const air = b.y > this.floor(b).y + R + 0.015 || b.vy > 0
    for (let o of this.obs) {
      let [x, y, z] = o.pos,
        d = dist(b, x, z)
      if (
        o.type === 'cabana_portal' &&
        d < 1.17 &&
        b.y < y + 2 &&
        (b.zip ?? 0) <= t
      ) {
        const dest = this.obs[o.pair]
        if (dest.type !== 'cabana_portal') continue
        const [dx, dz] = dest.facing,
          v = Math.max(6, speed(b))
        Object.assign(b, {
          x: dest.pos[0] + dx * 1.25,
          z: dest.pos[2] + dz * 1.25,
          y: dest.pos[1] + R,
          vx: v * dx,
          vz: v * dz,
          vy: 0,
          zip: t + 0.25,
        })
        this.event('portal', b)
      }
      if (
        o.type === 'bouncing_parasol' &&
        d < o.radius &&
        oldY - R >= y - 0.35 * d &&
        b.y - R <= y - 0.35 * d + 0.04 &&
        b.vy < 0
      ) {
        if (speed(b) < 1.5) b.vx = 2.2
        b.vy = 11
        b.hop = true
        o.hit = t + 0.08
        this.event('bounce', b)
      }
      if (o.type === 'floor_switch') {
        const on = d < 0.68 && b.y < R + 0.2
        if (on && !b.onSwitch) {
          const bridge = this.obs.find((a) => a.type === 'rotating_bridge')
          if (bridge?.type === 'rotating_bridge') bridge.open = !bridge.open
          this.event('switch', b)
        }
        b.onSwitch = on
      }
      if (
        o.type === 'wind_zone' &&
        inside(b, x, z, 6.65, 7) &&
        (air || speed(b) > 0.12)
      ) {
        b.vx += o.force[0] * step * profile.wind * (air ? 2 : 1)
        b.vz += o.force[1] * step * profile.wind * (air ? 2 : 1)
      }
    }
    const ground = this.floor(b)
    // The inflated ball rides partly submerged and can stop here for the
    // next stroke. Its oscillation is visual so it never holds up a turn.
    const floating =
      ground.type === 'water' &&
      b.kind === 'beach' &&
      b.y <= ground.y + R &&
      b.vy <= 0
    if (floating) {
      if (!b.afloat) this.event('splash', b)
      b.y = ground.y + R * 0.66
      b.vy = 0
      b.anchored = false
    }
    b.afloat = floating
    if (
      ground.type === 'void' ||
      (ground.type === 'water' &&
        b.kind !== 'beach' &&
        !b.float &&
        b.y <= ground.y + R)
    ) {
      Object.assign(b, {
        wait: 0.45,
        out: true,
        vx: 0,
        vy: 0,
        vz: 0,
        float: 0,
        hop: false,
        power: false,
      })
      this.event('water', b)
      return
    }
    if (!floating && b.y <= ground.y + R) {
      b.y = ground.y + R
      // A ball that has lost its air lands dead on every surface.
      // It follows the air, so the ball goes dead as it hisses out.
      const own =
          b.fill === 'flat'
            ? profiles[b.kind].bounce * deadness(b.air)
            : profile.bounce,
        bounce =
          ground.type === 'stone'
            ? own
            : (material[ground.type][2] * own) / profiles[b.kind].bounce
      b.vy = !b.anchored && b.vy < -3 ? -b.vy * bounce : 0
      if (b.kind === 'beach' && b.vy > 1.5) this.event('thump', b, b.vy)
      b.anchored = false
      if (
        !ground.device &&
        ground.type !== 'water' &&
        b.x > -7.8 + R &&
        b.x < 7.8 - R + (this.hole.extraWidth ?? 0) &&
        Math.abs(b.z) < 5.8 - R &&
        this.stable(b)
      )
        b.safe = { x: b.x, y: b.y, z: b.z }
    }
    if (this.cup) {
      let [x, y, z] = this.cup,
        d = dist(b, x, z)
      if (d < 0.64 && speed(b) < 7.5 && b.y <= y + R + 0.09) {
        if (d <= 0.42) {
          Object.assign(b, {
            out: true,
            potted: true,
            wait: 0.5,
            x,
            z,
            vx: 0,
            vy: 0,
            vz: 0,
          })
          this.event('cup', b)
          return
        }
        b.vx += (x - b.x) * step * 34
        b.vz += (z - b.z) * step * 34
      }
    }
    // Whatever a ball comes to lie on (a wall, a lounger, an awning post), it
    // rolls off towards the last good spot on the deck instead of staying up.
    const held =
      Math.abs(b.vy) < 0.4 && b.y > this.floor(b).y + R + 0.03 && !b.afloat
    b.perch = held ? (b.perch ?? 0) + step : 0
    if (b.perch > 0.3) {
      const dx = b.safe.x - b.x,
        dz = b.safe.z - b.z,
        d = Math.hypot(dx, dz) || 1
      Object.assign(b, {
        vx: (2.6 * dx) / d,
        vz: (2.6 * dz) / d,
        vy: 4,
        perch: 0,
      })
    }
    b.rest =
      speed(b) < 0.08 && !b.vy && !b.float ? Math.min(1, b.rest + step) : 0
  }
  shadowHeight(b: Ball) {
    let ground = this.floor(b).y
    for (const device of this.obs) {
      const [x, y, z] = device.pos
      if (device.type === 'bouncing_parasol') {
        const d = dist(b, x, z)
        if (d <= device.radius && b.y >= y - 0.35 * d)
          ground = Math.max(ground, y - 0.35 * d + 0.04)
      }
    }
    return ground
  }
  stable(b: Ball) {
    const r = b.radius
    return [
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ].every(([dx, dz]) => {
      const g = this.floor({ x: b.x + dx, z: b.z + dz })
      return !g.device && g.type !== 'water' && g.type !== 'void'
    })
  }
  preview(b: Ball, a: number, p: number) {
    // Avoid re-running 144 ticks every idle render. Moving platforms,
    // guests and other shots still refresh the line, while a drag updates immediately.
    const live =
      this.obs.some(
        (o) =>
          o.type === 'moving_raft' ||
          o.type === 'rotating_bridge' ||
          o.type === 'guest',
      ) || this.balls.some((o) => !o.out && o.rest < 0.25)
    const key = [
      a,
      p,
      b.x,
      b.y,
      b.z,
      b.radius,
      b.fill,
      b.fillShots,
      this.balls.length,
      live ? Math.floor(this.time * 12) : 0,
    ].join('/')
    const old = this.previews.get(b)
    if (old?.key === key) return old.path
    let hits = 0,
      sim = new Toy(this.hole, (name, actor) => {
        if (name === 'wall' && actor === copy) hits++
      })
    sim.obs = structuredClone(this.obs)
    sim.time = this.time
    sim.cup = this.cup
    sim.balls = this.balls.map((other) => ({ ...other }))
    let copy = sim.balls[this.balls.indexOf(b)]
    launch(copy, a, p)
    const path: Point[] = []
    let last = b
    for (let i = 0; i < 144; i++) {
      sim.advance()
      if (copy.out || hits > 1) break
      if (dist(last, copy.x, copy.z) > 0.31) {
        path.push([copy.x, copy.y - 0.1, copy.z])
        last = { ...copy }
      }
    }
    sim.dispose()
    this.previews.set(b, { key, path })
    return path
  }
}
