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

export const minSnow = 0.19,
  maxSnow = 0.56
export const snowMass = (r: number) =>
  0.35 + 0.65 * (r / profiles.snow.radius) ** 3
