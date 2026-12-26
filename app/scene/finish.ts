import * as T from 'three'

// Orthographic depth is linear. Reconstruct the local surface normal from
// neighboring pixels, then sample a small hemisphere for contact shading.
// Glow is separable at quarter size. All programs run locally in WebGL2.
const vertexShader = `
 varying vec2 at;
 void main(){
   at=uv;
   gl_Position=vec4(position.xy,0.,1.);
 }
`
const glow = `
 varying vec2 at;
 uniform sampler2D rgb;
 uniform vec2 stepUV;
 uniform bool extract;
 vec3 tap(float offset){
  vec4 px=texture2D(rgb,at+stepUV*offset);
  if(!extract)return px.rgb;
  float peak=max(max(px.r,px.g),px.b);
  float warmth=max(0.,px.r-px.b);
  return px.rgb*smoothstep(.61,1.,peak)*(.5+warmth*.42+length(px.rgb-px.bgr)*.22);
 }
 void main(){
   vec3 c=tap(0.)*.2;
   c+=(tap(1.1)+tap(-1.1))*.194;
   c+=(tap(2.63)+tap(-2.63))*.134;
   c+=(tap(4.58)+tap(-4.58))*.055;
   c+=(tap(6.48)+tap(-6.48))*.017;
   gl_FragColor=vec4(c,1.);
 }
`
const finish = `
 uniform sampler2D rgb;
 uniform sampler2D halo;
 uniform sampler2D depths;
 uniform vec2 size;
 uniform vec2 world;
 uniform float depthSpan;
 uniform vec2 clipDepth;
 varying vec2 at;
 float depth(vec2 p){
   float z=texture2D(depths,p).x;
   if(clipDepth.x==0.) return z;
   return z*clipDepth.x/(clipDepth.y-z*depthSpan);
 }
 float occlusion(float z,vec3 N){
   vec2 delta=vec2(.985,.172);
   float result=0.;
   const mat2 spin=mat2(-.73737,.67549,-.67549,-.73737);
   for(int i=0;i<16;i++){
     float f=(float(i)+.5)/16.;
     float r=.042+f*f*.918;
     vec2 off=delta*max(r,world.y/size.y*1.65);
     vec3 d=vec3(off,(z-depth(at+off/world))*depthSpan);
     float len=max(.001,length(d));
     result+=max(0.,dot(N,d)/len-.086)*(1.-smoothstep(.23,1.42,len));
     delta=spin*delta;
   }
   return clamp(1.-result*.198,.4,1.);
 }
 void main(){
   vec4 px=texture2D(rgb,at);
   vec3 bloom=texture2D(halo,at).rgb;
   float z=depth(at);
   vec3 v=vec3(at*world,-z*depthSpan);
   vec3 N=normalize(cross(dFdx(v),dFdy(v)));
   float ao=z>.9999?1.:occlusion(z,N);
   vec3 c=px.rgb;
   float high=smoothstep(.43,.99,max(max(c.r,c.g),c.b));
   c*=mix(ao,1.,high*.71);
   c=mix(c*vec3(.73,.83,.92),c,high);
   c=max(vec3(0.),(c-.013)*1.037);
   c+=bloom*.336;
   float a=min(1.,px.a+max(bloom.r,max(bloom.g,bloom.b))*.27);
   gl_FragColor=vec4(c,a);
   #include <colorspace_fragment>
 }
`
export type Viewport = { left: number; bottom: number; w: number; h: number }
export function post(renderer: T.WebGLRenderer) {
  const raw = new T.WebGLRenderTarget(1, 1, {
    samples: 4,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    colorSpace: T.SRGBColorSpace,
  })
  const h = new T.WebGLRenderTarget(),
    v = new T.WebGLRenderTarget()
  const quad = new T.PlaneGeometry(2, 2)
  const plane = (code: string, uniforms: Record<string, T.IUniform>) => {
    const m = new T.ShaderMaterial({
      vertexShader,
      fragmentShader: code,
      uniforms,
      depthTest: false,
      depthWrite: false,
    })
    const mesh = new T.Mesh(quad, m)
    mesh.frustumCulled = false
    return mesh
  }
  const blur = plane(glow, {
    rgb: { value: raw.texture },
    stepUV: { value: new T.Vector2() },
    extract: { value: true },
  })
  const final = plane(finish, {
    rgb: { value: raw.texture },
    depths: { value: raw.depthTexture },
    halo: { value: v.texture },
    size: { value: new T.Vector2() },
    world: { value: new T.Vector2() },
    depthSpan: { value: 155 },
    clipDepth: { value: new T.Vector2() },
  })
  const render = (
    scene: T.Scene,
    camera: T.OrthographicCamera | T.PerspectiveCamera,
    rect: Viewport,
    clip: Viewport = rect
  ) => {
    const scale = renderer.getPixelRatio()
    const w = Math.max(1, Math.floor(rect.w * scale)),
      x = Math.max(1, Math.floor(rect.h * scale))
    if (raw.width !== w || raw.height !== x) {
      raw.setSize(w, x)
      h.setSize(Math.max(1, Math.ceil(w / 4)), Math.max(1, Math.ceil(x / 4)))
      v.setSize(h.width, h.height)
    }
    renderer.setRenderTarget(raw)
    renderer.render(scene, camera)
    const s = blur.material.uniforms
    s.rgb.value = raw.texture
    s.stepUV.value.set(1 / h.width, 0)
    s.extract.value = true
    renderer.setRenderTarget(h)
    renderer.render(blur, camera)
    s.rgb.value = h.texture
    s.stepUV.value.set(0, 1 / v.height)
    s.extract.value = false
    renderer.setRenderTarget(v)
    renderer.render(blur, camera)
    const u = final.material.uniforms
    if (camera instanceof T.PerspectiveCamera) {
      const span = 2 * camera.focus * Math.tan((camera.fov * Math.PI) / 360)
      u.world.value.set(span * camera.aspect, span)
      u.clipDepth.value.set(camera.near, camera.far)
    } else {
      u.world.value.set(camera.right - camera.left, camera.top - camera.bottom)
      u.clipDepth.value.set(0, 0)
    }
    u.depthSpan.value = camera.far - camera.near
    u.size.value.set(w, x)
    renderer.setRenderTarget(null)
    renderer.setViewport(rect.left, rect.bottom, rect.w, rect.h)
    renderer.setScissor(clip.left, clip.bottom, clip.w, clip.h)
    renderer.setScissorTest(true)
    renderer.render(final, camera)
    renderer.setScissorTest(false)
  }
  return {
    render,
    dispose: () => {
      raw.dispose()
      h.dispose()
      v.dispose()
      quad.dispose()
      blur.material.dispose()
      final.material.dispose()
    },
  }
}
