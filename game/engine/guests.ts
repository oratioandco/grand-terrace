import * as T from 'three'

// Hotel guests in the style of the posters: simple, elegant shapes and flat
// colour. Clothing avoids the four player colours so nobody reads as a ball.
type Look = {
  skin: string
  hair: string
  cloth: string
  trim: string
  hat?: string
}
export const looks: Look[] = [
  {
    skin: '#8a5538',
    hair: '#2a1c1c',
    cloth: '#f4e4c3',
    trim: '#c9607e',
    hat: '#f7ecd2',
  },
  {
    skin: '#e8b48f',
    hair: '#8c8f98',
    cloth: '#7f6aa0',
    trim: '#f4e4c3',
    hat: '#c9607e',
  },
  {
    skin: '#5c3a2c',
    hair: '#201718',
    cloth: '#d98aa0',
    trim: '#fff4dc',
    hat: '#f2ddb0',
  },
  {
    skin: '#c98d63',
    hair: '#3a2420',
    cloth: '#a9c3a0',
    trim: '#fff4dc',
    hat: '#ecd29a',
  },
]
type Add = (
  g: T.BufferGeometry,
  c: string,
  x: number,
  y: number,
  z: number,
  p: T.Group,
) => T.Mesh
const limb = (r: number, l: number) => new T.CapsuleGeometry(r, l, 4, 8)

function head(add: Add, g: T.Group, look: Look, y: number, hat = true) {
  add(new T.SphereGeometry(0.135, 16, 12), look.skin, 0, y, 0, g)
  const hair = add(
    new T.SphereGeometry(0.146, 16, 10),
    look.hair,
    0,
    y + 0.025,
    -0.03,
    g,
  )
  hair.scale.set(1, 0.95, 0.95)
  // Sunglasses face +z.
  add(new T.BoxGeometry(0.2, 0.05, 0.04), '#1f2433', 0, y + 0.02, 0.125, g)
  if (!hat || !look.hat) return
  const brim = add(
    new T.CylinderGeometry(0.33, 0.35, 0.03, 24),
    look.hat,
    0,
    y + 0.1,
    0,
    g,
  )
  brim.rotation.x = 0.1
  add(
    new T.CylinderGeometry(0.13, 0.155, 0.13, 18),
    look.hat,
    0,
    y + 0.17,
    0,
    g,
  )
  add(
    new T.CylinderGeometry(0.158, 0.162, 0.045, 18),
    look.trim,
    0,
    y + 0.13,
    0,
    g,
  )
}

export function stroller(add: Add, g: T.Group, i: number) {
  const look = looks[i % looks.length]
  const legs = [-1, 1].map((s) => {
    const hip = new T.Group()
    hip.position.set(s * 0.085, 0.72, 0)
    g.add(hip)
    add(limb(0.055, 0.54), look.skin, 0, -0.34, 0, hip)
    add(new T.BoxGeometry(0.1, 0.05, 0.2), look.trim, 0, -0.69, 0.035, hip)
    return hip
  })
  const robe = add(
    new T.CylinderGeometry(0.125, 0.25, 0.62, 18),
    look.cloth,
    0,
    0.85,
    0,
    g,
  )
  add(new T.CylinderGeometry(0.252, 0.262, 0.06, 18), look.trim, 0, 0.56, 0, g)
  add(new T.CylinderGeometry(0.152, 0.16, 0.05, 18), look.trim, 0, 0.98, 0, g)
  add(limb(0.115, 0.1), look.cloth, 0, 1.14, 0, g).scale.x = 1.25
  add(limb(0.05, 0.06), look.skin, 0, 1.28, 0, g)
  head(add, g, look, 1.42)
  const arms = [-1, 1].map((s) => {
    const shoulder = new T.Group()
    shoulder.position.set(s * 0.18, 1.18, 0)
    shoulder.rotation.z = s * 0.16
    g.add(shoulder)
    add(limb(0.042, 0.4), look.skin, 0, -0.23, 0, shoulder)
    add(limb(0.062, 0.1), look.cloth, 0, -0.06, 0, shoulder)
    return shoulder
  })
  return (t: number, startled: number, pace: number) => {
    const swing = Math.sin(t * 6.2) * 0.42 * pace
    legs[0].rotation.x = swing
    legs[1].rotation.x = -swing
    arms[0].rotation.x = -swing * 0.8
    // A bump gets a friendly wave.
    arms[1].rotation.x = startled ? -2.75 : swing * 0.8
    arms[1].rotation.z = 0.16 + (startled ? 0.35 * Math.sin(t * 16) : 0)
    robe.rotation.y = swing * 0.12
    g.position.y += Math.abs(Math.sin(t * 6.2)) * 0.022 * pace + startled * 0.1
  }
}

