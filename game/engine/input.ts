import type { Ball } from './toy.ts'
export type ControlTarget = {
  ball: Ball
  fired: boolean
  angle: number
  ratio: number
  charging: boolean
  drag: boolean
}
type Intent =
  | 'view'
  | 'menu'
  | 'cancel'
  | 'drag'
  | 'release'
  | 'rotate'
  | 'angle'
  | 'increase'
  | 'charge'
  | 'hop'
  | 'power'
  | 'pick'
// Inputs emit player-indexed aim, charge, release and action intents.
export function controls<P extends ControlTarget>(
  canvas: HTMLCanvasElement,
  players: () => P[],
  screen: (b: Ball) => number[],
  send: (p: P | null, event: Intent, a?: number, r?: number) => void,
) {
  const drags = new Map<number, { x: number; y: number; p: P }>(),
    keys = new Set(),
    pads = new Map<number, boolean[]>()
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    let list = players()
    if (!list.length) return
    let nearest = Infinity,
      target
    for (const p of list) {
      const [x, y] = screen(p.ball),
        d = Math.hypot(x - e.clientX, y - e.clientY)
      if (d < nearest && !p.ball.out) {
        target = p
        nearest = d
      }
    }
    if (!target) return
    if (e.button === 2 || target.fired)
      return send(target, e.button === 2 ? 'power' : 'hop')
    if (nearest > 85) return
    canvas.setPointerCapture(e.pointerId)
    drags.set(e.pointerId, { x: e.clientX, y: e.clientY, p: target })
    send(target, 'drag', target.angle, 0)
  }
  canvas.onpointermove = (e) => {
    const d = drags.get(e.pointerId)
    if (!d) return
    const x = d.x - e.clientX
    let y = d.y - e.clientY
    // Close framing can put a tee less than a full pull from a screen edge.
    // Leave room for the pointer without changing normal mid-screen shots.
    const length = Math.hypot(x, y)
    const margin = 12
    const toEdge = (delta: number, pos: number, size: number) =>
      delta === 0
        ? Infinity
        : (((delta > 0 ? pos : size - pos) - margin) * length) / Math.abs(delta)
    const travel = Math.min(
      190,
      innerWidth * 0.32,
      innerHeight * 0.26,
      toEdge(x, d.x, innerWidth),
      toEdge(y, d.y, innerHeight),
    )
    const r = Math.min(1, length / Math.max(32, travel))
    y /= 0.619
    send(d.p, 'drag', Math.atan2(y - x, y + x), r)
  }
  canvas.onpointercancel = (e) => {
    let d = drags.get(e.pointerId)
    if (d) send(d.p, 'cancel')
    drags.delete(e.pointerId)
  }
  canvas.onpointerup = (e) => {
    let d = drags.get(e.pointerId)
    if (!d) return
    send(d.p, d.p.ratio > 0.055 ? 'release' : 'cancel')
    drags.delete(e.pointerId)
  }
  const player = (code: string) => {
    let ps = players()
    return ps[
      Number(
        [
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'Enter',
          'Slash',
          'Period',
        ].includes(code) && ps.length > 1,
      )
    ]
  }
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !players().length) return
    const k = e.code,
      p = player(k)
    if (!p) return
    if (k === 'Space' || k === 'Enter') e.preventDefault()
    if (e.repeat) return
    keys.add(k)
    if (['Space', 'KeyW', 'ArrowUp', 'Enter'].includes(k))
      send(p, p.fired ? 'hop' : 'charge')
    if (['KeyE', 'ShiftLeft', 'ShiftRight', 'Slash'].includes(k))
      send(p, 'power')
    if (!p.fired && ['KeyQ', 'Period'].includes(k)) send(p, 'power')
    if (/^Digit[123]$/.test(k)) send(p, 'pick', Number(k.at(-1)) - 1)
  })
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code)
    let p = player(e.code)
    if (p?.charging && ['Space', 'KeyW', 'Enter', 'ArrowUp'].includes(e.code))
      send(p, 'release')
  })
  const clear = () => {
    keys.clear()
    drags.clear()
    for (const p of players()) send(p, 'cancel')
  }
  window.addEventListener('blur', clear)
  // Embedded browsers can expose the API but deny reads by Permissions Policy.
  let gamepadAccess = true
  function connectedPads() {
    if (!gamepadAccess) return []
    try {
      return navigator.getGamepads?.() ?? []
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'SecurityError'))
        throw error
      gamepadAccess = false
      return []
    }
  }
  window.addEventListener('gamepaddisconnected', (event) => {
    pads.delete(event.gamepad.index)
    clear()
  })
  function poll(dt: number) {
    const ps = players()
    for (let k of ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'])
      if (keys.has(k) && player(k))
        send(
          player(k),
          'rotate',
          (['KeyA', 'ArrowLeft'].includes(k) ? -1 : 1) * dt * 1.95,
        )
    for (const pad of connectedPads()) {
      if (!pad) continue
      const p = ps.length === 1 ? ps[0] : ps[pad.index]
      let last = pads.get(pad.index) || [],
        now = pad.buttons.map((b) => b.pressed)
      pads.set(pad.index, now)
      if (now[9] && !last[9]) {
        send(null, 'menu', 9)
        return
      }
      if (!p) {
        for (let k of [0, 1, 2, 3, 12, 13, 14, 15, 4, 5])
          if (now[k] && !last[k]) send(null, 'menu', k)
        continue
      }
      if (now[1] && !last[1]) {
        if (p.charging || p.drag) {
          for (const [id, d] of drags) if (d.p === p) drags.delete(id)
          send(p, 'cancel')
        } else send(null, 'menu', 9)
        return
      }
      if (now[3] && !last[3]) send(null, 'view')
      let [x, y] = pad.axes
      if (Math.hypot(x, y) > 0.3)
        send(p, 'angle', Math.atan2(y / 0.619 - x, y / 0.619 + x))
      else if (now[14] !== now[15])
        send(p, 'rotate', dt * (now[15] ? 0.74 : -0.74))
      if (now[0] && !last[0]) send(p, p.fired ? 'hop' : 'charge')
      if (last[0] && !now[0] && p.charging) send(p, 'release')
      if (now[2] && !last[2]) send(p, 'power')
    }
    for (const p of ps) if (p.charging) send(p, 'increase', dt)
  }
  return { poll, clear }
}
