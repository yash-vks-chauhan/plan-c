import * as T from 'three'
import { districts, type Atlas, type Road } from '../../src/district'
import { clamp } from '../../src/corridor'
import { doorway } from '../../src/explore'
import { columns } from '../../src/rail-geometry'
import {
  bridgeTraffic,
  yardParking,
  curbside,
  roadNetwork,
  trafficAt,
  type Vehicle,
} from '../../src/traffic'
import { sides } from './model'
import type { CityUniforms } from './blocks'

type Body = 'saloon' | 'suv' | 'taxi' | 'delivery' | 'bus'
type Vec = [number, number, number]
const enamel = 0,
  panes = 1,
  tyre = 2,
  brightwork = 3,
  headlight = 4,
  tail = 5,
  sign = 6,
  trim = 7,
  livery = 8,
  lensRed = 9,
  plate = 10,
  running = 11

// Small lofted bodies with bevelled shoulders and sloping glass. Each
// fleet shares a single mesh, including rims, mirrors and illuminated trim.
function coachwork(kind: Body, detailed: boolean) {
  const pos: number[] = [],
    surface: number[] = []
  const bus = kind === 'bus',
    van = kind === 'delivery',
    suv = kind === 'suv' || kind === 'taxi'
  const width = bus ? 1.222 : van ? 1.042 : suv ? 0.966 : 0.902
  const length = bus ? 5.911 : van ? 2.915 : suv ? 2.396 : 2.303
  const tailgate = bus ? 3.242 : van ? 2.512 : suv ? 1.737 : 1.421
  function face(m: number, p: Vec[]) {
    for (let j = 2; j < p.length; j++) {
      pos.push(...p[0], ...p[j - 1], ...p[j])
      surface.push(m, m, m)
    }
  }
  function panel(m: number, x: number, y: number, z: number, w: number, h: number) {
    face(m, [
      [x - w / 2, y - h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x - w / 2, y + h / 2, z],
    ])
  }
  function end(m: number, x: number, y: number, z: number, w: number, h: number) {
    face(m, [
      [x, y - h / 2, z - w / 2],
      [x, y - h / 2, z + w / 2],
      [x, y + h / 2, z + w / 2],
      [x, y + h / 2, z - w / 2],
    ])
  }
  function ring(y: number, back: number, front: number, w: number, c: number): Vec[] {
    return [
      [front - c, y, w],
      [back + c, y, w],
      [back, y, w - c],
      [back, y, -w + c],
      [back + c, y, -w],
      [front - c, y, -w],
      [front, y, -w + c],
      [front, y, w - c],
    ]
  }
  function loft(a: Vec[], b: Vec[], coating: number, side = coating) {
    for (let i = 0; i < a.length; i++) {
      const next = (i + 1) % a.length
      face(i % 4 === 0 ? side : coating, [a[i], b[i], b[next], a[next]])
    }
  }
  const base = ring(bus ? 0.262 : 0.171, -length + 0.183, length - 0.107, width - 0.08, 0.196)
  const shoulder = bus ? 1.226 : van ? 1.218 : suv ? 1.021 : 0.868
  const bumper = ring(bus ? 0.54 : 0.398, -length, length, width, 0.174)
  const lip = ring(shoulder - 0.207, -length + 0.028, length - 0.068, width, 0.169)
  const belt = ring(
    shoulder,
    -length + 0.114,
    length - (bus ? 0.113 : van ? 0.563 : 0.911),
    width - 0.049,
    0.186
  )
  const back = -length + (bus ? 0.069 : van ? 0.163 : suv ? 0.483 : 1.38)
  // A saloon has a separate boot lid. On SUVs the rear glass extends to the lip.
  const sill =
    bus || van
      ? belt
      : ring(shoulder + 0.038, -length + (suv ? 0.169 : 0.631), length - 0.979, width - 0.061, 0.165)
  const front = length - (bus ? 0.211 : van ? 1.095 : 1.637)
  const w = width - (bus ? 0.033 : van ? 0.09 : 0.18)
  const gutter = ring(tailgate - 0.096, back, front, w, 0.145)
  const roof = ring(tailgate, back + 0.126, front - 0.106, w - 0.073, 0.154)
  face(tyre, base)
  loft(base, bumper, trim)
  loft(bumper, lip, enamel)
  loft(lip, belt, enamel)
  if (sill !== belt) loft(belt, sill, enamel)
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    const pillar = i % 2 === 1
    const solid = van && i !== 6
    face(solid || pillar ? enamel : panes, [sill[i], gutter[i], gutter[j], sill[j]])
  }
  loft(gutter, roof, enamel)
  face(enamel, roof)
  if (detailed && !bus) {
    const rear = (u: number, v: number, extra = 0.012): Vec => [
      sill[2][0] * (1 - v) + back * v - extra,
      sill[2][1] * (1 - v) + (tailgate - 0.096) * v,
      u * (sill[2][2] * (1 - v) + gutter[2][2] * v),
    ]
    const strip = (m: number, x: number, w: number, lo: number, hi: number, up?: number) =>
      face(m, [rear(x - w, lo, up), rear(x + w, lo, up), rear(x + w, hi, up), rear(x - w, hi, up)])
    if (van) {
      strip(trim, 0, 0.011, 0, 1)
      strip(trim, 0.19, 0.121, 0.29, 0.321)
    } else {
      // Frit band, pillars, defroster grid and high-mounted brake lamp.
      strip(trim, 0, 1, 0, 0.083)
      strip(trim, 0, 1, 0.9, 1)
      for (const side of sides) strip(trim, side * 0.966, 0.044, 0.06, 0.946)
      strip(lensRed, 0, 0.26, 0.904, 0.969, 0.018)
      for (let k = 0; k < 4; k++) strip(trim, 0, 0.94, 0.224 + 0.156 * k, 0.234 + 0.156 * k)
      if (suv) {
        face(tyre, [
          rear(-0.618, 0.146, 0.03),
          rear(0.272, 0.169, 0.03),
          rear(0.272, 0.213, 0.03),
          rear(-0.618, 0.184, 0.03),
        ])
        const wing = ring(tailgate - 0.055, back - 0.146, back + 0.14, w, 0.049)
        const cap = ring(tailgate + 0.01, back - 0.127, back + 0.174, w - 0.055, 0.036)
        loft(wing, cap, enamel)
        face(enamel, cap)
      }
    }
    end(trim, -length - 0.002, 0.52, 0, 0.511, 0.197)
    end(brightwork, -length - 0.009, 0.742, 0, 1.013, 0.044)
    end(trim, -length - 0.022, 0.705, 0, 0.13, 0.109)
    end(brightwork, -length - 0.024, 0.707, 0, 0.098, 0.072)
    end(trim, -length - 0.013, 0.382, 0, 1.534, 0.058)
    end(tyre, length + 0.009, 0.537, 0, 0.92, 0.223)
    for (const h of [0.476, 0.548, 0.62]) end(brightwork, length + 0.012, h, 0, 0.879, 0.018)
    for (const side of sides) {
      end(plate, side * (length + 0.027), 0.511, 0, 0.378, 0.137)
      end(trim, side * (length + 0.029), 0.554, 0, 0.356, 0.018)
      for (let j = -3; j <= 3; j++) end(trim, side * (length + 0.031), 0.502, 0.038 * j, 0.021, 0.047)
    }
  }
  if (bus || kind === 'taxi') {
    const d = bus ? 1.813 : 0.474,
      s = bus ? 0.8 : 0.226,
      h = bus ? 0.288 : 0.323
    const q = ring(tailgate - 0.014, -d, d, s, 0.072)
    const top = ring(tailgate + h, -d + 0.06, d - 0.05, s * 0.917, 0.061)
    loft(q, top, bus ? brightwork : sign)
    face(bus ? brightwork : sign, top)
  }
  const axle = bus ? 0.508 : van ? 0.387 : 0.34
  for (const side of sides) {
    const e = width * side
    if (detailed && !bus) {
      const y = van ? 0.714 : suv ? 0.721 : 0.641
      end(trim, length + 0.001, 0.647, e * 0.667, width * 0.433, 0.167)
      end(headlight, length + 0.007, 0.665, e * 0.665, width * 0.349, 0.078)
      end(running, length + 0.009, 0.619, e * 0.674, width * 0.351, 0.026)
      end(lensRed, -length - 0.013, y, e * 0.678, width * 0.455, 0.187)
      end(tail, -length - 0.018, y + 0.046, e * 0.674, width * 0.412, 0.054)
      end(tail, -length - 0.019, y - 0.015, e * 0.748, width * 0.251, 0.033)
      end(brightwork, -length - 0.02, y - 0.054, e * 0.57, width * 0.197, 0.028)
      end(lensRed, -length - 0.009, 0.407, e * 0.744, 0.202, 0.036)
      end(tyre, -length + 0.024, 0.266, e * 0.677, 0.144, 0.072)
      panel(lensRed, -length + 0.266, y, e * 1.001, 0.246, 0.123)
      panel(trim, 0.04, 0.392, e * 1.002, 2.053, 0.049)
      if (suv) {
        const railLow = ring(tailgate - 0.02, back + 0.316, front - 0.226, 0.029, 0.012)
        const railTop = ring(tailgate + 0.046, back + 0.389, front - 0.308, 0.028, 0.013)
        for (const a of [...railLow, ...railTop]) a[2] += (w - 0.142) * side
        loft(railLow, railTop, trim)
        face(brightwork, railTop)
      }
    } else {
      end(headlight, length - 0.003, bus ? 0.755 : 0.623, e * 0.65, width * 0.424, bus ? 0.209 : 0.093)
      end(
        tail,
        -length - 0.025,
        bus ? 0.84 : suv ? 0.736 : 0.645,
        e * 0.697,
        width * 0.417,
        bus ? 0.408 : 0.104
      )
    }
    if (bus) {
      panel(livery, 0, 0.863, e * 1.009, 2 * length - 0.38, 0.434)
      for (let k = 0; k < 8; k++) {
        const x = -length + 0.588 + k * 1.475
        panel(trim, x, 1.939, e * 0.971, 0.118, 1.611)
      }
      end(sign, length - 0.051, 2.674, 0, 1.812, 0.304)
      panel(panes, 0, 2.146, e * 0.977, length * 2 - 0.583, 1.435)
    }
    if (detailed) {
      for (const s of sides) {
        const x = s === 1 ? front : back
        const k = s === 1 ? length - (van ? 0.563 : 0.911) : -length + 0.114
        face(enamel, [
          [k, shoulder, (width - 0.045) * side],
          [k - s * 0.079, shoulder, (width - 0.044) * side],
          [x - s * 0.128, tailgate - 0.096, (w + 0.009) * side],
          [x, tailgate - 0.096, (w + 0.009) * side],
        ])
      }
      if (van) {
        panel(panes, front - 0.189, 1.61, e * 0.958, 0.932, 0.668)
        panel(brightwork, -0.919, 1.69, e * 0.968, 2.92, 0.043)
      } else if (!bus) {
        const k = kind === 'saloon' ? 1 : 2
        for (let i = 0; i < k; i++) {
          const x = front - (front - back) * ((i + 1) / (k + 1))
          face(trim, [
            [x - 0.05, shoulder, (width - 0.044) * side],
            [x + 0.052, shoulder, (width - 0.044) * side],
            [x + 0.061, tailgate - 0.095, (w + 0.008) * side],
            [x - 0.062, tailgate - 0.095, (w + 0.008) * side],
          ])
        }
        for (const j of sides)
          panel(brightwork, -0.569 + j * 0.602, shoulder - 0.146, e * 1.003, 0.165, 0.044)
      }
      const low = ring(shoulder + 0.008, front - 0.06, front + 0.136, 0.115, 0.039)
      const high = ring(shoulder + 0.157, front - 0.057, front + 0.12, 0.112, 0.05)
      for (const a of [...low, ...high]) a[2] += e * 1.066
      loft(low, high, trim)
      face(enamel, high)
      if (bus) end(plate, side * (length + 0.018), 0.792, 0, 0.418, 0.155)
    }
    for (const a of sides) {
      const cx = a * length * (bus ? 0.619 : van ? 0.648 : 0.637)
      const circle = (radius: number, z: number): Vec[] =>
        Array.from({ length: detailed ? 12 : 7 }, (_, i) => {
          const b = (i * Math.PI * 2) / (detailed ? 12 : 7)
          return [cx + radius * Math.cos(b), axle + radius * Math.sin(b), z]
        })
      const rim = circle(axle, e + side * 0.048)
      face(tyre, rim)
      face(brightwork, circle(axle * 0.593, e + side * 0.058))
      if (detailed) {
        loft(rim, circle(axle, e - side * 0.218), tyre)
        face(trim, circle(axle * 0.489, e + side * 0.063))
        for (let j = 0; j < 6; j++) {
          const spoke = (r: number, b: number): Vec => [
            cx + axle * r * Math.sin(b),
            axle * (1 + r * Math.cos(b)),
            e + side * 0.066,
          ]
          const a = (j * Math.PI) / 3
          face(brightwork, [
            spoke(0.146, a - 0.25),
            spoke(0.51, a - 0.094),
            spoke(0.51, a + 0.094),
            spoke(0.146, a + 0.25),
          ])
        }
        face(brightwork, circle(axle * 0.19, e + side * 0.069))
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('finish', new T.Float32BufferAttribute(surface, 1))
  g.computeVertexNormals()
  return g
}

const vertex = `
attribute float finish;
attribute float coverage;
varying float opacity;
varying vec3 base;
varying vec3 n;
varying vec3 direction;
varying float kind;
varying float lights;
void main(){
  vec4 p=instanceMatrix*vec4(position,1.);
  opacity=coverage;
  base=abs(instanceColor);
  lights=step(.0,instanceColor.r);
  kind=finish;
  n=normalize(mat3(instanceMatrix)*normal);
  direction=cameraPosition*500.-p.xyz;
  gl_Position=projectionMatrix*modelViewMatrix*p;
}`
const pixel = `
varying vec3 base;
varying vec3 n;
varying vec3 direction;
varying float kind;
varying float lights;
varying float opacity;
uniform vec3 compass;
uniform vec3 skyColor;
uniform float sun;
uniform float dusk;
uniform float visibility;
uniform float cinema;
void main(){
  // Screen-door fades hide a clipped street end or a car that would
  // intersect a free camera without ever scaling the vehicle down.
  if(opacity<.999 && opacity<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
  vec3 eye=normalize(direction);
  vec3 norm=dot(n,eye)<0.?-n:n;
  vec3 r=reflect(-eye,norm);
  float glint=pow(max(0.,dot(r,compass)),74.);
  float light=max(0.,dot(norm,compass));
  float wash=smoothstep(-.25,.38,r.y);
  vec3 color=base;
  float glow=0.;
  if(kind>10.5){color=vec3(1.,.81,.446);glow=lights*.721;}
  else if(kind>9.5){color=vec3(.989,.795,.266);glow=.382;}
  else if(kind>8.5){color=vec3(.714,.028,.017);glow=lights*.494;}
  else if(kind>7.5)color=vec3(.11,.421,.772);
  else if(kind>6.5)color=vec3(.105,.142,.181);
  else if(kind>5.5){color=vec3(1.,.734,.206);glow=lights*.5;}
  else if(kind>4.5){color=vec3(1.,.139,.061);glow=lights*.956;}
  else if(kind>3.5){color=vec3(1.,.964,.792);glow=lights*.994;}
  else if(kind>2.5)color=vec3(.68,.724,.752);
  else if(kind>1.5)color=vec3(.057,.082,.096);
  else if(kind>.5)color=vec3(.066,.119,.163);
  vec3 c=color*mix(vec3(.331,.391,.471),vec3(.704,.72,.74),sun);
  c+=color*light*(sun*.366+dusk*vec3(.531,.323,.19));
  if(kind<1.5||abs(kind-3.)<.43){
    c+=glint*vec3(.953,.824,.622)*(.126+.761*sun);
    // The neighbouring facades slide across the glass as the car moves.
    // The reflected skyline is deliberately approximate, so a whole block
    // of cars can share one draw call without a cube camera per vehicle.
    vec3 hit=cameraPosition*500.-direction+23.*r;
    vec2 uv=vec2(hit.x*.26+hit.z*.17,hit.y*.322);
    float column=floor(uv.x*.267);
    float height=2.7+6.1*fract(sin(column*1.783)*82.12);
    vec2 window=abs(fract(uv)-.5);
    float pane=1.-smoothstep(.279,.398,max(window.x,window.y));
    float roof=smoothstep(height-.29,height+.014,uv.y);
    float grazing=pow(1.-clamp(dot(eye,norm),0.,1.),3.);
    vec3 glass=mix(vec3(.084,.137,.184),vec3(.219,.308,.38),pane)*(.578+sun*.53);
    vec3 cloud=mix(skyColor,vec3(.19,.326,.47),.53+.318*wash)*(.455+.435*sun);
    vec3 env=mix(glass,cloud,roof)+skyColor*(.076+.104*dusk)*wash;
    float gloss=(kind>.5 ? .168:.086)+.236*grazing;
    if(kind>.5 && kind<1.5)gloss=.562+.365*grazing;
    c+=env*gloss;
  }
  c=mix(c,color,glow);
  float haze=1.-exp(-max(0.,length(direction)-40.)/visibility);
  c=mix(c,skyColor,haze*.78*cinema);
  gl_FragColor=vec4(mix(c,pow(max(c,vec3(.0001)),vec3(2.2)),cinema),1.);
}`

const paint = [
  0x314357, 0xf7f6f2, 0xbfcbd0, 0x99413c, 0x41474f, 0x65727f, 0x263031, 0xecf0f6, 0x536c88, 0xc0c0b6,
  0x297075, 0x293442, 0x623441, 0xffac19,
].map((h) => new T.Color(h).convertLinearToSRGB())

// Contact shadows and pools of light on the road. Keep this batch out of
// the mirror pass to avoid projecting lamp pools into the wet reflection.
function pools(u: CityUniforms) {
  const geo = new T.PlaneGeometry(1, 1)
  geo.rotateX(-Math.PI / 2)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: u,
    vertexShader: `varying vec3 meter;
      varying float opacity;
      void main(){
        meter=vec3(position.xz,instanceColor.r);
        opacity=instanceColor.g;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 meter;
      varying float opacity;
      uniform float sun;
      uniform float cinema;
      void main(){
        vec2 q=meter.xy;
        vec2 core=abs(q-vec2(-.078,0.))*vec2(4.051,4.52);
        float contact=1.-smoothstep(.53,1.301,length(core*core));
        float rear=1.-smoothstep(.02,.158,length((q+vec2(.329,.0))*vec2(1.,.618)));
        float lamp=1.-smoothstep(.02,.292,length((q-vec2(.145,.0))*vec2(.83,1.158)));
        float glow=max(lamp,rear)*(1.-sun*.894)*meter.z;
        vec3 color=mix(vec3(.989,.717,.374),vec3(.841,.082,.019),step(lamp,rear));
        gl_FragColor=vec4(color*glow*(.849-.365*cinema),(contact*.545+glow*.423)*opacity);
      }`,
  })
  const batch = new T.InstancedMesh(geo, mat, 301)
  batch.frustumCulled = false
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return batch
}
export function vehicles(atlas: Atlas, u: CityUniforms) {
  const lanes = roadNetwork(atlas.roads)
  const entrances = districts.flatMap((a) => a.gates.map((g) => doorway(g, atlas)))
  const group = new T.Group()
  group.scale.setScalar(0.002)
  const surface = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: pixel,
    side: T.DoubleSide,
    uniforms: u,
  })
  const types: Body[] = ['saloon', 'suv', 'taxi', 'delivery', 'bus']
  const sizes = [4.606, 4.792, 4.792, 5.83, 11.822]
  const all = [true, false].flatMap((close) =>
    types.map((kind, i) => {
      const mesh = new T.InstancedMesh(coachwork(kind, close), surface, close ? 78 : i === 0 ? 488 : 222)
      mesh.geometry.setAttribute(
        'coverage',
        new T.InstancedBufferAttribute(new Float32Array(mesh.count), 1).setUsage(T.DynamicDrawUsage)
      )
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      return mesh
    })
  )
  const pool = pools(u)
  group.add(...all, pool)
  const matrix = new T.Matrix4(),
    scale = new T.Vector3(),
    color = new T.Color()
  const origin = { x: Infinity, z: Infinity, r: -1 }
  let active: Road[] = [],
    standing: Vehicle[] = []
  const parking = new WeakMap<Road, Vehicle[]>()
  let cx = 0,
    cz = 0,
    r = 0,
    low = false
  // Cull by an oriented view in perspective. Keep a margin for steering.
  const projected = new T.Matrix4()
  const point = new T.Vector3()
  let lens: T.PerspectiveCamera | undefined
  function place(q: Vehicle) {
    const dx = q.x - cx,
      dz = q.z - cz,
      d2 = dx * dx + dz * dz
    const level = q.level ?? 0.153
    if (d2 > r * r || q.scale < 0.03) return
    if (lens) {
      point.set(q.x * 0.002, (level + 1) * 0.002, q.z * 0.002).applyMatrix4(projected)
      const margin = d2 < 225 ? 2.069 : 1.221
      if (point.z > 1 || point.z < 0 || Math.abs(point.x) > margin || Math.abs(point.y) > margin) return
    }
    const d = Math.sqrt(d2)
    const id = q.paint >>> 5
    const k = q.parked
      ? id % 6 < 4
        ? 0
        : 1
      : q.bus && id % 21 === 3
        ? 4
        : id % 6 === 1
          ? 2
          : id % 10 === 6
            ? 3
            : id % 3 === 2
              ? 1
              : 0
    const pick = k + (d < 69 && !low ? 0 : 5)
    const mesh = all[pick]
    if (mesh.count >= mesh.instanceMatrix.count) return
    // Clip the drivers around the viewer while walking. Keep the default
    // entrance camera and an elevated crossing free of passing roofs.
    const room =
      lens && Math.abs(lens.position.y - level * 0.002) < 0.008
        ? clamp((d - (k === 4 ? 8.5 : 3.8)) * 0.23, 0, 1)
        : 1
    const opacity = q.scale * room * clamp((r - d) * 0.019, 0, 1)
    if (opacity <= 0.012) return
    matrix.makeRotationY(-q.angle).setPosition(q.x, level, q.z)
    mesh.geometry.getAttribute('coverage').setX(mesh.count, opacity)
    mesh.setMatrixAt(mesh.count, matrix)
    color.copy(paint[k === 2 ? 13 : k >= 3 ? 1 : id % 13])
    if (q.parked) color.r *= -1
    mesh.setColorAt(mesh.count++, color)
    if (d < 199 && !low && pool.count < pool.instanceMatrix.count) {
      matrix
        .makeRotationY(-q.angle)
        .scale(scale.set(sizes[k] * 2.363, 1, k === 4 ? 6.37 : 4.864))
        .setPosition(q.x + Math.cos(q.angle) * 0.863, level + 0.025, q.z + Math.sin(q.angle) * 0.863)
      pool.setMatrixAt(pool.count, matrix)
      pool.setColorAt(pool.count++, color.setRGB(q.parked ? 0 : 1, opacity, 0))
    }
  }
  const refresh = (x: number, z: number) => {
    Object.assign(origin, { x, z, r })
    const distance = (a: Road) => Math.hypot(a.x - x, a.z - z) - a.length * 0.42
    active = atlas
      .around(x, z, r + 218)
      .flatMap((c) => c.roads)
      .filter((a) => lanes.has(a) && distance(a) < r + 128)
      .sort((a, b) => distance(a) - distance(b))
    standing = yardParking.filter((v) => Math.hypot(x - v.x, z - v.z) < r + 104)
    for (const road of active) {
      let cars = parking.get(road)
      if (!cars) {
        cars = curbside(road).filter(
          (q) =>
            !columns.some((p) => Math.abs(p.x - q.x) < 4 && Math.hypot(p.x - q.x, p.z - q.z) < 3.12) &&
            !entrances.some((p) => Math.abs(p.x - q.x) < 9 && Math.hypot(p.x - q.x, p.z - q.z) < 8.43)
        )
        parking.set(road, cars)
      }
      standing.push(...cars)
    }
  }
  const streams = [...all, pool]
  function move(x: number, z: number, t: number, view?: T.PerspectiveCamera) {
    group.visible = u.radius.value > 250 && (!view || view.position.y < 1.98)
    if (!group.visible) return
    cx = x
    cz = z
    lens = view
    if (view) projected.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
    low = !view || view.position.y > 0.239
    r = Math.min(view ? (low ? 705 : 488) : 471, u.radius.value * 0.867)
    if (Math.abs(r - origin.r) > 57 || Math.hypot(x - origin.x, z - origin.z) > 89) refresh(x, z)
    for (const batch of streams) batch.count = 0
    bridgeTraffic(x, z, r, t, place)
    for (const road of active) {
      trafficAt(lanes, road, t, place)
    }
    for (const q of standing) place(q)
    for (const batch of streams) {
      batch.visible = batch.count > 0
      if (!batch.visible) continue
      const coverage = batch.geometry.getAttribute('coverage')
      if (coverage) coverage.needsUpdate = true
      for (const a of [batch.instanceMatrix, batch.instanceColor!]) {
        a.clearUpdateRanges()
        a.addUpdateRange(0, batch.count * a.itemSize)
        a.needsUpdate = true
      }
    }
  }
  return {
    group,
    pool,
    move,
    dispose() {
      for (const a of streams) {
        a.dispose()
        a.geometry.dispose()
      }
      pool.material.dispose()
      surface.dispose()
      group.clear()
    },
  }
}