export function swimmer(add: Add, g: T.Group, i: number) {
  const look = looks[i % looks.length]
  const body = new T.Group()
  body.position.y = 0.05
  g.add(body)
  const torso = add(limb(0.145, 0.34), look.cloth, 0, 0, -0.05, body)
  torso.rotation.x = Math.PI / 2
  add(
    new T.CylinderGeometry(0.15, 0.15, 0.06, 14),
    look.trim,
    0,
    0,
    -0.1,
    body,
  ).rotation.x = Math.PI / 2
  const skull = add(
    new T.SphereGeometry(0.14, 16, 12),
    look.skin,
    0,
    0.09,
    0.4,
    body,
  )
  const cap = add(
    new T.SphereGeometry(0.152, 16, 12),
    look.trim,
    0,
    0.125,
    0.385,
    body,
  )
  cap.scale.y = 0.86
  const arms = [-1, 1].map((s) => {
    const shoulder = new T.Group()
    shoulder.position.set(s * 0.17, 0.03, 0.17)
    body.add(shoulder)
    add(limb(0.045, 0.42), look.skin, 0, 0.24, 0, shoulder)
    return shoulder
  })
  const legs = [-1, 1].map((s) => {
    const hip = new T.Group()
    hip.position.set(s * 0.075, 0, -0.27)
    body.add(hip)
    const leg = add(limb(0.055, 0.44), look.skin, 0, 0, -0.24, hip)
    leg.rotation.x = Math.PI / 2
    return hip
  })
  return (t: number, startled: number) => {
    arms.forEach(
      (a, k) => (a.rotation.x = startled ? 0.2 : t * 3.1 + k * Math.PI),
    )
    legs.forEach(
      (l, k) => (l.rotation.x = 0.24 * Math.sin(t * 11 + k * Math.PI)),
    )
    body.rotation.z = 0.16 * Math.sin(t * 3.1)
    skull.position.y = 0.09 + startled * 0.06
    g.position.y += 0.03 * Math.sin(t * 3.1) + startled * 0.07
  }
}

// Stretched out on a lounger, head towards -x, with a book.
export function sunbather(add: Add, g: T.Group, i: number) {
  const look = looks[i % looks.length]
  const part = (
    geo: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
  ) => add(geo, c, x, y, z, g)
  for (const s of [-1, 1]) {
    part(limb(0.06, 0.62), look.skin, 0.5, 0.1, s * 0.09).rotation.z =
      Math.PI / 2
    part(limb(0.045, 0.3), look.skin, -0.2, 0.32, s * 0.19).rotation.z = 0.95
  }
  part(limb(0.15, 0.28), look.cloth, -0.12, 0.17, 0).rotation.z = 1.28
  part(new T.SphereGeometry(0.135, 14, 12), look.skin, -0.52, 0.42, 0)
  part(new T.SphereGeometry(0.144, 14, 10), look.hair, -0.555, 0.435, 0)
  part(new T.BoxGeometry(0.04, 0.05, 0.2), '#1f2433', -0.4, 0.45, 0)
  const brim = part(
    new T.CylinderGeometry(0.29, 0.31, 0.03, 22),
    look.hat ?? look.trim,
    -0.58,
    0.53,
    0,
  )
  brim.rotation.z = 0.62
  const crown = part(
    new T.CylinderGeometry(0.12, 0.145, 0.12, 16),
    look.hat ?? look.trim,
    -0.62,
    0.59,
    0,
  )
  crown.rotation.z = 0.62
  part(new T.BoxGeometry(0.03, 0.2, 0.3), look.trim, -0.04, 0.5, 0).rotation.z =
    0.5
}
