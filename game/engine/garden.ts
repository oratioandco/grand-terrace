import * as T from 'three'
import type { Point } from './course.ts'
function generator(seed: number) {
  let n = Math.round(Math.abs(seed) * 7759) + 13
  return () => (n = (n * 16807) % 2147483647) / 2147483647
}
export function crown(h: number, seed: number) {
  const rand = generator(seed)
  const points: number[] = [],
    colors: number[] = []
  const tri = (a: Point, b: Point, c: Point, color: T.Color) => {
    points.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b)
  }
  // Individually tapered pinnae hang from the curved central ribs.
  for (let i = 0; i < 18; i++) {
    const angle = i * 2.399 + rand() * 0.28
    const l = h * (0.39 + rand() * 0.16) * (i < 3 ? 0.69 : 1)
    const curl = 0.73 + rand() * 0.32
    const pitch = 1.77 - i * 0.068 + rand() * 0.14
    const start = rand() * 0.2
    const sin = Math.sin(angle),
      cos = Math.cos(angle)
    function path(t: number, side = 0, drop = 0): Point {
      const r = t * l
      return [
        cos * r - sin * side,
        start + l * t * (pitch - curl * (0.5 + t * 0.91)) - drop,
        sin * r + cos * side,
      ]
    }
    const col = new T.Color(
      ['#3f8755', '#2a7551', '#327346', '#205c40', '#236751'][i % 5],
    )
    const stalk = new T.Color('#8a9e49')
    for (let j = 0; j < 21; j++) {
      const t = j / 21,
        u = (j + 1) / 21
      const w = 0.026 * (1 - t) + 0.004
      tri(path(t, -w), path(t, w), path(u, w), stalk)
      tri(path(t, -w), path(u, -w), path(u, w), stalk)
      for (const sign of [-1, 1]) {
        const spread =
          sign *
          l *
          (0.13 + 0.045 * rand()) *
          Math.sin((0.08 + 0.91 * t) * Math.PI) ** 0.65
        const reach = (0.06 + 0.07 * rand()) * (1 - t ** 3)
        const droop = Math.abs(spread) * (0.49 + 0.48 * rand())
        const tip = path(u + reach, spread, droop)
        const mid = path(t + reach * 0.56, spread * 0.56, droop * 0.22)
        const base = path(t, -w * sign)
        const end = path(u, -w * sign)
        const edge = path(t + reach + 0.013, spread * 0.89, droop * 0.74)
        const leaf = col.clone().multiplyScalar(0.75 + rand() * 0.65)
        tri(base, mid, end, leaf)
        tri(mid, edge, tip, leaf)
        tri(mid, end, tip, leaf.clone().multiplyScalar(0.85))
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

// Small faceted petals interspersed with dark and light leaves.
export function cascade(
  seed: number,
  length: number,
  fall: number,
  flowers: boolean,
) {
  const rand = generator(seed)
  const colors = [
    '#19543a',
    '#447431',
    '#4d8c48',
    '#789447',
    '#255c44',
    '#538037',
  ]
  const pink = ['#c21b5b', '#fc4772', '#ff8293', '#ed2560']
  const g = new T.Group()
  const geo = new T.IcosahedronGeometry(1, 0)
  const mats = new Map<string, T.MeshBasicMaterial>()
  for (let j = 0; j < length * 8; j++) {
    const x = rand() * length - length / 2
    const depth = fall * (0.11 + 0.89 * rand() ** 3)
    const z = 0.2 * rand()
    for (let i = 0; i < 6 + depth * 7; i++) {
      const t = i / (6 + depth * 7)
      const petal = flowers && rand() > 0.51
      const palette = petal ? pink : colors
      const color = palette[Math.floor(rand() * palette.length)]
      if (!mats.has(color)) mats.set(color, new T.MeshBasicMaterial({ color }))
      const m = new T.Mesh(geo, mats.get(color))
      const size = (0.07 + rand() * 0.1) * (1 - 0.55 * t) * (petal ? 0.79 : 1)
      m.scale.set(size * 1.3, size * 0.82, size)
      m.rotation.set(rand() * 3, rand() * 3, 0)
      m.position.set(
        x + 0.18 * Math.sin(t * 5 + x) + rand() * 0.12,
        0.12 + rand() * 0.2 - t * depth,
        z + rand() * 0.13 + (petal ? 0.07 : 0),
      )
      g.add(m)
    }
  }
  return g
}
