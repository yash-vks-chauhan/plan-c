import * as T from 'three'
import { clamp } from '../../src/corridor'
import { parkTrees } from '../../src/planting'
import { beds, type TreePit } from './treebeds'
import { nearestRoad, type Atlas, type Cell } from '../../src/district'
import { random } from './model'
import { windField } from './breeze'
import { understory } from './understory'

export type Specimen = { x: number; z: number; y?: number; h: number; r: number; seed: number }
type Quality = 'leaf' | 'twig' | 'crown'
const pi = Math.PI * 2
const v3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const up = v3(0, 1, 0)
function shape(level: Quality) {
  const position: number[] = [],
    surface: number[] = [],
    vein: number[] = [],
    normal: number[] = [],
    indices: number[] = []
  const near = level === 'leaf',
    medium = level === 'twig'
  const vertex = (
    p: T.Vector3,
    n: T.Vector3,
    kind: number,
    fresh: number,
    weight: number,
    sun: number,
    length = 0,
    width = 0
  ) => {
    position.push(p.x, p.y, p.z)
    normal.push(n.x, n.y, n.z)
    surface.push(kind, fresh, weight, sun)
    vein.push(length, width)
  }
  const rand = random(981724)
  // Tapered, bent limbs. Each segment ends at the precise start of its
  // children. Wind is continuous across joints because it uses position.
  function limb(a: T.Vector3, b: T.Vector3, r: number, tip: number, n: number) {
    const axis = b.clone().sub(a).normalize()
    const u = axis
      .clone()
      .cross(v3(0.7, 0, 0.7))
      .normalize()
    const v = axis.clone().cross(u)
    const start = position.length / 3
    for (let j = 0; j < n; j++) {
      const angle = (pi * j) / n
      const normal = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle))
      const base = start + j * 2,
        next = start + ((j + 1) % n) * 2
      vertex(a.clone().addScaledVector(normal, r), normal, 0, 0.38, 0.0, 0.5)
      vertex(b.clone().addScaledVector(normal, tip), normal, 0, 0.66, 0.0, 0.58)
      indices.push(base, next, next + 1, base, next + 1, base + 1)
    }
  }
  // Each blade points away from the crown. Mid-distance blades stand
  // for sprays of leaves and retain gaps instead of closing the canopy.
  function leaf(
    root: T.Vector3,
    heading: number,
    tilt: number,
    len: number,
    width: number,
    fresh: number,
    exposure: number
  ) {
    const center = position.length / 3
    const u = v3(Math.cos(heading) * Math.cos(tilt), Math.sin(tilt), Math.sin(heading) * Math.cos(tilt))
    const cross = v3(-Math.sin(heading), 0, Math.cos(heading))
    const n = cross.clone().cross(u).normalize()
    cross.applyAxisAngle(u, rand() * 1.74 - 0.87)
    n.crossVectors(cross, u).normalize()
    const mid = root.clone().addScaledVector(u, len * 0.481)
    const left = mid.clone().addScaledVector(cross, width)
    const right = mid.clone().addScaledVector(cross, -width)
    const tip = root.clone().addScaledVector(u, len)
    tip.y -= len * 0.081
    if (near) {
      // A shallow folded blade. Vein coordinates stay attached as the
      // petiole bends. Counter-rotated edges catch light independently.
      const side = (alpha: number, k: number, scale: number) => {
        const p = root
          .clone()
          .lerp(tip, alpha)
          .addScaledVector(cross, k * scale * width)
        p.y += len * 0.084 * Math.sin(alpha * Math.PI)
        const norm = n
          .clone()
          .addScaledVector(cross, k * 0.379)
          .normalize()
        vertex(p, norm, 1, fresh, alpha, exposure * (0.754 + 0.313 * alpha), alpha, k)
      }
      vertex(root, n, 1, fresh, 0, exposure * 0.672, 0, 0)
      side(0.29, 1, 0.817)
      side(0.624, 1, 0.889)
      vertex(tip, n, 1, fresh, 1, exposure * 1.084, 1, 0)
      side(0.624, -1, 0.889)
      side(0.29, -1, 0.817)
      mid.y += width * 0.436
      vertex(mid, n, 1, fresh, 0.469, exposure * 1.093, 0.481, 0)
      for (let k = 0; k < 6; k++) indices.push(center + k, center + ((k + 1) % 6), center + 6)
    } else {
      vertex(root, n, 1, fresh, 0, exposure * 0.631, 0, 0)
      vertex(left, n, 1, fresh, 0.665, exposure, 0.426, 1)
      vertex(tip, n, 1, fresh, 1, exposure * 1.122, 1, 0)
      vertex(right, n, 1, fresh, 0.722, exposure * 0.886, 0.421, -1)
      indices.push(center, center + 1, center + 2, center, center + 2, center + 3)
    }
  }
  function spray(root: T.Vector3, end: T.Vector3, a: number, hue: number, light: number) {
    // At distance a spray connects to the same fork as the modeled leaves.
    // Crossing the two clusters keeps their shape from directly above.
    const center = root.clone().lerp(end, 0.719)
    center.y += 0.167
    const radial = v3(Math.cos(a), 0, Math.sin(a))
    const across = v3(-radial.z, 0, radial.x)
    const axis = end.clone().sub(root).normalize()
    const length = Math.min(1.613, 0.715 + 0.381 * root.distanceTo(end))
    for (const s of [-1, 1]) {
      const start = position.length / 3
      const y =
        s < 0 ? axis.clone().lerp(up, 0.443).normalize() : axis.clone().lerp(radial, 0.673).normalize()
      const u = across
        .clone()
        .addScaledVector(up, s * 0.283)
        .normalize()
      const n = u.clone().cross(y).normalize()
      if (n.y < 0) n.negate()
      for (const row of [-1, 1])
        for (const col of [-1, 1]) {
          const p = center
            .clone()
            .addScaledVector(u, col * 1.072)
            .addScaledVector(y, length * row)
          const normal = n
            .clone()
            .addScaledVector(u, 0.517 * col)
            .addScaledVector(y, row * 0.663)
            .normalize()
          vertex(
            p,
            normal,
            2,
            hue + 0.082 * row,
            row < 0 ? 0.061 : 0.747,
            light + row * 0.183,
            (col + 1) * 0.5,
            (row + 1) * 0.5
          )
        }
      indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2)
    }
  }
  const foot = v3(0, -0.153, 0)
  const bend = v3(0.086, 1.91, -0.047),
    top = v3(-0.161, 3.39, 0.035)
  const heel = v3(0.01, 0.29, -0.018)
  // Continuous root flare and trunk. Reuse each ring at the next
  // segment so there is no seam between bends of the trunk.
  const rings = [
    foot,
    heel,
    heel.clone().lerp(bend, 0.23),
    heel.clone().lerp(bend, 0.71),
    bend,
    bend.clone().lerp(top, 0.57),
    top,
  ]
  const widths = [0.381, 0.257, 0.209, 0.19, 0.181, 0.166, 0.143]
  const sides = near ? 19 : medium ? 9 : 6
  for (let j = 0; j < rings.length; j++) {
    const center = rings[j]
    for (let k = 0; k < sides; k++) {
      const a = (k * pi) / sides
      const flute = 0.54 * Math.sin(a * 6) + 0.32 * Math.sin(a * 8)
      const r = widths[j] * (1 + flute * (j < 2 ? 0.323 : 0.082))
      const norm = v3(Math.sin(a), j === 0 ? 0.63 : 0.078, Math.cos(a)).normalize()
      vertex(center.clone().addScaledVector(norm, r), norm, 0, 0.334, 0, 0.52)
      if (j > 0) {
        const v = j * sides + k,
          u = j * sides + ((k + 1) % sides)
        indices.push(v - sides, u - sides, v, v, u - sides, u)
      }
    }
  }
  if (near) {
    for (let j = 0; j < 7; j++) {
      const a = (pi * j) / 7 + 0.11 * Math.sin(j * 14.51)
      const toe = v3(Math.sin(a) * 0.503, -0.031, Math.cos(a) * 0.503)
      const knee = v3(Math.sin(a + 0.15) * 0.241, 0.102, Math.cos(a + 0.15) * 0.241)
      limb(toe, knee, 0.034, 0.101, 6)
      limb(knee, heel, 0.116, 0.153, 7)
    }
  }
  for (let i = 0; i < 11; i++) {
    // Preserve the scaffold and leaf colour across all three levels.
    // Detail can change without rotating whole boughs when walking.
    const fork = random(14951 + i * 530443)
    const a = i * 2.3999 + 0.42 * fork()
    const reach = i === 10 ? 0.903 : i >= 7 ? 1.427 + fork() * 0.821 : 2.51 + fork() * 0.675
    const h = 4.21 + i * 0.394 + 0.66 * fork()
    const crotch = bend.clone().lerp(top, ((i * 11) % 7) / 6)
    const joint = v3(Math.cos(a + 0.28) * reach * 0.413, h * 0.688, Math.sin(a + 0.28) * reach * 0.413)
    const outer = v3(Math.cos(a) * reach, h, Math.sin(a) * reach)
    const elbow = joint
      .clone()
      .lerp(outer, 0.6)
      .add(v3(0.223 * Math.cos(a + 0.418), -0.198, 0.309 * Math.sin(a)))
    if (near) {
      const mid = crotch
        .clone()
        .lerp(joint, 0.53)
        .add(v3(0.122 * Math.cos(a), -0.064, 0.136 * Math.sin(a)))
      limb(crotch, mid, 0.105, 0.08, 7)
      limb(mid, joint, 0.082, 0.069, 6)
      limb(joint, elbow, 0.071, 0.053, 5)
      limb(elbow, outer, 0.054, 0.032, 5)
    } else if (medium) {
      limb(crotch, joint, 0.101, 0.067, 3)
      limb(joint, elbow, 0.074, 0.052, 3)
      limb(elbow, outer, 0.054, 0.031, 3)
    } else limb(crotch, outer, 0.101, 0.039, 3)
    for (let j = 0; j < 4; j++) {
      const ang = a + (j - 1.473) * 1.235 + fork() * 0.348
      const origin =
        j === 0 ? joint.clone().lerp(elbow, 0.86) : elbow.clone().lerp(outer, j === 1 ? 0.49 : 1)
      const end = outer
        .clone()
        .add(
          v3(Math.cos(ang) * 1.032, (j === 3 ? 0.143 : 0.555) + fork() * 0.963, Math.sin(ang) * 1.048)
        )
      if (near) limb(origin, end, 0.043, 0.009, 4)
      else if (medium) limb(origin, end, 0.035, 0.011, 3)
      const fresh = 0.15 + fork() * 0.75
      const exposure = 0.54 + (0.445 * i) / 11 + fork() * 0.18
      if (!near && !medium) {
        spray(origin, end, ang, fresh, exposure)
        continue
      }
      const count = near ? 10 : 4
      for (let k = 0; k < count; k++) {
        const phi = ang + k * 2.39996
        const root = origin.clone().lerp(end, 0.378 + (k * 0.621) / Math.max(count - 1, 1))
        const head = root
          .clone()
          .add(v3(Math.cos(phi) * 0.637, -0.194 + rand() * 0.807, Math.sin(phi) * 0.687))
        if (near) limb(root, head, 0.014, 0.002, 3)
        for (let leafIndex = 0; leafIndex < (near ? 14 : 6); leafIndex++) {
          const theta = phi + leafIndex * 2.399 + 0.34 * rand()
          const seed = root
            .clone()
            .lerp(head, 0.103 + (leafIndex + rand() * 0.591) / (near ? 15.8 : 7.5))
          const s = near ? 0.158 + rand() * 0.191 : 0.425 + rand() * 0.463
          leaf(
            seed,
            theta,
            rand() * 1.359 - 0.49,
            s,
            s * (near ? 0.427 : 0.467),
            Math.min(1, fresh * 0.69 + rand() * 0.34),
            exposure
          )
        }
      }
    }
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  mesh.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  mesh.setAttribute('vein', new T.Float32BufferAttribute(vein, 2))
  mesh.setAttribute('botany', new T.Float32BufferAttribute(surface, 4))
  mesh.setIndex(indices)
  mesh.computeBoundingSphere()
  return mesh
}
const vertex = `
  #include <clipping_planes_pars_vertex>
  attribute vec4 botany;
  attribute vec2 vein;
  varying vec2 blade;
  ${windField}
  uniform float windTime;
  uniform vec3 lightRay;
  uniform float daylight;
  uniform float dusk;
  uniform vec2 origin;
  uniform float radius;
  varying vec3 rgb;
  varying vec3 local;
  varying float kind;
  void main(){
    vec3 base=instanceMatrix[3].xyz;
    blade=vein;
    float seed=fract(sin(dot(floor(base.xz*3.),vec2(.2151,.1963)))*4771.647);
    // Vary branch spread, crown eccentricity and leader height on each tree.
    float form=fract(seed*27.83)-.5;
    vec3 v=position;
    float canopy=smoothstep(1.83,6.,v.y);
    v.x+=canopy*(.309*sin(v.z*.904+seed*9.)+1.395*form+v.x*form*.198);
    v.z+=canopy*(.614*sin(v.y*.683+seed*19.8724)+v.z*.373*form);
    v.y+=canopy*(.513*cos(v.x*1.33+form*8.)+.838*form+.142*v.z*sin(seed*7.));
    vec3 p=(instanceMatrix*vec4(v,1.)).xyz;
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    float phase=front(base.xz);
    // Delayed response at the tips. A heavier branch sways slowly,
    // smaller shoots twist, and the leaf can flutter about its petiole.
    float h=clamp((position.y-.391)*.109,0.,1.);
    float height=max(0.,p.y-base.y);
    float w=windTime-.244*h;
    float gust=strength(w,phase);
    float sway=sin(w*1.44-phase)+.347*sin(w*2.212+phase*.99);
    vec2 breeze=air(w,phase);
    float push=(.774+.749*sway)*gust*height*h*.0388;
    float tipPhase=position.x*2.291+position.z*1.741+height*.962;
    float twist=sin(w*2.781+tipPhase)*gust*h*h*.089;
    float wave=5.63*w+p.z*2.65+3.12*p.y+p.x*1.82;
    float tips=botany.z*gust*(.84*sin(wave)+.41*sin(wave*1.641+seed*7.));
    p.xz+=breeze*push+vec2(-breeze.y,breeze.x)*twist+vec2(.034,-.025)*tips;
    p.y+=.044*tips+.041*gust*h*sin(w*2.4+p.x*.4)-push*.096;
    n=normalize(n+vec3(.391,-.189,.303)*tips);
    if(radius>0.)p.y*=1.-smoothstep(radius*.73,radius*1.062,distance(p.xz,origin));
    kind=botany.x;
    local=position;
    vec3 sun=normalize(lightRay);
    float edge=dot(n,sun);
    float tint=clamp(.55*botany.y+.32*seed+.215*h,0.,1.);
    vec3 c;
    if(kind<.5){
      c=mix(vec3(.163,.148,.146),vec3(.382,.337,.272),daylight);
      c*=(.723+.437*max(0.,edge)+.12*h)*(.561+.439*smoothstep(-.02,.694,height));
    } else{
      // The shaded undersides stay cool. Outer blades transmit warmer
      // light when seen against the sun, with gently mottled interior shade.
      vec3 fresh=mix(vec3(.067,.173,.132),vec3(.411,.562,.212),tint);
      vec3 green=mix(vec3(.033,.097,.092),vec3(.173,.323,.179),tint);
      c=mix(green,fresh,daylight);
      c=mix(c,vec3(.476,.372,.123),dusk*(.151+seed*.38));
      float diffuse=.584+.394*max(0.,edge)+.121*abs(edge)+.191*n.y;
      float sheen=.136*pow(abs(edge),5.)*(.19+daylight);
      c=c*clamp(diffuse,.43,1.22)*(.408+botany.w*.68)+vec3(.872,.81,.436)*sheen*botany.z;
      c+=vec3(.049,.061,.022)*tips;
      float outer=smoothstep(.41,3.78,length(v.xz))*.524+smoothstep(5.55,9.27,v.y)*.477;
      float through=pow(max(0.,dot(normalize(cameraPosition-(modelMatrix*vec4(p,1.)).xyz),-sun)),4.27);
      c*=.696+.467*outer;
      c+=vec3(.26,.286,.116)*through*outer*(daylight+dusk*.47);
    }
    rgb=c;
    vec4 mvPosition=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <clipping_planes_vertex>
  }`
