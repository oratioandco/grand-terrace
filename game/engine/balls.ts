// Gameplay constants live outside the renderer and the two scoring modes.
export const profiles = {
  snow: {
    name: 'Snowball',
    trait: 'Powder grows · Heat melts',
    radius: 0.31,
    mass: 1,
    gravity: 1,
    hop: 9.5,
    wind: 0.82,
    rebound: 0.74,
    bounce: 0.18,
  },
  beach: {
    name: 'Beach ball',
    trait: 'Floats',
    radius: 0.38,
    mass: 0.32,
    gravity: 0.63,
    hop: 8.3,
    wind: 1.65,
    rebound: 0.97,
    bounce: 0.48,
  },
  golf: {
    name: 'Golf ball',
    trait: 'Classic',
    radius: 0.22,
    mass: 1,
    gravity: 1,
    hop: 9.5,
    wind: 1,
    rebound: 0.88,
    bounce: 0.25,
  },
  brass: {
    name: 'Brass ball',
    trait: 'Resists wind',
    radius: 0.27,
    mass: 2.4,
    gravity: 1,
    hop: 7.7,
    wind: 0.32,
    rebound: 0.54,
    bounce: 0.1,
  },
} as const
export type BallType = keyof typeof profiles
export const kinds = Object.keys(profiles) as BallType[]

// What an agave or the balloon cart does to an inflated ball. A fill lasts for
// the shot that picked it up and the next one, then the ball is as new.
// A punctured ball keeps its size: it loses air, so it lies flat and soft.
export const fills = {
  flat: {
    ...profiles.beach,
    name: 'Punctured',
    trait: 'Soft and flat until after your next shot',
    gravity: 0.95,
    hop: 5.4,
    wind: 0.5,
    rebound: 0.4,
    bounce: 0.06,
  },
  helium: {
    ...profiles.beach,
    name: 'Helium',
    trait: 'Hops sky-high until after your next shot',
    gravity: 0.25,
    hop: 6.2,
    wind: 2.2,
  },
} as const
export type Fill = keyof typeof fills
export const feel = (b: { kind: BallType; fill?: Fill }) =>
  b.fill ? fills[b.fill] : profiles[b.kind]

// Seconds for the air to hiss out, and to be pumped back in.
export const leak = 0.6,
  refill = 0.4
// A puncture lets out most of the air, not all of it: the ball goes soft and
// settles here, still holding its round top half.
export const softest = 0.3
export const breathe = (air: number, flat: boolean, dt: number) =>
  flat ? Math.max(softest, air - dt / leak) : Math.min(1, air + dt / refill)
// How much of the ball's firmness is gone, 0 (full) to 1 (empty). Smooth at
// both ends, so nothing that depends on it can step.
export const slack = (air: number) => {
  const a = Math.min(1, Math.max(0, air))
  return 1 - a * a * (3 - 2 * a)
}
// What a soft ball does that a full one does not, as multiples of the
// full-ball value: it drags on the ground through its flat patch, and it
// lands dead. Both follow the air, so they change as it hisses out.
export const drag = (air: number) => 1 + 0.9 * slack(air)
export const deadness = (air: number) => 1 - 0.85 * slack(air)
// Outline of a ball holding `air` (1 full, 0 flat) as multiples of its
// diameter. It never gets narrower than a full ball. `turn` is how far it has
// rolled in radians: a soft ball flops a little as it goes.
export function shape(air: number, turn = 0) {
  const a = Math.min(1, Math.max(0, air)),
    soft = slack(a),
    flop = 0.05 * soft * Math.sin(2 * turn)
  return { wide: 1 + soft * (0.13 - flop / 2), tall: 1 - soft * (0.4 - flop) }
}
// Depth of the flat patch where a soft ball sits on the ground, as a fraction
// of its radius.
export const patch = (air: number) => 0.2 * slack(air)
// Where a point of a ball's skin goes when it is soft, for the point on the
// unit sphere `dir` (as seen from the world, y up). `fold` is -1..1 from the
// skin's own pattern (a seam is 1): it travels with the skin. The result is
// in the same units, before `shape` squashes the whole ball. A soft ball
// lies on a flat patch, sags in the top and creases inward along its seams
// where the panels slacken; it never goes outside a full ball's reach.
export function deform(
  air: number,
  dir: { x: number; y: number; z: number },
  fold: number,
  reach = 1,
) {
  const soft = slack(air),
    side = 1 - dir.y * dir.y,
    pinch = 1 - 0.1 * soft * Math.max(0, fold) * side,
    sag = dir.y > 0 ? 0.14 * soft * dir.y * dir.y : 0
  // `reach` is how far this point of a full ball lies from the centre, in
  // radii (the grooves along its seams are a few per cent short of 1).
  return {
    x: dir.x * pinch * reach,
    y: Math.max(dir.y * (1 - 0.04 * soft) - sag, patch(air) - 1) * reach,
    z: dir.z * pinch * reach,
  }
}
// The turn that goes with a step over the ground: the axis lies across the
// path and the top of the ball leads. A floating ball mostly slides.
export function roll(dx: number, dz: number, radius: number, afloat = false) {
  const d = Math.hypot(dx, dz)
  return {
    x: d ? dz / d : 0,
    z: d ? -dx / d : 0,
    angle: (d / radius) * (afloat ? 0.39 : 1),
  }
}

export const minSnow = 0.19,
  maxSnow = 0.56
export const snowMass = (r: number) =>
  0.35 + 0.65 * (r / profiles.snow.radius) ** 3
