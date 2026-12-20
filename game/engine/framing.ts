import { bounds, type Hole } from './course.ts'
import type { Ball } from './toy.ts'

// Camera-plane distances in world metres. Keep Y positive towards the viewer
// so constraints and the HUD can both be specified in screen coordinates.
const length = Math.hypot(26, 29, 26)
const incline = 29 / length
const up = (Math.SQRT2 * 26) / length
export function project(x: number, y: number, z: number) {
  return {
    x: (x - z) * Math.SQRT1_2,
    y: (x + z) * incline * Math.SQRT1_2 - y * up,
  }
}
export type Frame = { x: number; y: number; scale: number }
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v))
export function overview(hole: Hole, w: number, h: number): Frame {
  const court = bounds(hole)
  const center = project(court.center, 0, 0)
  const span = (court.width + court.depth) * Math.SQRT1_2
  return {
    ...center,
    scale: Math.min((w * 0.954) / span, (h * 0.76) / (span * incline)),
  }
}
export function follow(
  hole: Hole,
  w: number,
  h: number,
  balls: Ball[],
  goal: number[],
  prev: Frame,
  dt: number,
) {
  const visible = balls.filter((b) => !b.out || b.wait)
  if (!visible.length) return prev
  const points = visible.map((b) => project(b.x, b.y, b.z))
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y)
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys)
  const midX = (left + right) * 0.5,
    midY = (top + bottom) * 0.5
  const aim = project(goal[0], goal[1], goal[2])
  // A phone can see the next bank at a playable scale. For simultaneous
  // shots the shared view widens as soon as the players start to separate.
  const ideal = Math.min(w / 8.65, h / 10.45)
  const full = overview(hole, w, h)
  const fit = Math.max(
    full.scale,
    Math.min(
      (w * 0.74) / (right - left + 0.01),
      (h * 0.55) / (bottom - top + 0.01),
    ),
  )
  const ease = 1 - Math.exp(-dt * 7)
  const scale = Math.min(
    fit,
    prev.scale + (Math.min(ideal, fit) - prev.scale) * ease,
  )
  const sx = w / scale,
    sy = h / scale
  const towards = (delta: number, limit: number) =>
    clamp(delta * 0.46, -limit, limit)
  const vx =
    visible.reduce((sum, b) => sum + project(b.vx, 0, b.vz).x, 0) /
    visible.length
  const vy =
    visible.reduce((sum, b) => sum + project(b.vx, 0, b.vz).y, 0) /
    visible.length
  // Look ahead during rolls. Follow the floor through hops so the ball
  // still rises in the frame and the shadow remains visible.
  const lift =
    visible.reduce((sum, b) => sum + Math.max(0, b.y - b.radius) * up, 0) /
    visible.length
  const x =
    midX +
    towards(aim.x - midX, sx * 0.235) +
    clamp(vx * 0.115, -sx * 0.12, sx * 0.12)
  const y =
    midY +
    lift +
    towards(aim.y - midY, sy * 0.095) +
    clamp(vy * 0.1, -sy * 0.085, sy * 0.085)
  // Hard bounds prevent losing sight of a fast ball or a cabana exit.
  const safe = (val: number, a: number, b: number, span: number) =>
    b - a > 2 * span ? (a + b) * 0.5 : clamp(val, b - span, a + span)
  return {
    x: safe(prev.x + (x - prev.x) * ease, left, right, sx * 0.355),
    y: safe(prev.y + (y - prev.y) * ease, top, bottom + lift, sy * 0.29),
    scale,
  }
}
