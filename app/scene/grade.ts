import * as T from 'three'
import type { CityUniforms } from './blocks'
const vertex = `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
const blur = `varying vec2 st;
uniform sampler2D src;
uniform bool extract;
uniform vec2 direction;
vec3 tap(float stride){
  vec3 sampleColor=texture2D(src,st+stride*direction).rgb;
  float high=max(sampleColor.r,max(sampleColor.g,sampleColor.b));
  return sampleColor*(extract?smoothstep(.385,.938,high):1.);
}
void main(){
  vec3 c=tap(0.)*.143;
  c+=(tap(1.423)+tap(-1.423))*.218;
  c+=(tap(3.32)+tap(-3.32))*.131;
  c+=(tap(5.33)+tap(-5.33))*.062;
  c+=(tap(7.37)+tap(-7.37))*.018;
  gl_FragColor=vec4(c,1.);
}`
const print = `
varying vec2 st;
uniform sampler2D src;
uniform sampler2D bloom;
uniform vec2 screen;
uniform float sun;
uniform float dusk;
uniform float wet;
uniform float clock;
float noise(vec2 p){
  return fract(52.982*.99999*fract(dot(p,vec2(.06711056,.00583715))));
}
void main(){
  vec2 px=1./screen;
  vec3 c=texture2D(src,st).rgb;
  vec3 a=texture2D(src,st+px*vec2(0.,.784)).rgb;
  vec3 b=texture2D(src,st-px*vec2(0.,.784)).rgb;
  vec3 d=texture2D(src,st+px*vec2(.784,0.)).rgb;
  vec3 e=texture2D(src,st-px*vec2(.784,0.)).rgb;
  float contrast=length(a-b)+length(d-e);
  vec3 blend=(a+b+d+e)*.25;
  c=mix(c,blend,.33*smoothstep(.141,.636,contrast));
  vec3 soft=texture2D(bloom,st).rgb;
  vec3 halo=texture2D(bloom,st+vec2(.022,0.)).rgb+texture2D(bloom,st-vec2(.022,0.)).rgb;
  c+=soft*(.456-.28*sun)+halo*.062;
  float luma=dot(c,vec3(.2126,.7152,.0722));
  float lift=1.-smoothstep(.035,.352,luma);
  c*=mix(vec3(.869,.964,1.091),vec3(1.109,1.014,.929),1.-lift);
  c+=vec3(.002,.004,.01)*lift;
  c=mix(vec3(luma),c,1.094+.071*dusk);
  c*=1.21-.15*sun;
  c=max(vec3(.0003),c);
  c=c*(1.+c*.339)/(1.+c*.59);
  vec2 center=st-.5;
  c*=1.-.435*dot(center,center);
  vec3 rgb=pow(c,vec3(.45454));
  rgb+=(noise(gl_FragCoord.xy+floor(clock*24.))-.5)*.0142;
  gl_FragColor=vec4(rgb,1.);
}`
export function filmPrint(renderer: T.WebGLRenderer, u: CityUniforms) {
  const geo = new T.PlaneGeometry(2, 2)
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2)
  const frame = new T.WebGLRenderTarget(1, 1, { samples: 2 })
  const settings = { depthBuffer: false }
  const a = new T.WebGLRenderTarget(1, 1, settings),
    b = new T.WebGLRenderTarget(1, 1, settings)
  const d = {
    src: { value: frame.texture },
    extract: { value: true },
    direction: { value: new T.Vector2() },
  }
  const blurPass = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: blur,
      uniforms: d,
      depthTest: false,
      depthWrite: false,
    })
  )
  const final = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: print,
      uniforms: {
        src: { value: frame.texture },
        bloom: { value: b.texture },
        sun: u.sun,
        dusk: u.dusk,
        wet: u.wet,
        screen: u.screen,
        clock: u.clock,
      },
      depthTest: false,
      depthWrite: false,
    })
  )
  final.frustumCulled = blurPass.frustumCulled = false
  const draw = (scene: T.Scene, view: T.PerspectiveCamera, w: number, h: number) => {
    frame.setSize(w, h)
    const width = Math.max(1, Math.floor(w / 4)),
      height = Math.max(1, Math.floor(h / 4))
    a.setSize(width, height)
    b.setSize(width, height)
    u.screen.value.set(w, h)
    renderer.setRenderTarget(frame)
    renderer.render(scene, view)
    renderer.setRenderTarget(a)
    d.extract.value = true
    d.src.value = frame.texture
    d.direction.value.set(1 / width, 0)
    renderer.render(blurPass, camera)
    renderer.setRenderTarget(b)
    d.extract.value = false
    d.src.value = a.texture
    d.direction.value.set(0, 1 / height)
    renderer.render(blurPass, camera)
    renderer.setRenderTarget(null)
    renderer.render(final, camera)
  }
  return {
    draw,
    dispose() {
      geo.dispose()
      frame.dispose()
      a.dispose()
      b.dispose()
      blurPass.material.dispose()
      final.material.dispose()
    },
  }
}
