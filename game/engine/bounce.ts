import { noise, noiseGLSL } from './noise.ts'
import * as T from 'three'

// The view direction never changes. Bake small-scale occlusion once per
// course, in a camera that covers the entire model even on narrow screens.
export function bakeOcclusion(
  renderer: T.WebGLRenderer,
  geometry: T.BufferGeometry,
  eye: T.Vector3,
) {
  const w = 1216,
    h = 960
  const camera = new T.OrthographicCamera(-11, 18, 11, -12, 28, 66)
  camera.position.copy(eye)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const projection = new T.Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  )
  const normals = new T.WebGLRenderTarget(w, h, {
    depthTexture: new T.DepthTexture(w, h),
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  const scene = new T.Scene()
  const normal = new T.MeshNormalMaterial({ side: T.DoubleSide })
  scene.add(new T.Mesh(geometry, normal))
  const prev = renderer.getRenderTarget()
  renderer.setRenderTarget(normals)
  renderer.render(scene, camera)
  const ao = new T.WebGLRenderTarget(w, h, { depthBuffer: false })
  const plane = new T.PlaneGeometry(2, 2)
  const material = new T.ShaderMaterial({
    uniforms: {
      normalTex: { value: normals.texture },
      depthTex: { value: normals.depthTexture },
    },
    vertexShader: `varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
    varying vec2 coord;
    uniform sampler2D normalTex,depthTex;
    void main(){
      float z=texture2D(depthTex,coord).r;
      if(z>.999){gl_FragColor=vec4(1.);return;}
      vec3 n=normalize(texture2D(normalTex,coord).rgb*2.-1.);
      float occ=0.;
      vec2 dir=vec2(1.,0.);
      for(int i=0;i<32;i++){
        float f=(float(i)+1.)/32.;
        vec2 shift=dir*(.035+f*f*1.12);
        float other=texture2D(depthTex,coord+shift/vec2(29.,23.)).r;
        vec3 delta=vec3(shift,38.*(z-other));
        float r=length(delta);
        occ+=max(0.,(dot(n,delta)-.014)/r-.04)*(1.-smoothstep(.15,1.35,r));
        dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      }
      gl_FragColor=vec4(vec3(exp(-occ*.145)),1.);
    }`,
  })
  const screen = new T.Scene()
  const quad = new T.Mesh(plane, material)
  quad.frustumCulled = false
  screen.add(quad)
  renderer.setRenderTarget(ao)
  renderer.render(screen, camera)
  renderer.setRenderTarget(prev)
  normal.dispose()
  normals.dispose()
  plane.dispose()
  material.dispose()
  const finish = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  })
  finish.onBeforeCompile = (shader) => {
    shader.uniforms.field = { value: noise }
    shader.uniforms.contactMap = { value: ao.texture }
    shader.uniforms.contactVP = { value: projection }
    shader.vertexShader =
      'varying vec2 screenUV; varying vec3 objectPoint; uniform mat4 contactVP;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    objectPoint=position;
    screenUV=(contactVP*vec4(position,1.)).xy*.5+.5;`,
      )
    shader.fragmentShader =
      noiseGLSL +
      'varying vec2 screenUV; varying vec3 objectPoint; uniform sampler2D contactMap;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
     vec2 edge=min(screenUV,1.-screenUV);
     float contact=mix(1.,texture2D(contactMap,screenUV).r,smoothstep(0.,.04,min(edge.x,edge.y)));
     vec2 floorUV=objectPoint.xz;
     vec2 surfaceUV=floorUV+vec2(.55,.93)*objectPoint.y;
     float cloud=fractal(surfaceUV*1.25);
     float sunwash=smoothstep(-8.,7.,floorUV.x*.8-floorUV.y*.5);
     outgoingLight*=mix(vec3(1.,.98,.97),vec3(.92,.97,1.04),sunwash);
     outgoingLight*=mix(vec3(.035,.045,.085),vec3(1.),pow(contact,1.3));
     float pores=fieldAt(surfaceUV*24.).r;
     outgoingLight*=.79+.27*cloud+.15*pores;
     if(abs(objectPoint.y)<.04 && diffuseColor.r>.52){
       float vein=abs(sin(surfaceUV.x*3.1+cloud*13.+surfaceUV.y));
       outgoingLight*=.97+.08*smoothstep(.04,.3,vein);
       float bounce=pow(max(0.,dot(normal,normalize(vec3(.07,.1,1.)))),5.);
       outgoingLight+=vec3(.11,.098,.08)*bounce*(.43+.64*cloud);
     }
     // Warm indirect light along the sheltered walls, turquoise bounce at pool level.
     float rim=1.-abs(dot(normal,normalize(vViewPosition)));
     outgoingLight+=vec3(.08,.053,.025)*rim*rim*rim*contact;
     float nearPool=exp(-abs(objectPoint.y)*1.5)*(1.-smoothstep(3.8,6.,abs(objectPoint.x)));
     outgoingLight+=vec3(.003,.04,.05)*nearPool*contact;
     #include <opaque_fragment>
   `,
      )
  }
  return { finish, dispose: () => ao.dispose() }
}