const fragment = `
  #include <clipping_planes_pars_fragment>
  varying vec3 rgb;
  varying vec3 local;
  varying float kind;
  uniform float linearOutput;
  uniform sampler2D bunch;
  varying vec2 blade;
  float hash21(vec2 p) {
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float grain(vec2 p){
    vec2 q=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash21(q),hash21(q+vec2(1,0)),f.x),mix(hash21(q+vec2(0,1)),hash21(q+1.),f.x),f.y);
  }
  void main(){
    #include <clipping_planes_fragment>
    vec3 color=rgb;
    if(kind<.5){
      // The ridges follow the bole. Broken plates and patches vary with
      // the tree rather than sliding across it when the wind blows.
      vec2 bark=vec2((local.x+local.z*.913)*19.,local.y*2.44);
      float n=grain(bark*.69)+.348*grain(bark*1.93);
      float r=grain(vec2((local.x-local.z)*41.+n*2.88,local.y*6.62));
      float pore=grain(bark*5.4+vec2(r,-n));
      float scale=1.-smoothstep(.059,.321,length(fwidth(local)));
      float plate=smoothstep(.146,.317,r);
      color*=mix(1.,.591+.274*plate+.231*n+.276*(pore-.5),scale);
      vec2 patches=vec2(local.x-local.z*.619,local.y)*vec2(5.3,3.83);
      float flake=grain(patches+vec2(n,r)*.36)+grain(2.73*patches)*.336;
      color=mix(color,color*vec3(1.315,1.37,1.248),scale*smoothstep(.832,.912,flake));
      color+=vec3(.039,.036,.027)*smoothstep(.65,.85,pore)*scale;
      color*=.702+.298*smoothstep(.0,.545,local.y);
    }else if(kind<1.5){
      float size=length(fwidth(blade));
      float sharp=1.-smoothstep(.048,.398,size);
      float spine=1.-smoothstep(.012,.047+size*.151,abs(blade.y));
      float rib=fract(blade.x*7.-abs(blade.y)*1.49);
      float veins=(1.-smoothstep(.027,.079,abs(rib-.511)))*.42;
      color+=vec3(.119,.119,.039)*sharp*max(spine,veins)*(1.-blade.x*.81);
      color*=1.-.159*abs(blade.y);
      float serration=.749+.234*abs(sin(53.33*blade.x));
      if(sharp>.67 && abs(blade.y)>serration+.071) discard;
    }else{
      vec4 foliage=texture2D(bunch,blade);
      if(foliage.a<.445)discard;
      color*=.524+foliage.r*.663;
    }
    if(linearOutput>.5)color=pow(max(color,vec3(.001)),vec3(2.2));
    gl_FragColor=vec4(color,1.);
  }`
