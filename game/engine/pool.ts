import { noise, noiseGLSL } from './noise.ts'
import * as T from 'three'

// Orthographic reflection of the fixed architecture. The water animates
// continuously but the camera and architecture only need one reflection pass.
export function reflectArchitecture(
  renderer: T.WebGLRenderer,
  batch: T.Mesh,
  level: number,
) {
  const target = new T.WebGLRenderTarget(832, 640, {
    minFilter: T.LinearFilter,
  })
  const camera = new T.OrthographicCamera(-11, 18, 10, -13, 0.1, 110)
  camera.position.set(26, 2 * level - 29, 26)
  camera.lookAt(0, 2 * level, 0)
  camera.updateMatrixWorld()
  const transform = new T.Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  )
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.waterLevel = { value: level }
    shader.vertexShader =
      'varying float elevation;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n elevation=position.y;',
      )
    shader.fragmentShader =
      'varying float elevation; uniform float waterLevel;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n if(elevation < waterLevel) discard;',
      )
  }
  const scene = new T.Scene()
  scene.add(new T.Mesh(batch.geometry, material))
  const previous = renderer.getRenderTarget()
  renderer.setRenderTarget(target)
  renderer.render(scene, camera)
  renderer.setRenderTarget(previous)
  material.dispose()
  return { target, transform }
}

// Anything moving through the water: where it is, its velocity and half size.
export type Wake = {
  x: number
  z: number
  vx: number
  vz: number
  w: number
  d: number
}
const maxWakes = 3

