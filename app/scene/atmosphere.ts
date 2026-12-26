import * as T from 'three'
import type { CityUniforms } from './blocks'
import { stairMask } from './passage'
import type { LightMode } from '../../src/places'

export const presets: Record<
  LightMode,
  { day: number; gold: number; wet: number; sky: number[]; bearing: number }
> = {
  Sunset: { day: 0.49, gold: 1, wet: 0.12, sky: [0.985, 0.598, 0.402], bearing: 0.075 },
  'Blue hour': { day: 0.108, gold: 0.297, wet: 0.252, sky: [0.547, 0.466, 0.65], bearing: 0.074 },
  'After dark': { day: 0, gold: 0, wet: 0.954, sky: [0.121, 0.212, 0.343], bearing: 0.419 },
  Daylight: { day: 1, gold: 0.028, wet: 0.01, sky: [0.74, 0.851, 0.939], bearing: 0.573 },
}
// A world-space sky. Noise is procedural and the sun stays fixed as
// the camera pans. The direction drives both tower glints and the river.
const noise = `
float hash21(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 q=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash21(q),hash21(q+vec2(1,0)),f.x),
    mix(hash21(q+vec2(0,1)),hash21(q+vec2(1)),f.x),f.y);
}
float field(vec2 p){
  mat2 turn=mat2(.814,.581,-.581,.814);
  float v=noise(p)*.52;
  p=turn*p*2.269;
  v+=noise(p)*.257;
  p=turn*p*2.269;
  v+=noise(p)*.149;
  p=turn*p*2.269;
  return v+noise(p)*.074;
}`
const skyVertex = `
  varying vec3 ray;
  void main(){
    ray=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const skyFragment = `
  varying vec3 ray;
  uniform float sun;
  uniform float dusk;
  uniform float clock;
  uniform vec3 compass;
  uniform vec3 skyColor;
  ${noise}
  void main(){
    vec3 d=normalize(ray);
    float h=max(0.,d.y);
    float solar=clamp(dot(d,compass),0.,1.);
    vec3 high=mix(vec3(.018,.034,.096),vec3(.079,.38,.617),sun);
    high=mix(high,vec3(.134,.142,.32),dusk*.91);
    vec3 mid=mix(vec3(.052,.101,.237),vec3(.339,.649,.851),sun);
    mid=mix(mid,vec3(.621,.391,.494),dusk*.892);
    vec3 c=mix(skyColor,mid,smoothstep(-.04,.288,h));
    c=mix(c,high,1.-exp(-max(0.,h-.065)*3.165));
    c+=vec3(.254,.091,.029)*pow(solar,5.)*dusk;
    float slope=h+.045;
    vec2 uv=d.xz/slope*vec2(.924,.633)+vec2(clock*.008,.446);
    float cloud=field(uv+field(uv*.69)*.87);
    float soft=smoothstep(.353,.765,cloud)*smoothstep(.015,.136,h)*smoothstep(0.,.64,1.-h);
    vec3 tint=mix(vec3(.091,.114,.202),vec3(.943,.967,.972),sun);
    tint=mix(tint,vec3(.956,.532,.451),dusk);
    tint+=smoothstep(.568,.701,cloud)*.115;
    c=mix(c,tint,soft*.794);
    float stars=step(.9986,hash21(floor(d.xz/(h+.19)*693.)))*smoothstep(.08,.75,h);
    c+=stars*.531*(1.-sun)*(1.-dusk);
    vec3 glow=mix(vec3(.314,.395,.558),vec3(1.,.632,.285),dusk);
    c+=glow*(.176*pow(solar,18.)+.368*pow(solar,235.)+.237*pow(solar,1492.));
    c+=vec3(1.21,1.,.724)*smoothstep(.999831,.999887,solar)*max(dusk,sun*.41);
    gl_FragColor=vec4(pow(max(c,vec3(.001)),vec3(2.2)),1.);
  }`
const riverVertex = `
  varying vec3 pos;
  void main(){
    pos=(modelMatrix*vec4(position,1.)).xyz*500.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const riverFragment = `
  varying vec3 pos;
  uniform float sun;
  uniform float dusk;
  uniform float clock;
  uniform vec3 compass;
  uniform vec3 skyColor;
  uniform sampler2D reflection;
  uniform vec2 screen;
  ${noise}
  ${stairMask}
  void main(){
    vec3 v=normalize(cameraPosition*500.-pos);
    vec2 coord=gl_FragCoord.xy/screen;
    vec2 p=pos.xz*vec2(.273,.547);
    float t=clock*.641;
    float dist=distance(pos,cameraPosition*500.);
    if(dist<54.&&stairwell(pos.xz))discard;
    float breeze=field(p*.162+vec2(-t*.63,0.));
    float ripple=noise(p+vec2(.3*t,t)+breeze*.56);
    float cap=noise(p*vec2(.56,3.9)+vec2(0.,-t*.85));
    float wave=.542*breeze+.286*ripple+.172*cap;
    float h=(wave-.527);
    vec2 offset=vec2(.007*(ripple-.5),h*.179)*(.593+.381*smoothstep(136.,483.,dist));
    vec2 at=vec2(coord.x,1.-coord.y)+offset;
    vec3 reflected=texture2D(reflection,at).rgb*.52;
    reflected+=texture2D(reflection,at+vec2(0.,.006)).rgb*.24;
    reflected+=texture2D(reflection,at-vec2(0.,.006)).rgb*.24;
    float falloff=pow(1.-clamp(v.y,0.,1.),3.);
    vec3 deep=mix(vec3(.004,.015,.032),vec3(.031,.183,.225),sun);
    vec3 c=mix(deep*(.543+.922*wave),reflected,.228+.514*falloff);
    vec3 n=normalize(vec3((ripple-.5)*.241,1.,(cap-.5)*.401));
    float dotSun=max(0.,dot(reflect(-v,n),compass));
    float spec=pow(dotSun,1091.)+.42*pow(dotSun,176.);
    c+=vec3(.93,.492,.19)*spec*(dusk+.39*sun);
    c+=vec3(.41,.659,.799)*max(0.,(wave-.732)*2.239)*(.253+.341*sun);
    gl_FragColor=vec4(mix(c,pow(skyColor,vec3(2.2)),smoothstep(1358.,9359.,dist)*.889),1.);
  }`
export function environment(uniforms: CityUniforms) {
  const sky = new T.Mesh(
    new T.SphereGeometry(53, 36, 18),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: T.BackSide,
      depthWrite: false,
    })
  )
  sky.renderOrder = 100
  const river = new T.Mesh(
    new T.PlaneGeometry(128, 128),
    new T.ShaderMaterial({ uniforms, vertexShader: riverVertex, fragmentShader: riverFragment })
  )
  river.rotation.x = -Math.PI / 2
  river.position.y = -0.002
  return {
    sky,
    river,
    dispose() {
      sky.material.dispose()
      sky.geometry.dispose()
      river.material.dispose()
      river.geometry.dispose()
    },
  }
}
