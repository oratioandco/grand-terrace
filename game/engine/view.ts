import { alpine } from './alpine.ts'
import { type Frame, follow, overview } from './framing.ts'
import { coast } from './coast.ts'
import { bakeOcclusion } from './bounce.ts'
import { cascade, crown } from './garden.ts'
import { pool, type Wake } from './pool.ts'
import { breeze } from './breeze.ts'
import { stroller, swimmer, sunbather } from './guests.ts'
import { raftSpeed, type Ball, type Toy } from './toy.ts'
import { deform, patch, roll, shape, slack } from './balls.ts'
import { bounds, type Hole, type Point } from './course.ts'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const cream = '#fff5de',
  navy = '#153355',
  red = '#ff572c',
  clay = '#d57048',
  gold = '#ffb12f',
  ivory = '#fffdf2'
export const stripes = [navy, red, '#d58a14', '#009a89']
const renderer = new T.WebGLRenderer({
  canvas: document.querySelector('canvas')!,
  antialias: true,
  alpha: true,
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const camera = new T.OrthographicCamera(-1, 1, 1, -1, -160, 240)
camera.position.set(26, 29, 26)
camera.lookAt(0, 0, 0)
// Smooth the ink ramp on curved objects while retaining the graphic color planes.
const ramp = new T.DataTexture(
  new Uint8Array([34, 39, 47, 56, 70, 91, 125, 168, 211, 242, 255]),
  11,
  1,
  T.RedFormat,
)
ramp.minFilter = ramp.magFilter = T.LinearFilter
ramp.needsUpdate = true
const materials = new Map<string, T.MeshToonMaterial | T.MeshBasicMaterial>()
function mat(color: string, flat = false) {
  const key = color + flat
  if (!materials.has(key))
    materials.set(
      key,
      flat
        ? new T.MeshBasicMaterial({ color, side: T.DoubleSide })
        : new T.MeshToonMaterial({
            gradientMap: ramp,
            color,
            side: T.DoubleSide,
          }),
    )
  return materials.get(key)!
}
export function view(hole: Hole, index: number) {
  const scene = new T.Scene(),
    fixed = new T.Group(),
    world = new T.Group(),
    anim: Array<(t: number) => void> = []
  scene.add(world)
  world.add(fixed)
  const [, stone, water, accent, secondary, leaf, tint, ink] = hole.palette
  const pools: ReturnType<typeof pool>[] = []
  const haze = hole.winter
    ? '#c3d6fd'
    : ['#fff0cf', '#d2f3ff', '#ffb378'][index]
  scene.fog = new T.Fog(haze, 43, hole.winter ? 68 : index === 2 ? 75 : 84)
  const sun = new T.DirectionalLight(
    hole.winter ? 0xfff5e1 : index === 2 ? 0xffcb92 : 0xffefcf,
    2.93,
  )
  sun.position.fromArray(hole.sunDirection)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -20,
    right: 20,
    top: 20,
    bottom: -20,
    near: 0.1,
    far: 48,
  })
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.bias = -0.00022
  sun.shadow.normalBias = 0.016
  sun.shadow.radius = 1.65
  const ambient = new T.Color(tint).lerp(
    new T.Color(index === 2 ? '#b49bc9' : '#b0c9f0'),
    0.38,
  )
  scene.add(
    sun,
    new T.HemisphereLight(
      ambient,
      new T.Color(
        hole.winter ? '#d3e6ff' : index === 2 ? '#ffab85' : '#ffce99',
      ),
      2.81,
    ),
  )
  const { center, width, right } = bounds(hole)
  const extra = hole.extraWidth ?? 0
  const ocean = coast(index, extra)
  const alpineScene = hole.winter ? alpine(hole, fixed, world) : undefined
  if (alpineScene) anim.push(alpineScene.update)
  else {
    world.add(ocean.mesh)
    anim.push(ocean.update)
  }
  const contactMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;void main(){
      gl_FragColor=vec4(.17,.115,.122,.43*(1.-smoothstep(.0,.5,length(vUv-.5))));
      #include <colorspace_fragment>
    }`,
  })
  function contact(x: number, y: number, z: number, size: number) {
    const m = new T.Mesh(new T.PlaneGeometry(size, size), contactMat)
    m.rotation.x = -Math.PI / 2
    m.position.set(x, y + 0.019, z)
    world.add(m)
  }
  function add(
    geo: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
    parent = fixed,
    flat = false,
  ) {
    const m = new T.Mesh(geo, mat(c, flat))
    parent.add(m)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = !flat
    return m
  }
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    p?: T.Group,
  ) =>
    add(
      Math.min(w, h, d) > 0.16
        ? new RoundedBoxGeometry(w, h, d, 1, 0.038)
        : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
      p,
    )
  const disk = (
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    c: string,
    p?: T.Group,
    b = r,
    n = 32,
  ) => add(new T.CylinderGeometry(r, b, h, n), c, x, y, z, p)
  const group = (x: number, y: number, z: number, p = fixed) => {
    let g = new T.Group()
    g.position.set(x, y, z)
    p.add(g)
    return g
  }
  function ring(
    x: number,
    y: number,
    z: number,
    r: number,
    w: number,
    c: string,
    p = fixed,
  ) {
    const m = add(new T.TorusGeometry(r, w, 8, 48), c, x, y, z, p)
    m.rotation.x = Math.PI / 2
    return m
  }
  function rod(a: Point, b: Point, r: number, c: string, p?: T.Group) {
    let A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      m = disk(
        ...A.clone().lerp(B, 0.5).toArray(),
        r,
        A.distanceTo(B),
        c,
        p,
        r,
        8,
      )
    m.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      B.sub(A).normalize(),
    )
  }
  function arch(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    c: string,
    side = false,
  ) {
    let g = group(x, y, z)
    g.rotation.y = side ? Math.PI / 2 : 0
    box(0, (h - w / 2) / 2, 0, w, h - w / 2, 0.045, c, g)
    disk(0, h - w / 2, 0, w / 2, 0.044, c, g).rotation.x = Math.PI / 2
  }
  function rosette(x: number, y: number, z: number, size: number) {
    const g = group(x, y, z)
    g.scale.setScalar(size)
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + x,
        zest = 0.13 * Math.sin(i * 17 + x)
      const length = 0.45 + (0.46 * i) / 18 + zest
      const blade = new T.BufferGeometry()
      const v: number[] = []
      function point(t: number, side: number): Point {
        const r = t * length
        const rise = t * (1.23 - i * 0.037) - 0.62 * t * t
        const spread = 0.108 * Math.sin(t * 3.14) ** 0.63 * side
        return [
          r * Math.cos(a) - spread * Math.sin(a),
          rise - 0.055 * Math.abs(side),
          r * Math.sin(a) + spread * Math.cos(a),
        ]
      }
      for (let j = 0; j < 5; j++)
        for (const side of [-1, 1]) {
          const t = j / 5,
            u = (j + 1) / 5
          v.push(
            ...point(t, 0),
            ...point(t, side),
            ...point(u, 0),
            ...point(u, 0),
            ...point(t, side),
            ...point(u, side),
          )
        }
      blade.setAttribute('position', new T.Float32BufferAttribute(v, 3))
      blade.computeVertexNormals()
      add(
        blade,
        ['#47775b', '#94a644', '#629650', '#155d49', '#73926f'][i % 5],
        0,
        0,
        0,
        g,
      )
    }
  }
  function plant(x: number, y: number, z: number, s = 1) {
    contact(x, y, z, 1.48 * s)
    const g = group(x, y, z)
    g.scale.setScalar(s)
    disk(0, 0.29, 0, 0.4, 0.58, clay, g, 0.27)
    disk(0, 0.56, 0, 0.435, 0.115, '#f39963', g)
    disk(0, 0.62, 0, 0.37, 0.025, '#713e37', g)
    rosette(x, y + 0.61 * s, z, s * (0.78 + 0.22 * Math.sin(z * 1.2)))
    if (x > 0 || z < 0)
      for (let k = 0; k < 4; k++) {
        const dx = Math.cos(k * 2) * 0.24,
          dz = Math.sin(k * 2) * 0.24
        const top = 1.27 + 0.26 * Math.sin(k * 3.7)
        rod([0, 0.6, 0], [dx, top, dz], 0.012, leaf, g)
        const bloom = add(
          new T.ConeGeometry(0.066, 0.29, 6),
          k % 2 ? gold : red,
          dx,
          top,
          dz,
          g,
        )
        bloom.rotation.z = Math.sin(k * 8)
      }
  }
  const palmMat = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    emissive: '#091c0f',
  })
  function palm(x: number, y: number, z: number, h = 4) {
    contact(x, y, z, 1.18)
    let dx = x < 0 ? -0.63 : 0.52
    for (let i = 0; i < 14; i++) {
      let t = i / 14,
        u = (i + 1) / 14
      rod(
        [x + dx * Math.sin(t * 2), y + t * h, z],
        [x + dx * Math.sin(u * 2), y + u * h + 0.024, z],
        0.17 - t * 0.07,
        i % 2 ? '#96613b' : '#b97948',
      )
    }
    let top = group(x + dx * Math.sin(2), y + h, z, world)
    const foliage = new T.Mesh(crown(h, x + 2 * z), palmMat)
    foliage.castShadow = foliage.receiveShadow = true
    top.add(foliage)
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4
      add(
        new T.SphereGeometry(0.12, 8, 7),
        '#74501e',
        0.17 * Math.sin(a),
        -0.09,
        0.17 * Math.cos(a),
        top,
      )
    }
    anim.push((t) => {
      top.rotation.x = 0.055 * Math.sin(t * 1.7 + x) + (index === 2 ? 0.32 : 0)
    })
  }
  function umbrella(
    x: number,
    y: number,
    z: number,
    r = 1.3,
    interactive = false,
    color = red,
  ) {
    let height = interactive ? y : y + 1.85
    disk(
      x,
      interactive ? height / 2 - 0.2 : (height + y) / 2 - 0.2,
      z,
      0.046,
      interactive ? height + 0.4 : 2.25,
      cream,
    )
    const g = group(x, height, z, interactive ? world : fixed)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        c = i % 2 ? ivory : color
      const sector = new T.PlaneGeometry(1, 1, 10, 5)
      const pts = sector.getAttribute('position'),
        uv = sector.getAttribute('uv')
      for (let j = 0; j < pts.count; j++) {
        const f = uv.getX(j),
          v = 1 - uv.getY(j)
        const alpha = a + (f * Math.PI) / 4
        const sag = 0.055 * Math.sin(Math.PI * f) * v
        pts.setXYZ(
          j,
          r * v * Math.sin(alpha),
          -r * (0.35 * v + sag + 0.039 * Math.sin(v * Math.PI)),
          r * v * Math.cos(alpha),
        )
      }
      sector.computeVertexNormals()
      add(sector, c, 0, 0, 0, g)
      const trim = new T.CylinderGeometry(
        r,
        r,
        0.09,
        10,
        1,
        true,
        a,
        Math.PI / 4,
      )
      const hem = trim.getAttribute('position')
      for (let k = 0; k < hem.count; k++)
        hem.setY(
          k,
          hem.getY(k) - r * 0.055 * Math.sin(((k % 11) * Math.PI) / 10),
        )
      add(trim, c, 0, -r * 0.35 - 0.043, 0, g)
    }
    disk(0, 0.03, 0, 0.064, 0.1, cream, g)
    return g
  }
  function lounge(x: number, y: number, z: number, guest?: number) {
    if (guest !== undefined)
      sunbather(add, group(x, y + 0.3, z + (guest % 2 ? 0.53 : -0.53)), guest)
    disk(x, y + 0.28, z + 0.02, 0.285, 0.06, '#bf723f')
    disk(x, y + 0.13, z + 0.02, 0.06, 0.27, cream)
    disk(x, y + 0.395, z + 0.02, 0.065, 0.17, '#ffb83d')
    for (let i = 0; i < 2; i++) {
      disk(
        x - 0.66 + i * 1.1,
        y + 0.33,
        z + 0.6,
        0.096,
        0.61,
        ivory,
      ).rotation.x = Math.PI / 2
    }
    for (let s of [-1, 1]) {
      let g = group(x, y, z + s * 0.53)
      g.rotation.y = Math.PI / 2
      for (let a of [-0.32, 0.32]) {
        box(a, 0.21, 0, 0.065, 0.09, 1.94, cream, g)
        for (let b of [-0.64, 0.64]) box(a, 0.11, b, 0.06, 0.22, 0.07, cream, g)
      }
      for (let i = -3; i <= 3; i++) {
        let c = i % 2 ? red : ivory
        box(i * 0.1, 0.28, 0.31, 0.101, 0.065, 1.27, c, g)
        box(i * 0.1, 0.51, -0.59, 0.101, 0.065, 0.73, c, g).rotation.x = 0.74
      }
    }
  }
  const brass = '#cd8742',
    teak = '#974828'
  function railing(
    x: number,
    y: number,
    z: number,
    length: number,
    side = false,
  ) {
    const g = group(x, y, z)
    g.rotation.y = side ? Math.PI / 2 : 0
    const n = Math.ceil(length / 0.42)
    for (let i = 0; i <= n; i++)
      box(-length / 2 + (i * length) / n, 0.27, 0, 0.033, 0.54, 0.033, teak, g)
    for (let i = 0; i < 3; i++)
      box(0, 0.14 + i * 0.2, 0, length + 0.06, 0.032, 0.03, brass, g)
    box(0, 0.58, 0, length + 0.11, 0.057, 0.065, teak, g)
  }
  function flowers(
    x: number,
    y: number,
    z: number,
    length: number,
    fall: number,
    side = false,
    pink = true,
  ) {
    const g = cascade(x + y * 3 + z, length, fall, pink)
    g.position.set(x, y, z)
    g.rotation.y = side ? Math.PI / 2 : 0
    fixed.add(g)
  }
  function lantern(x: number, y: number, z: number) {
    disk(x, y - 0.07, z, 0.054, 0.21, brass)
    const lamp = add(new T.SphereGeometry(0.11, 12, 10), ivory, x, y + 0.09, z)
    lamp.scale.y = 1.35
  }
  function pergola(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
  ) {
    for (let s of [-1, 1]) {
      for (let f of [-1, 1])
        box(
          x + s * (w / 2 - 0.14),
          y + h / 2,
          z + f * (d / 2 - 0.11),
          0.102,
          h,
          0.102,
          teak,
        )
      box(x, y + h, z + s * (d / 2 - 0.11), w, 0.12, 0.1, teak)
    }
    const n = Math.ceil(w / 0.235)
    for (let i = 0; i <= n; i++)
      box(
        x - w / 2 + (w * i) / n,
        y + h + 0.09,
        z,
        0.105,
        0.115,
        d + 0.14,
        '#bb7543',
      )
  }
  function villa() {
    // A recessed loggia beneath the cantilevered pool club.
    const wall = '#ffc498'
    box(-6.31, 1.53, -3, 3.38, 3.06, 6, wall)
    box(-6, 3.03, -3, 4.34, 0.23, 6.32, cream)
    box(-6, 3.17, -3, 4.13, 0.09, 6.15, teak)
    box(-6, 3.235, -3, 4.08, 0.12, 6.09, ivory)
    box(-6, 3.3, -3, 3.76, 0.04, 5.78, '#ebb07c')
    box(-4.3, 2.77, -3, 0.68, 0.38, 6, wall)
    box(-4.3, 0.085, -3, 0.68, 0.17, 6, cream)
    for (let j = 0; j < 4; j++) {
      const z = -0.12 - j * 1.92
      box(-4.29, 1.36, z, 0.58, 2.55, 0.235, cream)
      box(-4.3, 0.25, z, 0.66, 0.28, 0.31, wall)
      box(-4.3, 2.47, z, 0.68, 0.17, 0.36, wall)
      if (j < 3) {
        const center = z - 0.96
        // Double glazed doors are set back from the colonnade.
        box(-4.59, 1.35, center, 0.07, 2.4, 1.75, '#13445a')
        for (let side of [-1, 1]) {
          box(
            -4.543,
            1.38,
            center + side * 0.39,
            0.04,
            2.24,
            0.72,
            side > 0 ? '#266577' : '#194456',
          )
          box(-4.5, 1.39, center + side * 0.69, 0.046, 2.26, 0.15, '#afd0c7')
        }
        for (let k = -1; k <= 1; k++)
          box(-4.48, 1.4, center + k * 0.78, 0.055, 2.38, 0.043, brass)
        box(-4.49, 2.02, center, 0.06, 0.044, 1.54, brass)
        box(-4.04, 2.52, center, 0.43, 0.09, 1.7, teak)
        lantern(-3.94, 1.74, z)
      }
    }
    // Rounded stucco penthouse with ribbon glazing and deep eaves.
    box(-6.48, 4.04, -4.21, 2.72, 1.52, 3.3, cream)
    box(-6.48, 4.85, -4.21, 3.12, 0.17, 3.76, ivory)
    box(-6.48, 4.735, -4.21, 3.04, 0.074, 3.63, teak)
    box(-6.48, 4.95, -4.21, 2.88, 0.085, 3.48, '#ffd9a1')
    box(-6.48, 5, -4.21, 2.62, 0.023, 3.23, '#ecb889')
    for (let i = 0; i < 5; i++) {
      const z = -2.94 - i * 0.618
      box(-5.09, 4.07, z, 0.05, 1.06, 0.58, i % 3 === 0 ? '#225366' : '#397d85')
      box(-5.05, 4.08, z - 0.293, 0.053, 1.12, 0.045, teak)
      box(-5.05, 4.07, z + 0.21, 0.044, 1.06, 0.1, '#a5cec4')
    }
    box(-5.04, 3.5, -4.21, 0.26, 0.1, 3.27, wall)
    for (let i = 0; i < 3; i++) {
      box(-7.31 + i * 0.827, 4.06, -2.53, 0.76, 1.25, 0.04, '#29526a')
      box(-7.58 + i * 0.827, 4.06, -2.49, 0.18, 1.25, 0.045, '#9ccaca')
    }
    railing(-4.04, 3.32, -3, 5.86, true)
    railing(-6, 3.32, -0.06, 3.85)
    pergola(-6.49, 3.32, -1.47, 2.7, 1.92, 1.39)
    box(-6.5, 3.57, -1.97, 1.93, 0.48, 0.62, ivory)
    box(-6.5, 3.74, -2.19, 1.93, 0.47, 0.21, red)
    disk(-6.55, 3.58, -1.11, 0.36, 0.065, cream)
    disk(-6.55, 3.45, -1.11, 0.085, 0.26, teak)
    flowers(-4.07, 3.41, -0.8, 1.36, 1.34, true)
    flowers(-4.07, 3.38, -4.85, 1.81, 1.26, true)
    flowers(-6.48, 4.86, -0.51, 2.42, 0.84)
    arch(-6.2, 0, 0.025, 1.82, 2.5, navy)
    box(-6.2, 1.02, 0.06, 0.045, 2.04, 0.04, brass)
    for (let i = 0; i < 13; i++) {
      const c = i % 2 ? cream : red
      box(-6.21 + (i - 6) * 0.269, 2.48, 0.57, 0.27, 0.11, 1.26, c).rotation.x =
        0.33
      box(-6.21 + (i - 6) * 0.269, 2.17, 1.16, 0.27, 0.26, 0.08, c)
    }
    box(-1.85, 1.04, -5, 4.3, 2.08, 2, cream)
    box(-1.85, 2.12, -5, 4.42, 0.16, 2.13, wall)
    for (let i = 0; i < 3; i++) {
      const x = -3.32 + i * 1.42
      arch(x, 0, -3.975, 1.11, 1.74, '#153e51')
      arch(x, 0.06, -3.92, 0.94, 1.53, '#236377')
      box(x, 0.66, -3.888, 0.04, 1.2, 0.06, teak)
      box(x, 1.13, -3.888, 0.91, 0.048, 0.045, teak)
      lantern(x + 0.67, 1.27, -3.91)
    }
    railing(-1.89, 2.2, -4.03, 4.31)
    flowers(-2.87, 2.28, -4.04, 1.76, 0.7)
    for (let i = 0; i < 11; i++) {
      box(
        0.42 + 0.23 * i,
        (11 - i) * 0.098,
        -5.12,
        0.235,
        (11 - i) * 0.196,
        1.74,
        cream,
      )
      box(
        0.443 + 0.23 * i,
        (11 - i) * 0.196,
        -5.12,
        0.246,
        0.04,
        1.79,
        '#ffd8a4',
      )
    }
    rod([0.25, 2.78, -4.22], [2.91, 0.54, -4.22], 0.039, teak)
    for (let i = 0; i < 11; i += 2)
      rod(
        [0.42 + 0.23 * i, (11 - i) * 0.196, -4.22],
        [0.42 + 0.23 * i, (11 - i) * 0.196 + 0.464, -4.22],
        0.023,
        brass,
      )
    for (let i = 0; i < 2; i++) {
      disk(-2.87 + i, 2.46, -5.42, 0.4, 0.58, clay)
      const tree = add(
        new T.SphereGeometry(1, 14, 12),
        i ? leaf : '#175649',
        -2.87 + i,
        3.74,
        -5.42,
      )
      tree.scale.set(0.43, 1.6 - i * 0.37, 0.43)
    }
  }
  const rockColors = [
    '#e6be90',
    '#bb8e6e',
    '#d1ab85',
    '#ac7b60',
    '#ebcca3',
    '#a88566',
  ]
  let seed = 5
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  if (!hole.winter) {
    // The plinth and pool share a single footprint.
    box(center, -1.19, 0, width - 0.35, 0.24, 11.65, '#c9845f')
    // Four sides surround a real opening, leaving space below the waterline.
    function rim(cx: number, cz: number, w: number, d: number) {
      if (w <= 0 || d <= 0) return
      box(cx, -0.72, cz, w, 0.91, d, index === 2 ? clay : '#f2ad7c')
      box(cx, -0.34, cz, w + 0.012, 0.12, d + 0.012, cream)
    }
    const basin = hole.blocks.find(([type]) => type === 'water')
    if (basin) {
      const [, cx, , cz, w, d] = basin
      for (const sign of [-1, 1]) {
        const side = 8 - w / 2 - sign * cx,
          end = 6 - d / 2 - sign * cz
        rim(sign * (8 - side / 2), 0, side, 12)
        rim(cx, sign * (6 - end / 2), w, end)
        if (!end) rim(cx, sign * 5.91, w, 0.18)
      }
    } else rim(0, 0, 16, 12)
    for (let i = 0; i < 6; i++)
      arch(right - 0.002, -1.24, -5.13 + i * 1.91, 0.89, 0.9, '#77504b', true)
    for (const [type, x, y, z, w, d] of hole.blocks) {
      if (type === 'stone') {
        if (x >= 8) rim(x, z, w, d)
        box(x, (y - 0.31) / 2, z, w, y + 0.31, d, cream)
        for (let i = 0; i < w - 0.01; i += 1.35)
          for (let j = 0; j < d - 0.01; j += 1.35) {
            let a = Math.min(w - i, 1.35),
              b = Math.min(d - j, 1.35)
            box(
              x - w / 2 + i + a / 2,
              y - 0.012,
              z - d / 2 + j + b / 2,
              a - 0.012,
              0.03,
              b - 0.012,
              new T.Color(stone)
                .lerp(new T.Color(cream), 0.5 + rand() * 0.32)
                .getStyle(),
            )
          }
      } else if (type === 'water') {
        const basin = pool(world, index, x, y, z, w, d, water)
        pools.push(basin)
        anim.push(basin.update)
      } else if (type === 'sand') {
        if (hole.crescents) {
          const g = add(
            new T.RingGeometry(0.53, 1, 44, 1, -1.85, 3.7),
            '#f2ba60',
            x,
            0.022,
            z,
          )
          g.rotation.x = -Math.PI / 2
          g.scale.set(x < hole.cupPosition[0] ? -w : w, d / 2, 1)
          g.position.x += x < hole.cupPosition[0] ? w / 2 : -w / 2
          continue
        }
        let m = disk(x, 0.007, z, 1, 0.018, '#f2ba60')
        m.scale.set(w / 2, 1, d / 2)
        for (let i = 0; i < 74; i++) {
          let a = rand() * 6.28,
            r = Math.sqrt(rand()) * 0.46
          box(
            x + w * r * Math.sin(a),
            0.02,
            z + d * r * Math.cos(a),
            0.042,
            0.011,
            0.036,
            i % 2 ? cream : clay,
          )
        }
      } else {
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 20; j++)
            box(
              x - w / 2 + ((i + 0.5) * w) / 8,
              0.01,
              z - d / 2 + ((j + 0.5) * d) / 20,
              w / 8 - 0.015,
              0.01,
              d / 20,
              (i + j) % 2 ? '#79cddd' : '#ade3e5',
            )
      }
    }
    for (let s of [-1, 1]) {
      box(center, 0.135, s * 5.9, width, 0.27, 0.2, cream)
      box(center + s * (width / 2 - 0.1), 0.135, 0, 0.2, 0.27, 12, cream)
    }
    for (let [type, x, y, z, s] of hole.decor) {
      if (type === 'villa') villa()
      if (type === 'plant') plant(x, y, z)
      if (type === 'palm') palm(x, y, z, s)
      if (type === 'umbrella' && index !== 2) umbrella(x, y, z, s)
      if (type === 'lounge') lounge(x, y, z, index + 1)
      if (type === 'balustrade') {
        box(x, y / 2, z, 0.12, y, s ?? 0.36, cream)
        box(x, y + 0.02, z, 0.18, 0.05, (s ?? 0.36) + 0.02, '#ffbd7b')
      }
      if (type === 'ring') {
        ring(x, y, z, 0.48, 0.125, red)
        for (let a = 0; a < 4; a++)
          add(
            new T.TorusGeometry(0.48, 0.13, 8, 8, 0.42),
            ivory,
            x,
            y,
            z,
          ).rotation.set(Math.PI / 2, 0, (a * Math.PI) / 2)
      }
      if (type === 'ladder') {
        for (let dx of [-0.41, 0.41]) {
          add(
            new T.TorusGeometry(0.28, 0.044, 8, 14, Math.PI),
            ivory,
            x + dx,
            0.26,
            z,
          ).rotation.y = Math.PI / 2
          for (let sign of [-1, 1])
            disk(
              x + dx,
              sign === -1 ? -0.3 : 0,
              z + 0.28 * sign,
              0.045,
              sign === -1 ? 1.18 : 0.58,
              ivory,
            )
        }
        for (let y of [-0.1, -0.38, -0.66])
          box(x, y, z - 0.28, 0.86, 0.06, 0.08, ivory)
      }
    }
    // Brass coping and narrow strips of mosaic tile catch the pool light.
    if (basin) {
      const [, cx, , cz, w, d] = basin
      for (const sign of [-1, 1]) {
        box(cx + sign * (w / 2 + 0.065), 0.016, cz, 0.13, 0.04, d, ivory)
        box(cx + sign * (w / 2 + 0.19), 0.013, cz, 0.047, 0.03, d, '#3f8586')
        if (index === 0) {
          box(cx, 0.016, cz + sign * (d / 2 + 0.065), w, 0.04, 0.13, ivory)
          box(cx, 0.014, cz + sign * (d / 2 + 0.19), w, 0.03, 0.046, '#328586')
        }
      }
    }
    for (const s of [-1, 1]) {
      box(center, 0.274, s * 5.9, width + 0.05, 0.043, 0.245, '#ffe5b8')
      box(
        center + s * (width / 2 - 0.1),
        0.274,
        0,
        0.245,
        0.043,
        12.05,
        '#ffe5b8',
      )
    }
    for (const x of [-5.95, 5.95, ...(extra ? [right - 2.2] : [])]) {
      flowers(x, -0.3, 6.03, 2.54, 0.79, false, x < 0)
      box(x, -0.29, 6.08, 2.8, 0.21, 0.23, clay)
      for (let j = 0; j < 3; j++) {
        const p = x + (j - 1) * 1.24
        box(p, -0.78, 6.02, 1.02, 0.52, 0.06, '#b66d50')
        for (let k = 0; k < 6; k++)
          box(p - 0.415 + k * 0.166, -0.78, 6.06, 0.08, 0.54, 0.11, '#ffcd90')
      }
    }
    box(0, -0.418, 6.025, index ? 6.6 : 15.9, 0.062, 0.1, brass)
    flowers(right + 0.02, -0.31, 1.64, 1.87, 0.69, true, false)
    flowers(right + 0.02, -0.3, -4.32, 2.15, 0.85, true)
    if (index > 0) {
      // A planted colonnade runs along the far edge of the pool.
      let height = index === 1 ? 2.45 : 1.55
      flowers(-1.85, height + 0.69, -5.78, 2.39, 1.62)
      flowers(1.11, height + 0.69, -5.78, 1.64, 0.98, false, index === 2)
      if (index === 2) {
        pergola(-5.81, 0.61, -4.39, 4.22, 2.95, 2.3)
        flowers(-5.88, 2.97, -3.04, 3.98, 1.53)
        flowers(-3.78, 2.95, -4.6, 2.71, 1.44, true, false)
        railing(-5.92, 0.62, -2.14, 3.9)
        box(-5.79, 0.93, -4.91, 2.87, 0.59, 0.79, cream)
        box(-5.79, 1.18, -5.28, 2.86, 0.66, 0.23, '#c94927')
      } else {
        // The wing leaves this edge open for a drive off the terrace, and the
        // stairs arrive where the flowers hang on the short course.
        if (!extra) {
          railing(7.86, 1.72, -4.57, 2.85, true)
          flowers(4.44, 1.66, -3.04, 1.89, 1.39)
        }
        flowers(7.96, 1.7, -4.66, 2.42, 1.47, true)
        flowers(7.43, 1.68, -3, 1.13, 1.19, false, false)
        box(5.75, 1.65, -3.03, 4.58, 0.12, 0.19, '#ffbd7b')
      }
      for (let i = 0; i < 5; i++) {
        let x = (i - 2) * 1.41
        box(
          x,
          height / 2 - 0.15,
          -5.84,
          0.23,
          height + 0.3,
          0.31,
          index === 1 ? cream : clay,
        )
        box(x, height, -5.84, 0.36, 0.15, 0.45, cream)
        if (i < 4) {
          let curve = add(
            new T.TorusGeometry(0.704, 0.118, 5, 20, Math.PI),
            index === 1 ? cream : clay,
            x + 0.705,
            height,
            -5.84,
          )
          curve.scale.z = 1.38
        }
      }
      for (let i = 0; i < 2; i++) {
        let x = -6.66 + i * 1.12,
          y = index === 2 ? 0.6 : 0
        disk(x, y + 0.28, -5.35, 0.49, 0.59, clay)
        let tree = add(
          new T.SphereGeometry(1, 10, 10),
          i ? leaf : '#175649',
          x,
          y + 1.65,
          -5.35,
        )
        tree.scale.set(0.51, 1.82 - i * 0.37, 0.51)
      }
      if (index === 2) {
        for (let i = 0; i < 5; i++) plant(-7.49, 0, -1.28 + i * 1.14, 0.86)
        for (let i = 0; i < 12; i++) {
          let a = (i * Math.PI) / 6
          box(
            -5.3 + 0.395 * Math.sin(a),
            0.046,
            0.395 * Math.cos(a),
            0.034,
            0.015,
            0.15,
            cream,
          ).rotation.y = a
        }
        for (let i = 0; i < 2; i++)
          box(3.9 + i * 2.9, 0.021, 1.5, 0.047, 0.015, 6.2, gold)
      }
    }
    // Sunburst terrazzo and hand-set borders repeat the club emblem on the court.
    function sunburst(x: number, z: number, r: number, c: string) {
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 16
        const ray = add(
          new T.RingGeometry(r * 0.48, r * (i % 2 ? 0.83 : 1), 4, 1, a, 0.095),
          i % 2 ? c : '#db9153',
          x,
          0.009,
          z,
        )
        ray.rotation.x = -Math.PI / 2
      }
      ring(x, 0.01, z, r * 0.43, 0.018, c)
      ring(x, 0.01, z, r * 1.11, 0.013, '#c4854a')
    }
    sunburst(hole.teePosition[0], hole.teePosition[2], 0.97, '#3b9388')
    if (extra) {
      const c = ['#07847d', '#ed6345', '#ab4b34'][index]
      const [gx, , gz] = hole.cupPosition
      sunburst(gx, gz, 1.08, c)
      // The entrance and exit of each crossing are edged with alternating ceramic tiles.
      for (const [kind, x, , z, w, d] of hole.blocks) {
        if (kind !== 'water' || x < 8) continue
        for (const sign of [-1, 1]) {
          for (let i = 0; i < Math.ceil(d / 0.22); i++) {
            const length = d / Math.ceil(d / 0.22)
            box(
              x + sign * (w / 2 + 0.103),
              0.012,
              z - d / 2 + (i + 0.5) * length,
              0.186,
              0.018,
              length - 0.008,
              i % 2 ? c : ivory,
            )
          }
          if (Math.abs(z + (sign * d) / 2) < 5.9)
            box(x, 0.014, z + sign * (d / 2 + 0.072), w, 0.02, 0.128, c)
          else rim(x, sign * 5.91, w, 0.18)
        }
      }
      // A scalloped beach-club canopy hangs outside the putting lane.
      pergola(right - 2.58, 0, -5.95, 4, 1.14, 2.1)
      for (let i = 0; i < 16; i++) {
        const x = right - 0.705 - i * 0.25
        box(x, 2.24, -5.91, 0.252, 0.058, 1.46, i % 2 ? ivory : c).rotation.x =
          0.12
        box(x, 2.06, -5.19, 0.25, 0.19, 0.04, i % 2 ? ivory : c)
      }
      flowers(right - 1.42, 2.24, -5.12, 1.01, 0.71)
      flowers(right - 3.98, 2.24, -5.12, 1.13, 0.85)
      railing(right - 2.58, 0.29, -5.89, 4.4)
      for (const x of [right - 4.29, right - 0.79]) {
        disk(x, 0.39, -5.61, 0.39, 0.68, clay, undefined, 0.31)
        const tree = add(
          new T.SphereGeometry(1, 12, 10),
          '#246651',
          x,
          1.29,
          -5.61,
        )
        tree.scale.set(0.36, 0.86, 0.36)
      }
      // Plantings stay outside the active lanes.
      for (let i = 0; i < 3; i++)
        flowers(13.45 + i * 1.67, -0.23, 6.08, 1.21, 0.66, false, i !== 1)
      for (const z of [-5.7, 5.7]) {
        box(center, 0.019, z, width - 0.45, 0.027, 0.049, c)
        box(
          center,
          0.019,
          z - Math.sign(z) * 0.08,
          width - 0.45,
          0.026,
          0.03,
          '#dfa449',
        )
      }
    }
    // Weathered limestone outcrops and salt-tolerant planting at the waterline.
    for (let bank = 0; bank < 4; bank++) {
      const side = bank < 2 ? 1 : -1
      const lng = bank % 2 ? width / 2 - 0.08 : 5.92
      for (let i = 0; i < Math.round(lng * 3.1); i++) {
        const along = -lng + (2 * lng * i) / Math.round(lng * 3.1)
        const spread =
          0.48 +
          0.35 * Math.sin(along * 1.11 + bank) +
          0.33 * Math.sin(along * 2.9)
        const cluster = spread > 0.4 || Math.abs(along) > lng - 1.6
        const x = center + (bank % 2 ? along : side * (width / 2 - 0.06))
        const z = bank % 2 ? side * 5.96 : along
        const count = cluster ? 7 : 2
        for (let j = 0; j < count; j++) {
          const span = rand() * (cluster ? 1.06 : 0.45)
          const px = x + (bank % 2 ? (rand() - 0.5) * 0.8 : side * span)
          const pz =
            z +
            (bank % 2
              ? side * (span + (index > 0 && Math.abs(x) < 4 ? 0.39 : 0))
              : (rand() - 0.5) * 0.8)
          const r =
            (cluster ? 0.36 : 0.18) *
            (0.69 + rand() * 0.84) *
            (1.32 - 0.55 * span)
          const h = r * (0.48 + rand() * 0.83)
          const geo = new T.IcosahedronGeometry(1, 1)
          const pos = geo.attributes.position
          for (let v = 0; v < pos.count; v++) {
            const a = pos.getX(v),
              b = pos.getY(v),
              c = pos.getZ(v)
            const shape =
              1 +
              0.09 * Math.sin(a * 7 + b * 8 + c * 3 + along) +
              0.14 * Math.sin(c * 4 - b * 3)
            pos.setXYZ(
              v,
              a * shape,
              Math.sign(b) * Math.pow(Math.abs(b), 0.58) * shape,
              c * shape,
            )
          }
          geo.computeVertexNormals()
          const rock = add(
            geo,
            rockColors[Math.floor(rand() * rockColors.length)],
            px,
            -1.23 + rand() * 0.18,
            pz,
          )
          rock.scale.set(r * 1.16, h, r * 0.91)
          ocean.rock(px, pz, r * 0.93)
          rock.rotation.set(rand() * 0.35, rand() * 6.2, rand() * 0.28)
        }
        if (cluster && rand() < 0.79) {
          const cx = x + (bank % 2 ? 0 : side * 0.19),
            cz = z + (bank % 2 ? side * 0.18 : 0)
          const bushes = cascade(cx * 3 + cz, 0.8, 0.44, rand() < 0.17)
          bushes.position.set(cx, -0.69, cz)
          bushes.rotation.y = bank % 2 ? 0 : Math.PI / 2
          bushes.scale.setScalar(0.78 + rand() * 0.56)
          fixed.add(bushes)
          if (rand() < 0.7) rosette(cx, -0.59, cz, 0.4 + rand() * 0.48)
        }
      }
    }
    // Night lights are inset in the coping so the ball can cross freely.
    for (let i = 0; i < 9; i++) {
      const x = -7.28 + i * 1.82
      if (index === 0 || Math.abs(x) > 3.65) {
        box(x, -0.57, 6.035, 0.365, 0.13, 0.075, '#834e33')
        box(x, -0.573, 6.082, 0.27, 0.078, 0.024, '#fff2a1')
      }
    }
  }
  // Tall blue-green blades with coral tips: the one plant that pops a ball.
  function agave(x: number, y: number, z: number) {
    contact(x, y, z, 1.75)
    disk(x, y + 0.2, z, 0.5, 0.4, '#f7ecd6', undefined, 0.4)
    disk(x, y + 0.2, z, 0.482, 0.12, '#3b8f8c', undefined, 0.455)
    disk(x, y + 0.41, z, 0.44, 0.03, '#713e37')
    for (let i = 0; i < 22; i++) {
      const lean = 0.16 + 1.02 * (i / 22),
        length = 0.95 - 0.2 * (i / 22)
      const g = group(x, y + 0.4, z)
      g.rotation.set(0, i * 2.4, 0)
      const blade = group(0, 0, 0, g)
      blade.rotation.z = -lean
      const leafy = add(
        new T.ConeGeometry(0.085, length, 5),
        ['#5d9b8c', '#3f7f76', '#7fb3a0'][i % 3],
        0,
        length / 2,
        0,
        blade,
      )
      leafy.scale.z = 0.5
      add(
        new T.ConeGeometry(0.034, 0.17, 5),
        '#ff5a4a',
        0,
        length + 0.03,
        0,
        blade,
      )
    }
  }
  // A seaside balloon seller's cart. The balloons sway, the cart stays put.
  function balloonCart(x: number, y: number, z: number, sky: T.Group) {
    contact(x, y, z, 1.9)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      const panel = box(
        x + 0.43 * Math.sin(a),
        y + 0.43,
        z + 0.43 * Math.cos(a),
        0.232,
        0.5,
        0.05,
        i % 2 ? ivory : '#e2799a',
      )
      panel.rotation.y = a
    }
    disk(x, y + 0.7, z, 0.5, 0.06, brass)
    disk(x, y + 0.17, z, 0.47, 0.05, teak)
    for (const s of [-1, 1]) {
      const wheel = add(
        new T.TorusGeometry(0.17, 0.035, 8, 20),
        teak,
        x + s * 0.3,
        y + 0.18,
        z + 0.46,
      )
      wheel.scale.z = 1.2
      disk(x + s * 0.3, y + 0.18, z + 0.46, 0.045, 0.09, gold).rotation.x =
        Math.PI / 2
    }
    // The gas bottle.
    disk(x, y + 0.96, z, 0.13, 0.48, '#8fc7bd')
    add(new T.SphereGeometry(0.13, 14, 10), '#8fc7bd', x, y + 1.2, z)
    disk(x, y + 1.36, z, 0.035, 0.12, brass)
    const tints = ['#e2799a', '#ffd36b', '#8fc7bd', '#fff2da', '#b79ad0']
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        r = i ? 0.42 : 0,
        top = 2.35 + (i % 3) * 0.24
      const at: Point = [r * Math.sin(a), top, r * Math.cos(a)]
      rod([0, 1.38, 0], [at[0], top - 0.24, at[2]], 0.008, cream, sky)
      const m = add(
        new T.SphereGeometry(0.23, 18, 14),
        tints[i % tints.length],
        ...at,
        sky,
      )
      m.scale.y = 1.16
    }
    anim.push((t) => {
      sky.rotation.z = 0.045 * Math.sin(t * 1.3 + x)
      sky.rotation.x = 0.035 * Math.sin(t * 1.7 + z)
    })
  }
  const people = new Map<
    number,
    (t: number, startled: number, pace: number) => void
  >()
  const winds: ReturnType<typeof breeze>[] = []
  const devices = hole.obstacles.map((o, i) => {
    let [x, y, z] = o.pos,
      g = group(x, y, z, world)
    if (o.type === 'moving_raft') {
      // Continuous piping around the air mattress.
      for (let side of [-1, 1]) {
        for (let k = 0; k < 2; k++) {
          const length = k === 0 ? o.width : o.depth
          const edge = add(
            new T.CapsuleGeometry(0.048, length - 0.1, 4, 8),
            ivory,
            k === 0 ? 0 : side * (o.width / 2 - 0.045),
            -0.067,
            k === 0 ? side * (o.depth / 2 - 0.04) : 0,
            g,
          )
          if (k === 0) edge.rotation.z = Math.PI / 2
          else edge.rotation.x = Math.PI / 2
        }
      }
      for (let j = -2; j <= 2; j++)
        add(
          new RoundedBoxGeometry(o.width, 0.22, 0.32, 2, 0.1),
          j === -2 ? cream : red,
          0,
          -0.1,
          j * 0.308,
          g,
        )
      add(
        new RoundedBoxGeometry(0.49, 0.16, 1.39, 3, 0.078),
        '#ffb18a',
        -1,
        0.04,
        0,
        g,
      )
    }
    if (o.type === 'bouncing_parasol')
      return umbrella(x, y, z, o.radius, true, i === 3 ? gold : red)
    if (o.type === 'cabana_portal') {
      for (let j = -4; j <= 4; j++) {
        const c = j % 2 ? ivory : navy
        box(j * 0.24, 1, 0, 0.241, 2, 1.85, c, g)
        for (let s of [-1, 1])
          box(s * 0.57, 2.34, j * 0.24, 1.37, 0.11, 0.241, c, g).rotation.z =
            -s * 0.55
      }
      box(0, 0.84, 0.933, 1.18, 1.68, 0.04, '#111831', g)
      for (const side of [-1, 1]) {
        box(side * 0.615, 0.89, 0.98, 0.088, 1.78, 0.086, brass, g)
        box(side * 1.098, 1, 0, 0.05, 0.058, 1.89, teak, g)
        for (let i = 0; i < 5; i++)
          box(side * 1.106, 1.32, -0.61 + i * 0.3, 0.03, 1.24, 0.037, brass, g)
      }
      box(0, 1.76, 0.99, 1.32, 0.095, 0.1, brass, g)
      box(0, 0.08, 1.07, 1.33, 0.16, 0.34, teak, g)
      disk(0, 2.74, 0, 0.074, 0.29, gold, g)
      for (let j = -4; j <= 4; j++)
        box(j * 0.24, 1.96, 1.07, 0.241, 0.21, 0.16, j % 2 ? ivory : navy, g)
    }
    if (o.type === 'rotating_bridge') {
      box(0, -0.125, 0, o.width, 0.25, o.depth, cream, g)
      for (let j = -4; j <= 4; j++)
        box(0, 0.003, j * 0.75, 2.55, 0.01, 0.025, gold, g)
      disk(0, 0, 0, 0.55, 0.04, secondary, g)
    }
    if (o.type === 'floor_switch') {
      disk(x, 0.01, z, 0.65, 0.045, gold)
      ring(x, 0.04, z, 0.52, 0.034, cream)
      box(-4.3, 0.019, z, 1.85, 0.024, 0.044, gold)
    }
    if (o.type === 'wind_zone') {
      const wind = breeze(6.65, 7, o.force, {
        stroke: '#fff3da',
        petals: ['#ef6f8f', '#ffb84d'],
      })
      winds.push(wind)
      anim.push(wind.update)
      g.add(wind.group)
    }
    if (o.type === 'agave') agave(x, y, z)
    if (o.type === 'balloon_cart') balloonCart(x, y, z, g)
    if (o.type === 'guest')
      people.set(i, (o.swim ? swimmer : stroller)(add, g, o.look ?? 0))
    return g
  })
  if (!hole.winter) {
    // The promenade continues behind the playable deck and down to a public beach.
    box(-13.25, -0.77, 0, 10.48, 1.26, 38, '#e1aa78')
    box(-13.25, -0.18, 0, 10.55, 0.14, 38, cream)
    for (let j = -8; j <= 8; j++) {
      const z = 2.1 * j
      box(-11.8, -0.091, z, 7.63, 0.036, 2.088, j % 2 ? '#dec7a6' : '#ead5b6')
      box(-11.75, -0.044, z, 0.074, 0.022, 2.1, teak)
      if (j % 2 === 0 && Math.abs(j) < 7) {
        box(-10.68, 0.125, z, 1.04, 0.42, 1.15, '#c67b54')
        palm(-10.64, 0.34, z, 3.55 + 0.67 * Math.sin(j + 1))
        rosette(-10.59, 0.32, z, 0.78)
      }
    }
    // On tall screens the upper third looks inland, over a terraced citrus grove.
    for (let tier = 0; tier < 3; tier++) {
      const x = -19.6 - tier * 4.8,
        y = 2.3 + tier * 1.95
      box(x, y / 2 - 0.65, -14, 5.1, y + 1.3, 36, '#df9f71')
      box(x, y, -14, 5.21, 0.21, 36, cream)
      box(x, y + 0.12, -14, 4.87, 0.08, 35.8, '#929a54')
      for (let i = 0; i < 60; i++) {
        const z = 3 - i * 0.57,
          px = x - 1.6 + rand() * 3.4,
          tall = i % 7 === 1
        const size = 0.7 + rand() * 0.65
        const tree = add(
          new T.IcosahedronGeometry(1, 1),
          tall
            ? '#10483c'
            : ['#315940', '#588441', '#718731', '#255c45'][i % 4],
          px,
          y + 0.62 + (tall ? 1.12 : 0),
          z,
        )
        tree.scale.set(
          tall ? 0.53 : size,
          tall ? 2.45 : size + 0.24,
          tall ? 0.53 : size,
        )
        tree.rotation.y = rand() * 6.28
      }
    }
    for (const x of [-14, -9.6]) {
      box(x, 0.34, -25, 4.4, 3.3, 12, '#e1a377')
      box(x, 2.1, -25, 4.61, 0.3, 12.2, cream)
      for (let i = 0; i < 6; i++) {
        const z = -20 - i * 1.95
        box(x + 2.21, 0.74, z, 0.05, 1.96, 1.6, '#256072')
        box(x + 2.25, 0.74, z, 0.08, 1.96, 0.07, brass)
        const tree = add(
          new T.IcosahedronGeometry(1, 1),
          i % 2 ? '#437047' : '#61924e',
          x + 1,
          2.72,
          z,
        )
        tree.scale.set(0.84, 1.17, 0.92)
      }
      for (let i = -1; i <= 1; i++)
        arch(x + 1.29 * i, -1.16, -18.96, 0.93, 2.69, '#246364')
    }
    // An arcaded hotel and its planted sun terrace.
    box(-15.53, 1.15, 0, 4.7, 2.5, 31, '#ebac80')
    box(-15.48, 2.51, 0, 5.08, 0.22, 31.2, cream)
    for (let k = -7; k <= 7; k++) {
      const z = k * 2
      arch(-13.16, -0.08, z, 1.45, 2.12, '#315159', true)
      box(-13.108, 0.73, z, 0.08, 1.63, 0.05, brass)
      box(-13.1, 1.25, z, 0.08, 0.05, 1.48, brass)
      box(-13.1, 1.14, z + 0.92, 0.32, 2.5, 0.24, cream)
      if (k % 2 === 0) flowers(-12.93, 2.63, z, 1.6, 0.8, true)
      if (k % 3 === 0) pergola(-14.67, 2.62, z, 2.54, 3.79, 1.63)
    }
    railing(-13, 2.62, 0, 30, true)
    for (const z of [-8.7, 8.7]) {
      for (let i = 0; i < 7; i++)
        box(
          -7.875 + i * 0.251,
          -0.7 - i * 0.086,
          z,
          0.253,
          1.15 - i * 0.16,
          1.97,
          cream,
        )
    }
    for (const z of [11.4, 14.55, 17.7]) {
      lounge(-6.77, -1.23, z)
      umbrella(
        -7.44,
        -1.23,
        z,
        1.13,
        false,
        index === 1 ? '#e9853a' : '#178d86',
      )
    }
    for (const z of [-12.2, -16.2, -20.2]) {
      lounge(-5, -1.23, z)
      umbrella(-5.79, -1.23, z, 1.4, false, red)
      palm(-7.23, -1.23, z - 1.42, 3.75)
    }
    // Outlying shoals cast shadows below the breaking waves.
    for (const [x, z, r] of [
      [-4.9, 7.7, 0.74],
      [-3.4, 8.4, 0.51],
      [3, -12.1, 0.85],
      [4.2, -11.6, 0.51],
      [10.5, 10, 0.43],
      [11.3, 10.2, 0.26],
      [-1.9, -9.6, 1.15],
    ]) {
      for (let i = 0; i < 11; i++) {
        const radius = r * (1 - i * 0.072),
          a = i * 2.39
        const px = x + 0.18 * r * i * Math.cos(a),
          pz = z + 0.18 * r * i * Math.sin(a)
        const m = add(
          new T.IcosahedronGeometry(1, 1),
          rockColors[i % rockColors.length],
          px,
          -1.31,
          pz,
        )
        m.scale.set(radius * 1.24, radius * 0.81, radius)
        m.rotation.set(0.51, a, 0.12)
        ocean.rock(px, pz, radius)
      }
      if (r > 0.7) rosette(x, -1.31 + 0.71 * r, z, r * 0.77)
    }
    // Timber jetty, striped mooring posts and a varnished runabout.
    for (let i = 0; i < 29; i++) {
      box(
        right + 0.1 + i * 0.192,
        -0.65,
        -1.55,
        0.184,
        0.16,
        1.46,
        ['#c8864d', '#d3965e', '#ce8951'][i % 3],
      )
      if (i < 5)
        box(
          right + 0.1 + i * 0.192,
          -0.11 - i * 0.104,
          -1.55,
          0.196,
          1.08 - i * 0.2,
          1.36,
          cream,
        )
      if (i % 9 === 1)
        for (const s of [-1, 1]) {
          const x = right + 0.1 + i * 0.192,
            z = -1.55 + s * 0.73
          disk(x, -0.86, z, 0.095, 1.14, teak)
          disk(x, -0.31, z, 0.102, 0.091, ivory)
          disk(x, -0.22, z, 0.107, 0.089, navy)
          ocean.rock(x, z, 0.055)
        }
    }
    function runabout(x: number, z: number, yaw: number, paint: string) {
      const g = group(x, -1.24, z)
      g.rotation.y = yaw
      const hull = new T.Shape()
      hull.moveTo(-1.97, -0.65)
      hull.bezierCurveTo(-0.3, -0.88, 1.73, -0.67, 2.47, 0)
      hull.bezierCurveTo(1.73, 0.67, -0.3, 0.88, -1.97, 0.65)
      hull.lineTo(-1.97, -0.65)
      for (const [y, h, c, s] of [
        [0, 0.21, paint, 0.94],
        [0.21, 0.17, ivory, 1],
        [0.38, 0.025, '#ac552c', 0.97],
      ] as const) {
        const shape = new T.ExtrudeGeometry(hull, {
          depth: h,
          bevelSegments: 2,
          bevelThickness: 0.018,
          bevelSize: 0.034,
        })
        shape.rotateX(-Math.PI / 2)
        const m = add(shape, c, 0, y, 0, g)
        m.scale.set(s, 1, s)
      }
      for (const s of [-1, 1]) {
        box(-1.34, 0.455, s * 0.263, 0.98, 0.12, 0.51, cream, g)
        box(-1.53, 0.54, s * 0.263, 0.14, 0.08, 0.51, paint, g)
        box(0.09, 0.54, s * 0.29, 0.49, 0.21, 0.46, ivory, g)
        box(-0.12, 0.66, s * 0.29, 0.11, 0.31, 0.46, paint, g)
        rod([0.77, 0.43, s * 0.54], [0.58, 0.81, s * 0.54], 0.029, cream, g)
        rod([0.58, 0.81, s * 0.54], [0.27, 0.41, s * 0.57], 0.024, cream, g)
      }
      box(0.08, 0.427, 0, 1.26, 0.05, 1.17, '#5c3223', g)
      box(0.673, 0.62, 0, 0.03, 0.44, 1.03, '#699fa3', g).rotation.z = 0.46
      box(0.58, 0.82, 0, 0.047, 0.05, 1.14, cream, g)
      box(1.49, 0.452, 0, 1.55, 0.028, 0.044, cream, g)
      rod([-1.85, 0.44, 0], [-1.93, 1.08, 0], 0.021, brass, g)
      box(-2.11, 0.96, 0, 0.38, 0.23, 0.026, red, g)
      for (let i = -3; i <= 3; i++)
        ocean.rock(
          x + 0.55 * i * Math.cos(yaw),
          z - 0.55 * i * Math.sin(yaw),
          0.54 - 0.1 * Math.max(i, 0),
        )
    }
    runabout(right + 3.62, -3.22, 0, '#1c6973')
    runabout(11.8, 14.2, -0.26, red)
  }
  const flag = group(...hole.cupPosition, world)
  disk(0, 0.015, 0, 0.42, 0.032, ink, flag)
  ring(0, 0.036, 0, 0.43, 0.037, ivory, flag)
  disk(0, 1.24, 0, 0.039, 2.46, navy, flag)
  disk(0, 2.49, 0, 0.065, 0.104, gold, flag)
  // The fabric is pinned to the pole and curls more at its free end.
  const cloth = new T.PlaneGeometry(1, 1, 16, 6)
  const pennant = add(cloth, red, 0, 2.08, 0, flag)
  const vertices = cloth.getAttribute('position')
  const uv = cloth.getAttribute('uv')
  anim.push((t) => {
    flag.rotation.y = 0.72 + 0.13 * Math.sin(t * 2.7)
    for (let i = 0; i < vertices.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i)
      vertices.setXYZ(
        i,
        1.32 * u,
        (v - 0.5) * 0.76 * (1 - u) + u * 0.056 * Math.sin(6 * u - t * 4),
        0.135 * u * Math.sin(8 * u - 4.1 * t + v * 0.45),
      )
    }
    vertices.needsUpdate = true
    cloth.computeVertexNormals()
  })
  // Batch all stationary geometry into a single draw.
  const pieces: T.BufferGeometry[] = []
  fixed.updateMatrixWorld(true)
  fixed.traverse((m) => {
    if (!(m instanceof T.Mesh)) return
    let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    geo.applyMatrix4(m.matrixWorld)
    geo.deleteAttribute('uv')
    const colors = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3)
      m.material.color.toArray(colors, i)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    pieces.push(geo)
  })
  world.remove(fixed)
  const architecture = mergeGeometries(pieces)
  const occlusion = bakeOcclusion(renderer, architecture, camera.position)
  const batch = new T.Mesh(architecture, occlusion.finish)
  batch.receiveShadow = batch.castShadow = true
  world.add(batch)
  // Basins at the same elevation share a single planar reflection.
  const mirrors = new Map<
    number,
    ReturnType<(typeof pools)[number]['capture']>
  >()
  hole.blocks
    .filter(([kind]) => kind === 'water')
    .forEach(([, , y], i) => {
      mirrors.set(y, pools[i].capture(renderer, batch, mirrors.get(y)))
    })
  const balls = new Map<Ball, ReturnType<typeof makeBall>>(),
    dots: T.Mesh[] = []
  for (let i = 0; i < 80; i++) {
    const m = add(
      new T.SphereGeometry(0.068, 8, 6),
      ivory,
      0,
      0,
      0,
      world,
      true,
    )
    const shade = new T.Mesh(new T.CircleGeometry(0.085, 12), mat(navy, true))
    shade.position.copy(camera.position).normalize().multiplyScalar(-0.029)
    m.add(shade)
    shade.quaternion.copy(camera.quaternion)
    dots.push(m)
  }

  function makeBall(b: Ball) {
    const g = group(0, 0, 0, world)
    const beach = b.kind === 'beach',
      brassBall = b.kind === 'brass'
    const cloth = document.createElement('canvas')
    cloth.width = 512
    cloth.height = 256
    const ctx = cloth.getContext('2d')!
    const ink = stripes[b.owner]
    ctx.fillStyle = b.jack ? gold : ink
    ctx.fillRect(0, 0, 512, 256)
    if (b.kind === 'snow') {
      ctx.fillStyle = '#f6fbff'
      ctx.fillRect(0, 0, 512, 256)
      ctx.fillStyle = '#ccdef4'
      for (let j = 0; j < 620; j++)
        ctx.fillRect(
          (j * 91.3) % 512,
          (j * j * 17.67) % 256,
          3 + (j % 5),
          3 + (j % 4),
        )
      ctx.fillStyle = ink
      // Polar rings keep the player colour readable as the knitted band rolls out of sight.
      for (const y of [26, 220]) ctx.fillRect(0, y, 512, 10)
      ctx.fillRect(0, 105, 512, 46)
      for (const y of [94, 157]) ctx.fillRect(0, y, 512, 5)
      ctx.fillStyle = 'white'
      for (let x = 0; x < 512; x += 32) {
        ctx.save()
        ctx.translate(x, 128)
        ctx.rotate(Math.PI / 4)
        ctx.fillRect(-8, -8, 16, 16)
        ctx.restore()
      }
    } else if (beach) {
      // Eight welded gores meet under a circular valve patch at each pole.
      const [base, a, bold] = [
        ['#146dc4', '#ff4326', '#ffbc17'],
        ['#ff4a26', '#f77c88', '#ed3816'],
        ['#ee9811', '#84402a', '#ffbd19'],
        ['#009a89', '#17516a', '#24c69a'],
      ][b.owner]
      const colors = [base, ivory, a, ivory, base, ivory, bold, ivory]
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = colors[i]
        ctx.fillRect(i * 64, 0, 64, 256)
        ctx.fillStyle = 'rgba(62,34,40,.21)'
        ctx.fillRect(i * 64, 0, 1.8, 256)
      }
      for (const y of [0, 256]) {
        ctx.fillStyle = ivory
        ctx.fillRect(0, y - 18, 512, 36)
        ctx.fillStyle = ink
        ctx.fillRect(0, y - 13, 512, 26)
      }
    } else if (brassBall) {
      const goldwash = ctx.createLinearGradient(0, 0, 0, 256)
      for (const [f, c] of [
        [0, '#985124'],
        [0.24, '#ffe7a2'],
        [0.55, '#d58422'],
        [0.78, '#ffd680'],
        [1, '#9b5713'],
      ] as const)
        goldwash.addColorStop(f, c)
      ctx.fillStyle = goldwash
      ctx.fillRect(0, 0, 512, 256)
      ctx.fillStyle = ink
      for (const y of [86, 106, 146, 166]) ctx.fillRect(0, y - 5, 512, 10)
      ctx.fillRect(0, 117, 512, 22)
    } else if (!b.jack) {
      ctx.fillStyle = b.owner === 2 ? '#272538' : ivory
      ctx.fillRect(0, 94, 512, 68)
    }
    const textile = new T.CanvasTexture(cloth)
    textile.colorSpace = T.SRGBColorSpace
    const geo = new T.SphereGeometry(b.radius, 64, 40)
    if (beach) {
      const { position, uv } = geo.attributes
      for (let i = 0; i < position.count; i++) {
        const bulge =
          1 -
          0.033 *
            Math.sin(Math.PI * uv.getY(i)) ** 2 *
            Math.cos(8 * Math.PI * uv.getX(i)) ** 8
        position.setXYZ(
          i,
          position.getX(i) * bulge,
          position.getY(i) * bulge,
          position.getZ(i) * bulge,
        )
      }
      geo.computeVertexNormals()
    }
    const sphere = new T.Mesh(
      geo,
      beach || brassBall
        ? new T.MeshPhongMaterial({
            map: textile,
            specular: brassBall ? '#fff0c1' : '#fff3d4',
            shininess: brassBall ? 42 : 66,
            emissive: beach ? '#170f09' : '#241500',
          })
        : new T.MeshToonMaterial({ map: textile, gradientMap: ramp }),
    )
    if (b.kind === 'snow') sphere.rotation.set(-0.37, 0.17, 0.38)
    else sphere.rotation.set(0.49, -0.41, -0.26)
    sphere.castShadow = true
    g.add(sphere)
    const previous = new T.Vector3(b.x, b.y, b.z)
    const ripple = ring(0, 0, 0, 0.47, 0.017, ivory, world)
    ripple.material = mat(ivory, true)
    ripple.castShadow = false
    ripple.renderOrder = 2
    // Keep this contact cue independent of sun angle. Higher hops feather
    // the edge while retaining enough contrast over cobalt water.
    const shadow = new T.Mesh(
      new T.PlaneGeometry(b.radius * 2.7, b.radius * 2.7),
      new T.ShaderMaterial({
        depthWrite: false,
        transparent: true,
        uniforms: {
          altitude: { value: 0 },
          ink: { value: new T.Color(index === 2 ? '#140e38' : '#102744') },
        },
        vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 vUv;uniform float altitude;uniform vec3 ink;
      void main(){
        float d=length(vUv*2.-1.);
        float edge=min(.85,.08+.29*altitude);
        gl_FragColor=vec4(ink,(1.-smoothstep(1.-edge,1.,d))*.78/(1.+.27*altitude));
        #include <colorspace_fragment>
      }`,
      }),
    )
    shadow.rotation.x = -Math.PI / 2
    world.add(shadow)
    const tube = ring(0, 0, 0, b.radius + 0.09, 0.09, red, world),
      halo = ring(0, 0, 0, b.radius + 0.2, 0.031, ivory, world)
    halo.material = mat(
      b.jack ? gold : b.kind === 'snow' ? stripes[b.owner] : ivory,
      true,
    )
    // The skin as it is when full, so a soft ball can be drawn from it.
    const rest = geo.attributes.position.array.slice() as Float32Array
    return {
      g,
      shadow,
      tube,
      halo,
      sphere,
      previous,
      ripple,
      turn: 0,
      rest,
      soft: 0,
    }
  }
  // Bends the skin of a soft beach ball: a flat patch underneath, a sagging
  // top and creases along the seams. The creases belong to the skin and turn
  // with it, the patch and the sag stay where gravity puts them.
  const turned = new T.Quaternion(),
    point = new T.Vector3()
  function softSkin(
    part: ReturnType<typeof makeBall>,
    air: number,
    soft: number,
  ) {
    const { sphere, rest } = part,
      position = sphere.geometry.attributes.position,
      radius = sphere.geometry.parameters.radius
    turned.copy(sphere.quaternion)
    for (let i = 0; i < position.count; i++) {
      point.set(rest[3 * i], rest[3 * i + 1], rest[3 * i + 2])
      const reach = point.length() / radius
      point.normalize()
      // Seams sit every 45 degrees round the axis of the skin.
      const fold = Math.cos(8 * Math.atan2(point.z, point.x))
      point.applyQuaternion(turned)
      const out = deform(soft > 0 ? air : 1, point, fold, reach)
      point
        .set(out.x, out.y, out.z)
        .applyQuaternion(turned.clone().invert())
        .multiplyScalar(radius)
      position.setXYZ(i, point.x, point.y, point.z)
    }
    position.needsUpdate = true
    sphere.geometry.computeVertexNormals()
  }
  let drawn = 0
  let framing: Frame
  let menu = true
  function applyFrame(f: Frame) {
    framing = f
    const halfW = innerWidth / (2 * f.scale),
      halfH = innerHeight / (2 * f.scale)
    Object.assign(camera, {
      left: f.x - halfW,
      right: f.x + halfW,
      top: -f.y + halfH,
      bottom: -f.y - halfH,
    })
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function frame(showMenu: boolean) {
    menu = showMenu
    const w = innerWidth,
      h = innerHeight,
      portrait = w <= h
    const light = ['255,239,183', '255,255,231', '255,181,86'][index]
    document.body.style.setProperty(
      '--sunwash',
      `radial-gradient(ellipse 42% 52% at ${menu && !portrait ? 57 : 29}% 3%, rgba(${light},.25),transparent 90%)`,
    )
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 2, Math.sqrt(2950000 / (w * h))),
    )
    renderer.setSize(w, h, false)
    if (menu) {
      // A closer cover illustration. The club, striped awning and tee anchor the poster.
      const scale = Math.min(
        w / (portrait ? 15.6 : 23.9),
        h / (portrait ? 30 : 14.5),
      )
      applyFrame({
        x: (portrait ? -1.85 : -0.57) - (w * (portrait ? 0 : 0.149)) / scale,
        y: 0.3 + (h * (portrait ? 0.135 : 0.04)) / scale,
        scale,
      })
    } else applyFrame(overview(hole, w, h))
  }
  function track(
    targets: Ball[],
    goal: number[],
    dt: number,
    wide: boolean,
    locked: boolean,
  ) {
    if (menu || locked) return
    if (wide) applyFrame(overview(hole, innerWidth, innerHeight))
    else
      applyFrame(
        follow(hole, innerWidth, innerHeight, targets, goal, framing, dt),
      )
  }
  function screen(b: { x: number; y: number; z: number }) {
    const v = new T.Vector3(b.x, b.y, b.z).project(camera)
    return [((1 + v.x) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2]
  }
  const effects: {
    m: T.Mesh
    start: number
    name: string
    i: number
    y: number
  }[] = []
  function effect(name: string, b: Ball) {
    const celebration = name === 'cup' || name === 'portal' || name === 'helium'
    for (
      let i = 0;
      i <
      (celebration
        ? name !== 'cup'
          ? 12
          : 35
        : name === 'water' || name === 'splash' || name === 'flat'
          ? 3
          : 1);
      i++
    ) {
      const m = celebration
        ? add(
            new T.TetrahedronGeometry(0.096),
            (name === 'helium'
              ? ['#e2799a', '#ffd36b', '#8fc7bd']
              : [gold, red, navy])[i % 3],
            b.x,
            b.y,
            b.z,
            world,
          )
        : ring(b.x, Math.max(-0.18, b.y - 0.15), b.z, 1, 0.024, ivory, world)
      if (!celebration) {
        m.material = mat(
          name === 'anchor' ? gold : name === 'float' ? red : ivory,
          true,
        )
        m.castShadow = false
        if (name === 'water' || name === 'splash') m.position.y = -0.17
      }
      effects.push({
        m,
        start: performance.now() + (!celebration ? 70 * i : 0),
        name,
        i,
        y: b.y,
      })
    }
  }
  function draw(sim: Toy, path: Point[], active: Ball[], intro = 0) {
    const t = sim.time
    anim.forEach((fn) => fn(t))
    world.scale.y = 1 - intro * 0.18
    sun.position.x = hole.sunDirection[0] + intro * 6
    flag.visible = !sim.balls.some((b) => b.jack)
    devices.forEach((g, i) => {
      let o = sim.obs[i]
      g.position.x = o.pos[0]
      if (o.type === 'guest') {
        const way = o.way ?? 1,
          [fx, , fz] = o.from ?? o.pos
        g.position.set(...o.pos)
        // Turn on the spot in about a third of a second.
        const face = Math.atan2(way * (o.to[0] - fx), way * (o.to[1] - fz))
        const turn = Math.atan2(
          Math.sin(face - g.rotation.y),
          Math.cos(face - g.rotation.y),
        )
        g.rotation.y += turn * Math.min(1, Math.max(0, t - drawn) * 9)
        const hit = Math.max(0, (o.hit ?? 0) - t) / 0.6
        people.get(i)!(t, Math.sin(Math.min(1, hit) * Math.PI), 1)
        return
      }
      if (o.type === 'agave' || o.type === 'balloon_cart') return
      if (o.type === 'moving_raft') {
        g.position.y = o.pos[1] + 0.022 * Math.sin(t * 1.9)
        g.rotation.x = 0.018 * Math.sin(t * 1.5)
        g.rotation.z = 0.014 * Math.sin(t * 1.9 + 1)
      }
      g.rotation.y = o.angle || 0
      g.scale.y = (o.hit ?? 0) > t ? 0.88 : 1
    })
    drawn = t
    const wakes: Wake[] = []
    for (const o of sim.obs) {
      const [x, , z] = o.pos
      if (o.type === 'moving_raft')
        wakes.push({
          x,
          z,
          vx: raftSpeed(t),
          vz: 0,
          w: o.width / 2,
          d: o.depth / 2,
        })
      if (o.type === 'guest' && o.swim) {
        const [fx, , fz] = o.from ?? o.pos
        const dx = o.to[0] - fx,
          dz = o.to[1] - fz,
          v = ((o.way ?? 1) * o.speed) / Math.hypot(dx, dz)
        wakes.push({ x, z, vx: v * dx, vz: v * dz, w: 0.42, d: 0.14 })
      }
    }
    for (const b of sim.balls)
      if (b.afloat && !b.out && Math.hypot(b.vx, b.vz) > 0.1)
        wakes.push({ x: b.x, z: b.z, vx: b.vx, vz: b.vz, w: 0.2, d: 0.2 })
    pools.forEach((p) => p.stir(wakes))
    for (const [b, part] of balls)
      if (!sim.balls.includes(b)) {
        for (const m of [
          part.g,
          part.halo,
          part.tube,
          part.shadow,
          part.ripple,
        ]) {
          world.remove(m)
          m.traverse((obj) => {
            if (obj instanceof T.Mesh) obj.geometry.dispose()
          })
        }
        part.sphere.material.map?.dispose()
        part.sphere.material.dispose()
        part.shadow.material.dispose()
        balls.delete(b)
      }
    for (const b of sim.balls) {
      if (!balls.has(b)) balls.set(b, makeBall(b))
      const part = balls.get(b)!
      let { g, shadow, halo, tube, sphere, previous, ripple } = part
      g.visible = shadow.visible = !b.out
      g.position.set(b.x, b.y, b.z)
      const initial = sphere.geometry.parameters.radius
      const scale = b.radius / initial
      sphere.scale.setScalar(scale)
      const dx = b.x - previous.x,
        dz = b.z - previous.z
      const travelled = Math.hypot(dx, dz)
      if (travelled > 0.0001 && travelled < 5) {
        const turn = roll(dx, dz, b.radius, b.afloat)
        sphere.rotateOnWorldAxis(new T.Vector3(turn.x, 0, turn.z), turn.angle)
        part.turn += turn.angle
      }
      previous.copy(g.position)
      g.rotation.x = b.afloat ? 0.095 * Math.sin(2.4 * t) : 0
      if (b.afloat) g.position.y += 0.045 * Math.sin(4.5 * t + b.owner)
      // A punctured ball keeps its width and sags onto the spot it stands on.
      // The squash stays upright while the skin turns inside it.
      const { wide, tall } = shape(b.air, part.turn)
      g.scale.set(wide, tall, wide)
      g.position.y -= b.radius * (1 - tall * (1 - patch(b.air)))
      if (b.kind === 'beach') {
        const soft = slack(b.air)
        // Only redraw the skin when the air or the turn has changed it.
        if (soft > 0 || part.soft > 0) softSkin(part, b.air, soft)
        part.soft = soft
      }
      if (b.fill === 'helium') {
        g.scale.multiplyScalar(1.14)
        g.position.y += 0.1 + 0.05 * Math.sin(3 * t + b.owner)
      }
      ripple.visible = b.afloat && !b.out
      if (ripple.visible) {
        ripple.position.set(b.x, sim.floor(b).y + 0.019, b.z)
        ripple.scale.setScalar(1.02 + 0.13 * Math.cos(t * 4.5 + b.owner))
      }
      const ground = sim.shadowHeight(b),
        h = Math.max(0, b.y - ground - b.radius)
      shadow.position.set(b.x, ground + 0.043, b.z)
      shadow.scale.setScalar((scale * wide) / (1 + h * 0.18))
      shadow.material.uniforms.altitude.value =
        h + (b.afloat ? 2.9 : b.kind === 'beach' ? 0.65 : 0)
      tube.visible = b.float > 0 && !b.out
      tube.position.copy(g.position)
      halo.visible = !b.out && (active.includes(b) || b.jack)
      halo.position.set(b.x, ground + 0.051, b.z)
      halo.scale.setScalar(
        ((b.radius + 0.2) / (initial + 0.2)) * (1.14 + 0.09 * Math.sin(4 * t)),
      )
    }
    dots.forEach((d, i) => {
      d.visible = !!path[i]
      if (d.visible) d.position.set(...path[i])
    })
    for (let j = effects.length - 1; j >= 0; j--) {
      let { m, start, name, i, y } = effects[j],
        u = (performance.now() - start) / 570
      m.visible = u > 0
      if (u >= 1) {
        world.remove(m)
        m.geometry.dispose()
        effects.splice(j, 1)
        continue
      }
      if (name === 'cup' || name === 'portal' || name === 'helium') {
        m.position.x += Math.cos(i * 4) * 0.03
        m.position.z += Math.sin(i * 4) * 0.03
        m.position.y = y + (name === 'cup' ? 9 : 4) * u * (1 - u)
        m.rotation.z = i + u * 12
      } else m.scale.setScalar(0.2 + u * (name === 'pop' ? 2.4 : 1))
    }
    renderer.render(scene, camera)
  }
  return {
    draw,
    frame,
    track,
    screen,
    effect,
    dispose() {
      scene.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose()
      })
      pools.forEach((basin) => basin.dispose())
      contactMat.dispose()
      alpineScene?.dispose()
      ocean.dispose()
      occlusion.dispose()
      palmMat.dispose()
      winds.forEach((w) => w.dispose())
      batch.material.dispose()
      balls.forEach((o) => {
        o.shadow.material.dispose()
        o.sphere.material.map?.dispose()
        o.sphere.material.dispose()
      })
      sun.shadow.dispose()
    },
  }
}