// A small procedural, mipmapped leaf mask. It is sampled only on the
// outermost level. Its centres stay opaque as the sprays become subpixel.
function sprayMask() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const ctx = canvas.getContext('2d')!
  const rand = random(88032)
  ctx.strokeStyle = 'rgba(105,105,105,.96)'
  ctx.lineWidth = 2
  for (let i = 0; i < 31; i++) {
    const a = i * 2.39996,
      r = 46 + 39 * rand(),
      x = 96 + Math.cos(a) * r,
      y = 96 + Math.sin(a) * r * 0.927
    ctx.beginPath()
    ctx.moveTo(96, 153)
    ctx.quadraticCurveTo((96 + x) * 0.5, 88, x, y)
    ctx.stroke()
    for (let j = 0; j < 17; j++) {
      const t = rand()
      const u = x * t + 96 * (1 - t) + (rand() - 0.5) * 25
      const v = y * t + 96 * (1 - t) + (rand() - 0.5) * 27
      const size = 5 + rand() * 9.5
      const l = Math.round(135 + rand() * 119)
      ctx.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'
      ctx.beginPath()
      ctx.ellipse(u, v, size, size * 0.49, a + rand() * 1.43 - 0.7, 0, pi)
      ctx.fill()
    }
  }
  return new T.CanvasTexture(canvas)
}
export function grove(quality: Quality, capacity: number, linear = false) {
  const uniforms = {
    windTime: { value: 0 },
    bunch: { value: quality === 'crown' ? sprayMask() : null },
    lightRay: { value: new T.Vector3(-0.66, 0.92, 0.441) },
    daylight: { value: 0 },
    dusk: { value: 0 },
    origin: { value: new T.Vector2() },
    radius: { value: 0 },
    linearOutput: { value: linear ? 1 : 0 },
  }
  const material = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms,
    side: T.DoubleSide,
    clipping: true,
  })
  const geometry = shape(quality)
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.frustumCulled = false
  mesh.count = 0
  const mat = new T.Matrix4(),
    size = new T.Vector3()
  function plant(list: Specimen[]) {
    mesh.count = Math.min(list.length, capacity)
    for (let i = 0; i < mesh.count; i++) {
      const a = list[i]
      mat.makeRotationY(a.seed)
      mat.scale(size.set(a.r / 4, a.h / 10, a.r * (0.216 + 0.054 * Math.cos(a.seed))))
      mat.setPosition(a.x, a.y ?? 0.134, a.z)
      mesh.setMatrixAt(i, mat)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  function breeze(time: number, sun: number, dusk = 0, x = 0, z = 0, r = 0, ray?: T.Vector3) {
    if (ray) uniforms.lightRay.value.copy(ray)
    uniforms.windTime.value = time
    uniforms.daylight.value = sun
    uniforms.dusk.value = dusk
    uniforms.origin.value.set(x, z)
    uniforms.radius.value = r
  }
  return {
    mesh,
    output(linear: boolean) {
      uniforms.linearOutput.value = linear ? 1 : 0
    },
    plant,
    breeze,
    dispose: () => {
      uniforms.bunch.value?.dispose()
      mesh.dispose()
      geometry.dispose()
      material.dispose()
    },
  }
}
export function parkland(atlas: Atlas, linear = false) {
  const group = new T.Group()
  const foliage = grove('leaf', 15, linear),
    branches = grove('twig', 183, linear),
    far = grove('crown', 3900, linear)
  const soil = beds(89)
  const plants = understory()
  group.add(foliage.mesh, branches.mesh, far.mesh, soil.mesh, plants.group)
  let last = ''
  const curb = new WeakMap<Cell['trees'][number], TreePit>()
  function update(
    cells: Cell[],
    x: number,
    z: number,
    r: number,
    clock: number,
    sun: number,
    street: boolean,
    dusk = 0,
    asFilm = linear,
    ray?: T.Vector3
  ) {
    const interval = street ? 7 : 54
    const key =
      Math.floor(x / interval) + '-' + Math.floor(z / interval) + '-' + Math.round(r / 65) + '-' + street
    if (key !== last) {
      last = key
      const close: Specimen[] = [],
        medium: Specimen[] = [],
        distant: Specimen[] = []
      const pits: TreePit[] = []
      const meadow: Specimen[] = [],
        alongRoad: Specimen[] = []
      const trees: (Cell['trees'][number] & { ground?: number })[] = [
        ...cells.flatMap((c) => c.trees),
        ...parkTrees(atlas, x, z, r),
      ]
      const roads = street
        ? cells
            .flatMap((c) => c.roads)
            .filter((r) => Math.hypot(r.x - x, r.z - z) < 154 + r.length * 0.71)
        : []
      const list = trees
        .map((t) => ({ t, sq: (x - t.x) ** 2 + (z - t.z) ** 2 }))
        .filter((q) => q.sq < (r + 50) ** 2)
        .sort((a, b) => a.sq - b.sq)
      for (const { t, sq } of list) {
        const radius = clamp(1.17 + t.girth * 0.153, 1.3, 5.81)
        const seed = t.x * 17 + t.z
        if (street && sq < 153 ** 2 && !('ground' in t) && !curb.has(t)) {
          const edge = nearestRoad(roads, t.x, t.z)
          if (edge) {
            const { x: u, z: v, angle } = edge.snap
            const d = (t.z - v) * Math.cos(angle) - (t.x - u) * Math.sin(angle)
            const push = clamp(edge.road.width * 0.5 + 0.831 - Math.abs(d), 0, 2.16) * (d > 0 ? 1 : -1)
            if (Math.abs(d) < edge.road.width * 0.5 + 3.42)
              curb.set(t, {
                x: t.x - push * Math.sin(angle),
                z: t.z + push * Math.cos(angle),
                heading: angle,
                r: radius,
              })
          }
        }
        const site = curb.get(t)
        if (street && site && sq < 119 ** 2) pits.push(site)
        const tree = {
          ...(site ?? { x: t.x, z: t.z }),
          y: t.ground ?? (site ? 0.157 : 0.119),
          seed,
          h: 2.88 + radius * (1.996 + 0.261 * Math.sin(seed)),
          r: radius,
        }
        if (street && sq < 61 ** 2) (t.ground !== undefined ? meadow : alongRoad).push(tree)
        if (street && sq < 53 ** 2 && close.length < 15) close.push(tree)
        else if (sq < (street ? 163 : 138) ** 2 && medium.length < 183) medium.push(tree)
        else distant.push(tree)
      }
      soil.populate(pits)
      plants.plant(meadow, alongRoad)
      foliage.plant(close)
      branches.plant(medium)
      far.plant(distant)
    }
    soil.update(sun, asFilm)
    plants.update(clock, sun, dusk, asFilm)
    for (const g of [foliage, branches, far]) {
      g.output(asFilm)
      g.breeze(clock, sun, dusk, x, z, r, ray)
    }
  }
  return {
    group,
    update,
    dispose() {
      soil.dispose()
      plants.dispose()
      foliage.dispose()
      branches.dispose()
      far.dispose()
      group.clear()
    },
  }
}
