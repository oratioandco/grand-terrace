import { profiles, minSnow, maxSnow, snowMass, type BallType } from './balls.ts'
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
}
export type Ability = 'hop' | 'pop' | 'float' | 'anchor' | 'gust'
export type Feedback = (name: string, b: Ball, v?: number) => void
type Floor = { type: Surface | 'void'; y: number; device?: Device }
export const step = 1 / 120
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
  }
}
export function launch(b: Ball, a: number, p: number) {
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
    for (const [x, h, z, w, d] of walls) {
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
          .setTranslation(x, h / 2, z)
          .setFriction(0.15)
          .setRestitution(0.78)
          .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min),
      )
    }
  }
  dispose() {
    this.queue.free()
    this.world.free()
    this.bodies.clear()
    this.owners.clear()
  }
  private body(b: Ball) {
    const existing = this.bodies.get(b)
    if (existing) return existing
    const profile = profiles[b.kind]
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
      b.vy = b.kind === 'snow' ? 12 - 8 * b.radius : profiles[b.kind].hop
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
  advance() {
    this.time += step
    for (let o of this.obs) {
      if (o.type === 'moving_raft') {
        let x = 2.3 * Math.sin(this.time * 0.86)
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
      if (b.out) continue
      b.float = Math.max(0, b.float - step)
      const g = this.floor(b),
        grounded = b.y <= g.y + b.radius + 0.015 && b.vy <= 0
      if (b.kind === 'beach' && !grounded && speed(b) > 0.12) {
        // Light offshore breeze during flight, with no perpetual idle drift.
        b.vx += step * 0.84
        b.vz -= step * 0.58
      }
      if (grounded && g.type !== 'void') {
        const [drag, friction] =
            g.type === 'water' && b.kind === 'beach'
              ? [1.32, 0.82]
              : material[g.type],
          v = speed(b)
        const k = v < 0.12 ? 0 : Math.max(0, 1 - step * (drag + friction / v))
        b.vx *= k
        b.vz *= k
      }
      const skim = g.type === 'water' && b.float > 0 && grounded ? 0.75 : 1
      body.setTranslation({ x: b.x, y: b.y, z: b.z }, true)
      body.setLinvel({ x: b.vx * skim, y: b.vy, z: b.vz * skim }, true)
    }
    this.world.step(this.queue)
    this.queue.drainCollisionEvents((i, j, started) => {
      if (!started) return
      const a = this.owners.get(i),
        b = this.owners.get(j),
        actor = a || b
      if (!actor) return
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
            const collider = body.collider(0)
            collider.setRadius(radius)
            collider.setMass(snowMass(radius))
          }
        }
        if (floor.type !== 'void') b.snowSurface = floor.type
      }
      Object.assign(b, {
        x,
        y: y + adjustment,
        z,
        vx: v.x / skim,
        vy: v.y,
        vz: v.z / skim,
      })
      this.resolve(b, oldY + adjustment)
    }
  }
  private resolve(b: Ball, oldY: number) {
    const t = this.time,
      R = b.radius,
      profile = profiles[b.kind]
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
      const bounce =
        ground.type === 'stone' ? profile.bounce : material[ground.type][2]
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
    // Avoid re-running 144 ticks every idle render. Moving platforms and
    // other shots still refresh the line, while a drag updates immediately.
    const live =
      this.obs.some(
        (o) => o.type === 'moving_raft' || o.type === 'rotating_bridge',
      ) || this.balls.some((o) => !o.out && o.rest < 0.25)
    const key = [
      a,
      p,
      b.x,
      b.y,
      b.z,
      b.radius,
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
