import * as T from 'three'

// Tileable noise at multiple scales. The same small lookup drives water,
// limestone and swells, with no textures fetched over the network.
let seed = 48712
const pixels = new Uint8Array(256 * 256 * 4)
for (let i = 0; i < pixels.length; i++)
  pixels[i] = (seed = (seed * 16807) % 2147483647) & 255
export const noise = new T.DataTexture(pixels, 256, 256, T.RGBAFormat)
noise.minFilter = T.LinearMipmapLinearFilter
noise.magFilter = T.LinearFilter
noise.wrapS = noise.wrapT = T.RepeatWrapping
noise.generateMipmaps = true
noise.needsUpdate = true
export const noiseGLSL = `
uniform sampler2D field;
vec4 fieldAt(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return texture2D(field,(i+u+.5)/256.);
}
float fractal(vec2 p){
  return dot(vec4(fieldAt(p).r,fieldAt(2.42*p).g,fieldAt(5.2*p).b,fieldAt(11.45*p).a),vec4(.49,.27,.15,.09));
}
`
