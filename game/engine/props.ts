import type { Hole, Point } from './course.ts'

// Everything a ball can bump into that is not a wall or another ball. The
// scenery in engine/view.ts is drawn from the same decor list, so a prop that
// can be seen on the deck is also there for the ball.
export type Solid =
  | { x: number; y: number; z: number; r: number; h: number }
  | { x: number; y: number; z: number; w: number; h: number; d: number }

const post = (x: number, y: number, z: number, r: number, h: number) => ({
  x,
  y,
  z,
  r,
  h,
})
export function solids(hole: Hole): Solid[] {
  const list: Solid[] = []
  for (const [kind, x, y, z, size = 1] of hole.decor) {
    // Trunks lean, so only the part a ball can reach needs to be exact.
    if (kind === 'palm')
      list.push(post(x + (x < 0 ? -0.06 : 0.05), y, z, 0.21, 2.4))
    if (kind === 'plant') list.push(post(x, y, z, 0.42, 1.15))
    if (kind === 'umbrella') list.push(post(x, y, z, 0.1, 1.7))
    if (kind === 'ring') list.push(post(x, y, z, 0.58, 0.58))
    if (kind === 'lounge') list.push({ x, y, z, w: 2, h: 0.46, d: 1.84 })
    if (kind === 'ladder')
      list.push({ x, y: y - 0.3, z, w: 0.94, h: 0.86, d: 0.64 })
  }
  for (const [x, y, z, w, h, d] of hole.solids ?? [])
    list.push(d === undefined ? post(x, y, z, w, h) : { x, y, z, w, h, d })
  return list
}

// Agaves puncture an inflated ball and the balloon cart overfills it. Every
// other kind of ball simply bounces off.
export const gadgets = {
  agave: { r: 0.5, h: 1.05, fill: 'flat' },
  balloon_cart: { r: 0.52, h: 1.3, fill: 'helium' },
} as const

export const guestSize = {
  stroll: { r: 0.29, h: 1.62 },
  swim: { r: 0.3, half: 0.42 },
}
export const heading = (from: Point, to: [number, number]) =>
  Math.atan2(to[1] - from[2], to[0] - from[0])
