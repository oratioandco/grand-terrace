import * as T from 'three'

// Wind as a travel poster would draw it: long tapered brush strokes that swell,
// curl over at the tip and fade, with a few petals carried along. One draw call
// each, moved entirely in the shader.
export function breeze(
  width: number,
  depth: number,
  force: [number, number],
  colors: { stroke: string; petals: string[] },
) {
  const group = new T.Group()
  group.rotation.y = Math.atan2(force[0], force[1])
  const time = { value: 0 }
  const strokes = 9,
    segments = 56
  const at: number[] = [],
    seed: number[] = [],
    index: number[] = []
  for (let i = 0; i < strokes; i++)
    for (let j = 0; j <= segments; j++) {
      const row = at.length / 3
      for (const side of [-1, 1]) {
        at.push(j / segments, side, i)
        seed.push(((i * 0.618) % 1) * 0.94 + 0.03, (i * 0.377) % 1)
      }
      if (j < segments)
        index.push(row, row + 1, row + 2, row + 1, row + 3, row + 2)
    }
  const ribbons = new T.BufferGeometry()
  ribbons.setAttribute('position', new T.Float32BufferAttribute(at, 3))
  ribbons.setAttribute('seed', new T.Float32BufferAttribute(seed, 2))
  ribbons.setIndex(index)
  const uniforms = {
    time,
    size: { value: new T.Vector2(width, depth) },
    ink: { value: new T.Color(colors.stroke) },
  }
  const stroke = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
      attribute vec2 seed;
      uniform float time;
      uniform vec2 size;
      varying float along;
      varying float life;
      varying float across;
      // The path runs downwind and ends in one loose curl.
      vec3 path(float s){
        float lane=(seed.x-.5)*size.x;
        float z=(s-.5)*size.y*.78+(seed.y-.5)*size.y*.3;
        float sway=.2*sin(z*1.15+seed.y*6.28+time*.5);
        vec3 p=vec3(lane+sway,.62+seed.y*.75+.1*sin(z*1.7+seed.x*9.),z);
        float curl=max(0.,s-.76)/.24;
        float turn=curl*5.1;
        float r=.36*(1.-.5*curl);
        float hand=seed.y>.5?1.:-1.;
        p.z+=(sin(turn)*r-curl*.24*size.y*.78);
        p.x+=hand*(1.-cos(turn))*r;
        return p;
      }
      void main(){
        float s=position.x;
        along=s;across=position.y;
        life=fract(time*(.19+.05*seed.y)+seed.x*3.7);
        vec3 p=path(s),q=path(s+.012);
        vec2 dir=normalize(q.xz-p.xz+vec2(1e-5));
        float swell=pow(sin(3.14159*clamp(s*.94+.04,0.,1.)),.7);
        p.xz+=vec2(-dir.y,dir.x)*position.y*.052*swell;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform vec3 ink;
      varying float along;
      varying float life;
      varying float across;
      void main(){
        // Each stroke is painted from its tail and lifts off the same way.
        float head=smoothstep(0.,.5,life)*1.15;
        float tail=smoothstep(.45,1.,life)*1.15;
        float drawn=smoothstep(head,head-.14,along)*smoothstep(tail-.02,tail+.16,along);
        float edge=1.-smoothstep(.55,1.,abs(across));
        gl_FragColor=vec4(ink,drawn*edge*.86);
        #include <colorspace_fragment>
      }`,
  })
  const sheet = new T.Mesh(ribbons, stroke)
  sheet.frustumCulled = false
  sheet.renderOrder = 4
  group.add(sheet)
  const leaf = new T.CircleGeometry(0.12, 6)
  leaf.scale(1, 0.55, 1)
  const petals = colors.petals.flatMap((color) => {
    const material = new T.MeshBasicMaterial({ color, side: T.DoubleSide })
    return [0, 1, 2, 3].map(() => {
      const m = new T.Mesh(leaf, material)
      group.add(m)
      return m
    })
  })
  return {
    group,
    update(t: number) {
      time.value = t
      petals.forEach((m, i) => {
        const u = (t * (0.2 + 0.03 * (i % 4)) + i * 0.381) % 1
        const lane = (((i * 0.618) % 1) - 0.5) * width
        m.position.set(
          lane + 0.45 * Math.sin(u * 9 + i),
          0.35 + 0.4 * Math.sin(u * 7 + i * 2) ** 2 + 0.3 * (i % 3),
          (u - 0.5) * depth,
        )
        m.rotation.set(t * 3 + i, t * 2.1 + i * 2, i)
        m.scale.setScalar(Math.min(1, 6 * u, 6 * (1 - u)))
      })
    },
    dispose() {
      stroke.dispose()
      for (const m of petals) (m.material as T.Material).dispose()
    },
  }
}