export function pool(
  world: T.Group,
  index: number,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  water: string,
) {
  const time = { value: 0 }
  const colors = [
    ['#3bd3cf', '#b0f3e7', '#0297aa'],
    ['#4ac6e8', '#abf8fa', '#008fbd'],
    ['#244c83', '#6389a9', '#123068'],
  ][index]
  const bottom = -1.05
  // The tile joints are below the water line. The refracted pattern moves
  // slowly over the floor and risers, independently of the surface glints.
  const lining = new T.MeshLambertMaterial({ color: colors[0] })
  lining.onBeforeCompile = (shader) => {
    shader.uniforms.field = { value: noise }
    shader.uniforms.poolTime = time
    shader.uniforms.poolSize = { value: new T.Vector2(width, depth) }
    shader.uniforms.poolCenter = { value: new T.Vector2(x, z) }
    shader.vertexShader =
      'varying vec3 poolPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n poolPoint=(modelMatrix*vec4(position,1.)).xyz;',
      )
    shader.fragmentShader =
      noiseGLSL +
      'varying vec3 poolPoint; uniform vec2 poolSize,poolCenter;uniform float poolTime;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=poolPoint.xz-poolCenter;
      vec2 edge=poolSize*.5-abs(p);
      float t=poolTime*.62;
      vec2 drift=.035*vec2(sin(5.*p.y+t)+sin(3.*p.x-t),cos(5.*p.x+t)+cos(4.*p.y-t));
      drift+=.06*(fieldAt(p*4.+t*.4).gb-.5);
      vec2 grid=(p+drift)*2.;
      vec2 joint=abs(fract(grid+.5)-.5);
      vec2 grout=1.-smoothstep(vec2(.0),max(fwidth(grid),vec2(.02)),joint);
      float tile=fract(sin(dot(floor(grid),vec2(17.31,73.43)))*232.81);
      float ao=smoothstep(.0,.85,min(edge.x,edge.y));
      vec2 q=(p+drift)*6.;
      float waves=sin(q.x+t+cos(q.y*.81-t))+cos(q.y-t+sin(.7*q.x+t))+.36*sin(1.5*q.x+q.y-t);
      float ribbon=1.-smoothstep(.0,.3,abs(waves));
      vec2 ripples=fieldAt(p*2.7+drift*4.-t*.7).bg;
      ribbon*=.27+ripples.x;
      ribbon+=.63*(1.-smoothstep(.0,.12,abs(ripples.y-.46)));
      diffuseColor.rgb*=.72+.28*ao;
      diffuseColor.rgb*=.92+tile*.16;
      diffuseColor.rgb+=vec3(.25,.55,.63)*(.28*ribbon+.21*max(grout.x,grout.y));
    `,
      )
  }
  const stepMat = new T.MeshLambertMaterial({ color: colors[1] })
  const sideMat = new T.MeshLambertMaterial({ color: colors[2] })
  function block(
    px: number,
    top: number,
    pz: number,
    w: number,
    h: number,
    d: number,
    material: T.Material,
  ) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material)
    mesh.position.set(px, top - h / 2, pz)
    mesh.receiveShadow = true
    world.add(mesh)
  }
  block(x, bottom, z, width, 0.09, depth, lining)
  for (const s of [-1, 1]) {
    block(x + s * (width / 2 - 0.025), y, z, 0.05, y - bottom, depth, sideMat)
    block(x, y, z + s * (depth / 2 - 0.025), width, y - bottom, 0.05, sideMat)
  }
  for (let i = 0; i < 4; i++) {
    const length = 0.41 * (4 - i)
    block(
      x - width / 2 + 0.92,
      bottom + 0.17 * (i + 1),
      z - depth / 2 + length / 2,
      1.8,
      0.17,
      length,
      stepMat,
    )
  }
  const wakes = Array.from({ length: maxWakes }, () => new T.Vector4())
  const wakeSizes = Array.from({ length: maxWakes }, () => new T.Vector3())
  const uniforms = {
    wakes: { value: wakes },
    wakeSizes: { value: wakeSizes },
    field: { value: noise },
    seconds: time,
    tint: { value: new T.Color(water).lerp(new T.Color(colors[2]), 0.62) },
    glint: { value: new T.Color(index === 2 ? '#ffcd94' : '#fffdf4') },
    mirror: { value: null as T.Texture | null },
    projection: { value: new T.Matrix4() },
    extent: { value: new T.Vector2(width, depth) },
  }
  const surface = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec2 patchUV;
      varying vec2 mirrorUV;
      varying vec2 deck;
      uniform mat4 projection;
      void main(){
        patchUV=uv;
        vec4 pt=modelMatrix*vec4(position,1.);
        deck=pt.xz;
        mirrorUV=(projection*pt).xy*.5+.5;
        gl_Position=projectionMatrix*viewMatrix*pt;
      }`,
    fragmentShader:
      noiseGLSL +
      `
      varying vec2 patchUV;
      varying vec2 mirrorUV;
      uniform sampler2D mirror;
      uniform vec2 extent;
      uniform float seconds;
      uniform vec3 tint,glint;
      varying vec2 deck;
      uniform vec4 wakes[${maxWakes}];
      uniform vec3 wakeSizes[${maxWakes}];
      // Rings spread from the hull and trail behind it. x: height, y: crest.
      vec2 wake(vec4 body,vec3 size){
        vec2 d=deck-body.xy;
        float pace=length(body.zw);
        vec2 way=body.zw/max(pace,.001);
        float along=dot(d,way);
        vec2 q=abs(d)-size.xy;
        float hull=length(max(q,0.))+min(max(q.x,q.y),0.);
        float astern=smoothstep(.6,-1.,along/max(size.x,.3));
        float reach=mix(2.5,.9,astern*min(pace*1.6,1.));
        float power=(.3+min(pace,1.)*(.35+.75*astern))*size.z;
        float fall=exp(-max(hull,0.)*reach)*smoothstep(-.12,.03,hull);
        float bend=fieldAt(deck*1.6+seconds*.3).r*1.3;
        float ring=sin(hull*10.5-seconds*4.2+bend);
        float lap=1.-smoothstep(.0,.11+.03*ring,abs(hull-.04));
        return vec2(ring*fall,smoothstep(.45,.95,ring)*fall+.75*lap)*power;
      }
      void main(){
        vec2 p=patchUV*extent;
        float t=seconds*.73;
        vec2 q=vec2(p.x+p.y,p.x-p.y);
        vec2 swell=fieldAt(q*vec2(1.7,4.1)+vec2(.2,-.55)*t).rg;
        vec2 crest=fieldAt(q*vec2(3.7,10.)+swell*.85+vec2(.8,1.2)*t).ba;
        vec2 slope=swell*.65+crest*.35-.5;
        vec2 stir=vec2(0.);
        for(int i=0;i<${maxWakes};i++)
          if(wakeSizes[i].z>0.) stir+=wake(wakes[i],wakeSizes[i]);
        slope+=stir.x*.3;
        vec4 reflection=texture2D(mirror,mirrorUV+slope*vec2(.009,.041));
        float fresnel=clamp(.37+slope.y*.46,.2,.75);
        vec3 color=mix(tint,reflection.rgb,fresnel*reflection.a);
        float highlight=smoothstep(.34,.51,slope.y+.16*sin(q.y*13.+t+swell.x*5.));
        float wash=fractal(p*.49+vec2(t*.06,0.));
        color+=glint*(highlight*.81+.09*wash+.07*slope.x);
        color+=glint*min(stir.y,1.)*.72;
        vec2 edge=min(p,extent-p);
        float rim=1.-smoothstep(.0,.06,min(edge.x,edge.y));
        color+=glint*.35*rim;
        gl_FragColor=vec4(color,.32+.14*reflection.a+.44*highlight+.12*rim+.5*min(stir.y,1.));
        #include <colorspace_fragment>
      }`,
  })
  const sheet = new T.Mesh(new T.PlaneGeometry(width, depth), surface)
  sheet.rotation.x = -Math.PI / 2
  sheet.position.set(x, y, z)
  sheet.renderOrder = -2
  world.add(sheet)
  let reflection: ReturnType<typeof reflectArchitecture> | undefined
  return {
    capture(
      renderer: T.WebGLRenderer,
      batch: T.Mesh,
      shared?: ReturnType<typeof reflectArchitecture>,
    ) {
      if (!shared) reflection = reflectArchitecture(renderer, batch, y)
      const map = shared ?? reflection!
      uniforms.mirror.value = map.target.texture
      uniforms.projection.value.copy(map.transform)
      return map
    },
    update(t: number) {
      time.value = t
    },
    stir(bodies: Wake[]) {
      for (let i = 0; i < maxWakes; i++) {
        const b = bodies[i]
        wakeSizes[i].set(b?.w ?? 0, b?.d ?? 0, b ? 1 : 0)
        if (b) wakes[i].set(b.x, b.z, b.vx, b.vz)
      }
    },
    dispose() {
      reflection?.target.dispose()
      for (const m of [surface, lining, sideMat, stepMat]) m.dispose()
    },
  }
}
