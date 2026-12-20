import * as T from 'three'
import type { Hole, Point } from './course.ts'

// Stationary geometry joins the same vertex-color batch as the summer resort.
export function alpine(hole: Hole, fixed: T.Group, world: T.Group) {
  let seed = 365
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const snow = '#f9fcff',
    frost = '#cedff6',
    fir = '#144c52',
    red = '#d5322b',
    wood = '#8b422c',
    pine = '#583133',
    glass = '#214460',
    brass = '#ffb243',
    window = '#ffce6b'
  const palette = new Map<string, T.MeshBasicMaterial>()
  function add(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    c: string,
    p = fixed,
  ) {
    if (!palette.has(c)) palette.set(c, new T.MeshBasicMaterial({ color: c }))
    const m = new T.Mesh(g, palette.get(c)!)
    p.add(m)
    m.position.set(x, y, z)
    return m
  }
  function group(x: number, y: number, z: number, p = fixed) {
    const g = new T.Group()
    p.add(g)
    g.position.set(x, y, z)
    return g
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    p = fixed,
  ) {
    return add(new T.BoxGeometry(w, h, d), x, y, z, c, p)
  }
  function mound(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    p = fixed,
  ) {
    const m = add(new T.IcosahedronGeometry(1, 1), x, y, z, c, p)
    m.scale.set(w, h, d)
    return m
  }
  function line(a: Point, b: Point, r: number, c: string, p = fixed) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const m = add(
      new T.CylinderGeometry(r, r, start.distanceTo(end), 7),
      ...start.clone().lerp(end, 0.5).toArray(),
      c,
      p,
    )
    m.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.sub(start).normalize(),
    )
  }
  function circle(
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
    c: string,
    p = fixed,
  ) {
    add(new T.RingGeometry(r - t, r, 48), x, y, z, c, p).rotation.x =
      -Math.PI / 2
  }
  function tree(x: number, z: number, h: number, y = -0.82) {
    const g = group(x, y, z)
    g.scale.setScalar(h)
    g.rotation.y = rand() * 6.28
    box(0, 0.15, 0, 0.063, 0.3, 0.063, pine, g)
    for (let i = 0; i < 4; i++) {
      const radius = 0.273 - i * 0.043
      const base = 0.13 + i * 0.164
      for (const cap of [false, true]) {
        const cone = new T.CylinderGeometry(
          0.008,
          radius * (cap ? 0.92 : 1),
          0.406,
          14,
          1,
        )
        const pts = cone.attributes.position
        for (let v = 0; v < pts.count; v++) {
          const a = Math.atan2(pts.getX(v), pts.getZ(v))
          if (pts.getY(v) < 0)
            pts.setY(
              v,
              pts.getY(v) +
                0.028 * Math.cos(7 * a) +
                0.014 * Math.sin(3 * a + i),
            )
        }
        cone.computeVertexNormals()
        const m = add(
          cone,
          0,
          base + 0.202 + (cap ? 0.062 : 0),
          0,
          cap ? (i % 2 ? snow : '#dae8fa') : i % 2 ? fir : '#276663',
          g,
        )
        m.rotation.y = i * 1.17
      }
    }
  }
  function lodge(x: number, y: number, z: number) {
    const g = group(x, y, z)
    box(0, 1.42, 0, 4, 2.84, 5.88, wood, g)
    for (let i = 0; i < 16; i++) {
      box(0, i * 0.177 + 0.08, 2.945, 4, 0.024, 0.024, pine, g)
      box(2.004, i * 0.177 + 0.08, 0, 0.024, 0.024, 5.9, pine, g)
    }
    for (let i = 0; i < 3; i++) {
      const w = 2.92 - i * 0.95
      box(0, 3.04 + i * 0.33, 0, w, 0.36, 5.86, wood, g)
    }
    for (const s of [-1, 1]) {
      const roof = group(0, 0, 0, g)
      box(s * 1.22, 3.22, 0, 3.04, 0.18, 6.85, pine, roof).rotation.z =
        -s * 0.63
      box(s * 1.22, 3.392, 0, 3.04, 0.24, 6.94, snow, roof).rotation.z =
        -s * 0.63
      box(s * 1.44, 1.5, 2.98, 0.83, 1.4, 0.09, window, g)
      for (let j = -1; j < 2; j++)
        box(s * 1.44 + j * 0.41, 1.5, 3.05, 0.043, 1.5, 0.04, pine, g)
      box(s * 1.44, 1.55, 3.06, 0.87, 0.047, 0.045, pine, g)
      box(s * 1.44, 0.78, 3.08, 0.96, 0.095, 0.24, snow, g)
      box(s * 0.87, 1.08, 3.02, 0.16, 2.16, 0.19, '#552921', g)
      for (let j = 0; j < 4; j++)
        box(s * 1.3, 1.5 + j * 0.35, 2.89, 1.06, 0.1, 0.07, brass, g)
    }
    box(0.94, 3.87, -1.64, 0.58, 1.84, 0.7, '#a04d3c', g)
    box(0.94, 4.81, -1.64, 0.75, 0.19, 0.85, snow, g)
    box(0, 1, 2.981, 1.49, 2, 0.084, red, g)
    box(0, 1.47, 3.04, 1.04, 0.65, 0.065, window, g)
    box(0, 1.47, 3.08, 0.05, 0.65, 0.05, pine, g)
    box(0.48, 0.83, 3.07, 0.13, 0.13, 0.09, brass, g)
    for (let i = -6; i <= 6; i++) {
      box(
        i * 0.135,
        2.17,
        3.29,
        0.138,
        0.071,
        0.86,
        i % 2 ? snow : red,
        g,
      ).rotation.x = 0.23
      box(i * 0.135, 2.01, 3.7, 0.138, 0.16, 0.062, i % 2 ? snow : red, g)
    }
    for (let i = 0; i < 5; i++) {
      const z = 2.25 - i * 1.12
      box(2.028, 1.31, z, 0.07, 1.57, 0.82, glass, g)
      box(2.083, 1.31, z, 0.05, 1.36, 0.72, i % 3 === 0 ? '#fa8e41' : window, g)
      box(2.122, 1.31, z, 0.054, 1.52, 0.04, pine, g)
      box(2.122, 1.43, z, 0.054, 0.04, 0.84, pine, g)
      box(2.12, 0.52, z, 0.29, 0.12, 1, snow, g)
    }
    for (let i = -9; i <= 9; i++) {
      const z = i * 0.318
      const y = 2.32 + 0.115 * Math.sin(z * 2.9)
      mound(2.47, y, z, 0.063, 0.092, 0.063, i % 3 ? window : red, g)
      if (i < 9)
        line(
          [2.47, y + 0.08, z],
          [2.47, 2.4 + 0.115 * Math.sin((z + 0.318) * 2.9), z + 0.318],
          0.014,
          pine,
          g,
        )
    }
    for (const s of [-1, 1]) {
      const ski = group(-1.48 + s * 0.144, 0, 3.25, g)
      ski.rotation.z = 0.27
      ski.rotation.x = -0.14
      box(0, 0.92, 0, 0.14, 1.85, 0.065, s < 0 ? red : fir, ski)
      box(0, 1.58, 0, 0.143, 0.117, 0.069, snow, ski)
      box(0, 0.61, 0.04, 0.12, 0.34, 0.12, glass, ski)
    }
  }
  function snowman(x: number, y: number, z: number) {
    const g = group(x, y, z)
    g.rotation.y = 0.62
    mound(0, 0.4, 0, 0.52, 0.52, 0.52, snow, g)
    mound(0, 1.05, 0, 0.369, 0.363, 0.369, snow, g)
    for (let i = 0; i < 3; i++)
      mound(0, 0.27 + i * 0.15, 0.49, 0.038, 0.038, 0.044, glass, g)
    for (const s of [-1, 1]) {
      mound(s * 0.135, 1.123, 0.326, 0.042, 0.043, 0.046, glass, g)
      line([s * 0.31, 0.53, 0], [s * 0.86, 0.97, 0], 0.029, pine, g)
    }
    add(
      new T.ConeGeometry(0.075, 0.32, 9),
      0,
      1.03,
      0.47,
      '#f97521',
      g,
    ).rotation.x = Math.PI / 2
    add(new T.CylinderGeometry(0.382, 0.394, 0.139, 20), 0, 0.821, 0, red, g)
    box(0.203, 0.609, 0.43, 0.155, 0.52, 0.063, red, g).rotation.z = 0.15
    add(new T.CylinderGeometry(0.271, 0.376, 0.218, 16), 0, 1.338, 0, red, g)
    mound(0, 1.498, 0, 0.117, 0.117, 0.117, snow, g)
  }
  // Banked snow frames the ice. Only the walled terrace is playable.
  box(0, -1.25, 0, 175, 0.83, 175, '#c8dff8')
  box(4, -0.54, 0, 24, 1, 12, wood)
  box(4, -0.08, 0, 24, 0.16, 12, '#bed6ed')
  for (let i = 0; i < 140; i++) {
    const x = rand() * 42 - 17,
      z = rand() * 38 - 18
    if (x > -10 && x < 18 && z > -8 && z < 8) continue
    mound(
      x,
      -0.95,
      z,
      1 + rand() * 2.9,
      0.26 + rand() * 0.63,
      1.36 + rand() * 1.34,
      i % 2 ? frost : '#ddebf9',
    )
    if (i % 2 === 0 && Math.abs(z) > 8.3) tree(x, z, 1.8 + rand() * 3.8)
  }
  for (const [type, x, y, z] of hole.decor)
    if (type === 'chalet') lodge(x, y, z)
  for (const [x, z, h] of [
    [-8.8, 0.4, 4.6],
    [-9.2, 3.8, 3.6],
    [-3.4, -7.3, 5.1],
    [-1.4, -7.8, 3.7],
    [1.55, -6.8, 4.1],
    [10, -7.35, 5],
    [11.65, -7, 3.3],
    [15.2, -7, 4.45],
    [17.7, 1.3, 3.7],
    [-7.6, 7.8, 3.04],
    [4.3, 8.5, 2.8],
    [5.9, 8.9, 3.1],
    [16.8, 7.4, 4.3],
  ])
    tree(x, z, h)
  for (let i = 0; i < 60; i++) {
    const x = -8 + rand() * 24
    mound(
      x,
      -0.69,
      6.2 + rand() * 0.34,
      0.57 + rand(),
      0.28 + rand() * 0.47,
      0.55 + rand() * 0.6,
      snow,
    )
  }
  snowman(-7.23, 0, 1.6)
  snowman(15.1, 0, -5.17)
  snowman(1, -0.8, 7.59)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) {
      box(-7.5 + i, 0.114, s * 5.91, 0.996, 0.23, 0.17, i % 2 ? red : snow)
      if (i < 12)
        box(
          4 + s * 11.91,
          0.114,
          i - 5.5,
          0.17,
          0.23,
          0.996,
          i % 2 ? red : snow,
        )
    }
    box(4, 0.25, s * 5.91, 24, 0.052, 0.21, snow)
    box(4 + s * 11.91, 0.25, 0, 0.21, 0.052, 12, snow)
    for (let i = 0; i < 26; i++) {
      box(-7.6 + i * 0.92, -0.27, s * 6.04, 0.042, 0.5, 0.06, pine)
      mound(-7.6 + i * 0.92, -0.24, s * 6.1, 0.077, 0.077, 0.077, brass)
    }
  }
  for (const [type, x, y, z, w, d] of hole.blocks) {
    if (type === 'stone') continue
    if (type === 'powder') {
      box(x, y - 0.01, z, w, 0.02, d, '#f5faff')
      for (let j = 0; j < w * d * 3; j++) {
        const a = x + (rand() - 0.5) * (w - 0.29),
          b = z + (rand() - 0.5) * (d - 0.29)
        mound(
          a,
          y,
          b,
          0.05 + 0.18 * rand(),
          0.025 + rand() * 0.026,
          0.057 + rand() * 0.128,
          j % 3 ? snow : '#dcecfb',
        )
      }
      for (const sign of [-1, 1]) {
        const stamp = group(x + sign * w * 0.29, y + 0.017, z)
        for (let i = 0; i < 6; i++) {
          const arm = group(0, 0, 0, stamp)
          arm.rotation.y = (i * Math.PI) / 3
          box(0, 0, 0.255, 0.035, 0.01, 0.51, '#8eb6d9', arm)
          for (const s of [-1, 1])
            box(
              s * 0.071,
              0,
              0.356,
              0.025,
              0.011,
              0.197,
              '#8eb6d9',
              arm,
            ).rotation.y = s * 0.78
        }
      }
    }
    if (type === 'ice') {
      box(x, y - 0.01, z, w, 0.02, d, '#82c8dd')
      for (let j = 0; j < 87; j++) {
        const a = x + (rand() - 0.5) * (w - 1.6),
          b = z + (rand() - 0.5) * (d - 0.6)
        box(
          a,
          y + 0.005,
          b,
          0.15 + rand() * 1.49,
          0.005,
          0.009 + rand() * 0.029,
          j % 3 ? '#a1ddee' : '#6aaccc',
        ).rotation.y = 0.11 + (rand() - 0.5) * 0.49
      }
      for (const s of [-1, 1])
        box(x, y + 0.005, z + (s * d) / 2, w, 0.01, 0.039, snow)
    }
    if (type === 'heat') {
      const rows = Math.floor(d / 0.41)
      for (let i = 0; i < rows; i++) {
        box(
          x,
          y - 0.01,
          z - d / 2 + ((i + 0.5) * d) / rows,
          w,
          0.021,
          d / rows - 0.009,
          i % 2 ? '#e78754' : '#f7a868',
        )
      }
      for (const s of [-1, 1])
        box(x + s * (w / 2 - 0.07), y + 0.008, z, 0.086, 0.013, d, '#fff2b0')
      for (let j = -1; j <= 1; j++) {
        for (let k = 0; k < 11; k++) {
          const f = (t: number): Point => [
            x + j * 0.41 + 0.064 * Math.sin(0.63 * t),
            y + 0.025,
            z - 0.52 + t * 0.094,
          ]
          line(f(k), f(k + 1), 0.027, '#fff4bf')
        }
      }
    }
  }
  for (const [x, h, z, w, d] of hole.walls.slice(1)) {
    box(x, h / 2, z, w, h, d, fir)
    box(x, h, z, w + 0.077, 0.096, d + 0.072, snow)
    for (let j = 0; j < d / 0.4; j++) {
      box(
        x + w / 2,
        h * 0.54,
        z - d / 2 + 0.24 + j * 0.384,
        0.035,
        0.37,
        0.165,
        j % 2 ? brass : snow,
      ).rotation.x = -0.31
    }
    for (const s of [-1, 1]) {
      const end = z + s * (d / 2 - 0.19)
      line([x, 0.72, end], [x, 1.58, end], 0.036, red)
      box(x + 0.25, 1.428, end, 0.44, 0.27, 0.034, red)
      box(x + 0.18, 1.428, end, 0.068, 0.27, 0.04, snow)
    }
  }
  for (const [x, , z] of [hole.teePosition, hole.cupPosition]) {
    circle(x, 0.028, z, 0.93, 0.039, red)
    circle(x, 0.029, z, 0.827, 0.015, glass)
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      box(
        x + 0.714 * Math.sin(a),
        0.024,
        z + 0.714 * Math.cos(a),
        0.033,
        0.013,
        0.105,
        i % 2 ? red : glass,
      ).rotation.y = a
    }
  }
  // Soundless snowfall is rendered in one draw call. It does not enter the simulation.
  const flakes = new T.BufferGeometry()
  const points = new Float32Array(1800 * 3)
  for (let j = 0; j < points.length; j += 3) {
    points[j] = rand() * 46 - 17
    points[j + 1] = rand() * 15
    points[j + 2] = rand() * 42 - 21
  }
  flakes.setAttribute('position', new T.BufferAttribute(points, 3))
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float time;varying float alpha;
    void main(){vec3 v=position;float r=fract(v.x*503.29);
    v.y=mod(v.y-time*(.76+r*.84),15.)-.8;
    v.x+=.48*sin(v.y*.7+v.z)+.49*cos(time*.61+v.z);
    v.z+=.45*cos(time*.41+v.x);
    alpha=(.42+r*.47)*smoothstep(-.52,.8,v.y)*(1.-smoothstep(11.,14.,v.y));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
    gl_PointSize=1.6+r*3.1;}`,
    fragmentShader: `varying float alpha;void main(){gl_FragColor=vec4(1.,.985,.97,alpha*(1.-smoothstep(.19,.5,length(gl_PointCoord-.5))));}`,
  })
  const drift = new T.Points(flakes, material)
  drift.frustumCulled = false
  drift.renderOrder = 5
  world.add(drift)
  return {
    update: (t: number) => {
      material.uniforms.time.value = t
    },
    dispose: () => {
      flakes.dispose()
      material.dispose()
    },
  }
}
