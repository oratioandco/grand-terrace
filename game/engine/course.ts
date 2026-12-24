import { kinds, type BallType } from './balls.ts'
export type Point = [number, number, number]
export type Surface =
  'stone' | 'water' | 'tile' | 'sand' | 'powder' | 'ice' | 'heat'
export type Wall = [number, number, number, number, number]
export type Device = {
  pos: Point
  angle?: number
  hit?: number
} & (
  | {
      type: 'moving_raft' | 'rotating_bridge'
      width: number
      depth: number
      open?: boolean
    }
  | { type: 'cabana_portal'; pair: number; facing: [number, number] }
  | { type: 'bouncing_parasol'; radius: number }
  | { type: 'wind_zone'; force: [number, number] }
  | { type: 'floor_switch' }
  | { type: 'agave' | 'balloon_cart' }
  | {
      // Guests walk or swim between pos and to, and turn back rather than
      // push a ball that is waiting for its next stroke.
      type: 'guest'
      to: [number, number]
      speed: number
      swim?: boolean
      look?: number
      from?: Point
      way?: 1 | -1
    }
)
// [x, baseY, z, radius, height] or [x, baseY, z, width, height, depth]
export type SolidSpec =
  | [number, number, number, number, number]
  | [number, number, number, number, number, number]
type Terrace = {
  width: number
  cupPosition: Point
  blocks: [Surface, ...Wall][]
  obstacles: Device[]
  decor: [string, ...Point, number?][]
  solids?: SolidSpec[]
}
export type Hole = {
  winter?: boolean
  ballType?: BallType
  wing?: Terrace
  extraWidth?: number
  name: string
  par: number
  crescents?: boolean
  palette: [string, string, string, string, string, string, string, string]
  sunDirection: Point
  teePosition: Point
  cupPosition: Point
  blocks: [Surface, ...Wall][]
  walls: Wall[]
  obstacles: Device[]
  decor: [string, ...Point, number?][]
  solids?: SolidSpec[]
}
export function hydrate(definitions: unknown): Hole[] {
  if (!Array.isArray(definitions)) throw Error('Expected an array of courses')
  const courses = (definitions as Hole[]).map(extend)
  for (const h of courses) {
    const validPoint = (p: Point) => p.length === 3 && p.every(Number.isFinite)
    if (
      ![h.teePosition, h.cupPosition, h.sunDirection].every(validPoint) ||
      (h.ballType !== undefined && !kinds.includes(h.ballType)) ||
      h.palette.length !== 8 ||
      !h.blocks.every(
        ([kind, ...b]) =>
          ['stone', 'tile', 'water', 'sand', 'powder', 'heat', 'ice'].includes(
            kind,
          ) &&
          b.length === 5 &&
          b.every(Number.isFinite),
      )
    )
      throw Error('Invalid geometry or palette in ' + h.name)
    for (const o of h.obstacles) {
      if (
        !validPoint(o.pos) ||
        (o.type === 'cabana_portal' &&
          h.obstacles[o.pair]?.type !== 'cabana_portal') ||
        (o.type === 'guest' &&
          !(
            o.speed > 0 &&
            o.to.every(Number.isFinite) &&
            Math.hypot(o.to[0] - o.pos[0], o.to[1] - o.pos[2]) > 1
          ))
      )
        throw Error('Invalid obstacle in ' + h.name)
    }
  }
  return courses
}

// The original court stays playable on its own. Attach the seaward wing before
// hydrating so prediction, scoring, rendering and rescue share one footprint.
function extend(h: Hole): Hole {
  const { wing, ...base } = h
  if (!wing) return h
  if (!Number.isFinite(wing.width) || wing.width <= 0)
    throw Error('Invalid terrace width')
  return {
    ...base,
    extraWidth: wing.width,
    par: h.par + 1,
    cupPosition: wing.cupPosition,
    blocks: [...h.blocks.filter(([kind]) => kind !== 'sand'), ...wing.blocks],
    decor: [
      ...h.decor.filter(
        ([kind, x, , z]) =>
          !(x > 6 && z > 1 && (kind === 'palm' || kind === 'plant')),
      ),
      ...wing.decor,
    ],
    obstacles: [...h.obstacles, ...wing.obstacles],
    solids: [...(h.solids ?? []), ...(wing.solids ?? [])],
  }
}

export function bounds(h: Hole) {
  const extra = h.extraWidth ?? 0
  return {
    left: -8,
    right: 8 + extra,
    center: extra / 2,
    width: 16 + extra,
    depth: 12,
  }
}
