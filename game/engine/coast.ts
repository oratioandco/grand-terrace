import * as T from 'three'
import { noise, noiseGLSL } from './noise.ts'

// The beach, surf, and offshore reefs share a continuous waterline.
export function coast(index: number, extra: number) {
  // A small shoreline distance field lets each wave wrap around the actual rocks.
  const resolution = 640,
    density = resolution / 56
  const data = new Uint8Array(resolution * resolution).fill(255)
  const shore = new T.DataTexture(data, resolution, resolution, T.RedFormat)
  shore.magFilter = shore.minFilter = T.LinearFilter
  shore.needsUpdate = true
  function rock(x: number, z: number, r: number) {
    const u = (x + 28) * density,
      v = (28 - z) * density,
      d = (r + 1) * density
    for (
      let j = Math.max(0, Math.floor(v - d));
      j <= Math.min(resolution - 1, v + d);
      j++
    )
      for (
        let i = Math.max(0, Math.floor(u - d));
        i <= Math.min(resolution - 1, u + d);
        i++
      ) {
        const meters = Math.hypot(i + 0.5 - u, j + 0.5 - v) / density - r
        const k = j * resolution + i
        data[k] = Math.min(data[k], Math.max(0, 170 * (meters + 0.45)))
      }
  }
  const uniforms = {
    shore: { value: shore },
    extension: { value: extra * 0.5 },
    field: { value: noise },
    seconds: { value: 0 },
    lagoon: { value: new T.Color(['#25afae', '#129fd2', '#36507f'][index]) },
    shallows: { value: new T.Color(['#85e4cd', '#63dbc9', '#86beb9'][index]) },
    deep: { value: new T.Color(['#0b6386', '#074f93', '#172e58'][index]) },
    sand: { value: new T.Color(index === 2 ? '#e4a36a' : '#ffe0ab') },
    spark: { value: new T.Color(index === 2 ? '#ffcd81' : '#fffadf') },
  }
  const material = new T.ShaderMaterial({
    depthWrite: true,
    lights: true,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.lights), ...uniforms },
    vertexShader: `varying vec2 p;
  #include <common>
  #include <shadowmap_pars_vertex>
  void main(){
    p=position.xy;
    vec4 worldPosition=modelMatrix*vec4(position,1.);
    vec3 transformedNormal=normalMatrix*normal;
    gl_Position=projectionMatrix*viewMatrix*worldPosition;
    #include <shadowmap_vertex>
  }`,
    fragmentShader:
      noiseGLSL +
      `
    #include <common>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    varying vec2 p;
    uniform vec3 shallows,lagoon,spark,deep,sand;
    uniform float seconds,extension;uniform sampler2D shore;
    void main(){
      vec2 d=abs(p-vec2(extension,0.))-vec2(7.7+extension,5.6);
      float distanceToBase=length(max(d,0.))+min(max(d.x,d.y),0.);
      float t=seconds*.34;
      float reef=fractal(p*.73);
      float bank=fractal(p*.153);
      vec2 q=vec2(p.x+p.y,p.x-p.y);
      // A sloping sandbar and two scales of travelling wavelets.
      float beach=p.x+5.2-1.5*sin(p.y*.44)-.21*p.y-1.1*cos(p.y*.67)+.43*(reef-.5);
      float rocks=texture2D(shore,p/56.+.5).r*1.5-.45;
      float shoreDist=min(rocks,distanceToBase-.25)-(reef-.5)*.37;
      vec2 swell=fieldAt(q*vec2(1.05,3.8)+vec2(.45,-1.15)*t).rg;
      float crest=fieldAt(q*vec2(3.2,9.)+swell+vec2(.06,1.23)*t).b;
      float ripple=swell.g*.58+crest*.42;
      float foam=smoothstep(.57,.98,swell.r*.44+crest*.48+.26*cos(shoreDist*11.+t*3.+swell.g*2.));
      float runup=shoreDist+.16*sin(t*4.+reef*8.)+.22*(swell.r-.5);
      float wash=(1.-smoothstep(.0,.56,runup))*(.55+.45*sin(runup*13.+t*2.));
      float lit=.36+.64*smoothstep(-.21,.68,shoreDist+.16*p.y/6.);
      float shelf=min(distanceToBase,beach*.76)+5.5*(bank-.5)+.6*reef;
      vec3 color=mix(lagoon,deep,smoothstep(1.,11.,shelf));
      color=mix(shallows,color,smoothstep(.18,2.6,min(shoreDist*2.25,beach)+bank*.7));
      color*=(.38+.52*reef+.36*swell.r+.18*crest+.19*bank)*lit;
      // Wet sand darkens under the leading edge of each breaker.
      float strand=beach+.24*sin(t*3.+p.y*.8)+.22*(swell.r-.5);
      float breaker=sin(4.5*strand+t*3.+reef*4.);
      float lace=smoothstep(.42,.91,.39*breaker+.38*crest+.34*swell.g);
      float froth=(.25+lace)*(1.-smoothstep(.0,.52,abs(strand)))+
          lace*.72*(1.-smoothstep(.45,2.8,abs(beach)));
      vec3 dry=sand*(.79+.18*reef+.14*fieldAt(p*18.).r);
      dry*=1.-.32*smoothstep(-1.3,-.08,beach);
      color=mix(dry,color,smoothstep(-.16,.85,strand));
      float sun=exp(-.009*pow(abs(q.x+2.+bank*6.),2.));
      float spec=smoothstep(.87-.16*sun,.98,ripple+.07*bank);
      color=mix(color,spark,min(.96,froth+smoothstep(-.22,.12,strand)*(wash*(.56+foam*.91)+spec+.23*sun*sun*ripple)));
      gl_FragColor=vec4(color*mix(vec3(.39,.55,.72),vec3(1.),getShadowMask()),1.);
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(320, 320), material)
  mesh.position.y = -1.24
  mesh.rotation.x = -Math.PI / 2
  mesh.receiveShadow = true
  mesh.renderOrder = 1
  return {
    mesh,
    rock,
    update(t: number) {
      uniforms.seconds.value = t
    },
    dispose() {
      shore.dispose()
      material.dispose()
    },
  }
}
