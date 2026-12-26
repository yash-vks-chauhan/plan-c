import * as T from 'three'
import { windField } from './breeze'
import { random } from './model'
import { grid, union } from '../../src/places'
import type { Specimen } from './grove'

// Grass blades, shade plants and the odd loose leaf under the nearest
// canopies. This layer is illustrative, separate from the tree inventory.
function planting(plot: boolean | 'planter') {
  const rand = random(plot ? 41271 : 410013)
  const p: number[] = [],
    c: number[] = [],
    idx: number[] = []
  function patch(
    x: number,
    z: number,
    y: number,
    angle: number,
    len: number,
    width: number,
    rise: number,
    kind: number,
    seed: number
  ) {
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    const start = p.length / 3
    function point(t: number, u: number, h: number, light: number) {
      p.push(x + dx * t * len - dz * u * width, y + h, z + dz * t * len + dx * u * width)
      c.push(kind, t, seed, light)
    }
    point(0, 0, 0, 0.411)
    point(0.424, 1, rise * 0.722, 0.874)
    point(1, 0, rise, 1.148)
    if (kind === 1) {
      idx.push(start, start + 1, start + 2)
    } else {
      point(0.436, -1, rise * 0.787, 0.716)
      point(0.478, 0, rise * 0.889 + 0.221 * width, 0.995)
      for (let i = 0; i < 4; i++) idx.push(start + i, start + ((i + 1) % 4), start + 4)
    }
  }
  const finish = () => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('blade', new T.Float32BufferAttribute(c, 4))
    g.setIndex(idx)
    return g
  }
  if (plot === 'planter') {
    for (let j = 0; j < 28; j++) {
      const x = ((j % 7) - 3) * 0.159 + (rand() - 0.5) * 0.08
      const z = (Math.floor(j / 7) - 1.5) * 0.118
      for (let i = 0; i < 8; i++) {
        const a = (j + i) * 2.39996
        const h = 0.141 + rand() * 0.24
        patch(x, z, 0, a, 0.256 - 0.327 * h, 0.026 + 0.036 * rand(), h, 5, rand())
      }
      if (rand() > 0.62) continue
      const h = 0.282 + rand() * 0.243
      const tint = rand()
      patch(x, z, 0, j, 0.01, 0.01, h, 5, 0.241)
      for (let k = 0; k < 7; k++) patch(x, z, h, j + k * 0.897, 0.064, 0.026, 0.027 * rand(), 6, tint)
      for (let k = 0; k < 4; k++) patch(x, z, h + 0.012, k * 1.571, 0.022, 0.019, 0.012, 7, rand())
    }
    return finish()
  }
  if (plot) {
    // Cut grass breaks into small tufts around the exposed roots.
    for (let j = 0; j < 92; j++) {
      const a = j * 2.39996,
        r = 0.34 + rand() * 1.659
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r
      for (let i = 0; i < 9; i++)
        patch(
          x + 0.21 * rand(),
          z + 0.21 * rand(),
          0.003,
          i * 2.39996 + a,
          0.057 + rand() * 0.118,
          0.008 + rand() * 0.018,
          0.035 + rand() * 0.142,
          1,
          rand()
        )
    }
    for (let j = 0; j < 13; j++) {
      const r = 0.508 + rand() * 0.725
      const a = 2.39996 * j,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r
      for (let i = 0; i < 16; i++) {
        const h = rand() * 0.385 + 0.161
        patch(x, z, 0.014, a + i * 2.39996, 0.53 * (0.889 - h), 0.024 + rand() * 0.061, h, 2, rand())
      }
    }
  }
  // Dry leaves in the curb and among the grass. A few flutter down
  // several seconds apart, once for each coherent gust.
  for (let i = 0; i < (plot ? 52 : 14); i++) {
    const a = 2.39996 * i,
      r = 0.517 + rand() * (plot ? 1.47 : 1.092)
    const s = 0.066 + rand() * 0.142
    patch(
      r * Math.cos(a),
      r * Math.sin(a),
      plot ? 0.018 : 0.012,
      a * 0.237,
      s,
      s * 0.346,
      0.008,
      3,
      rand()
    )
  }
  for (let i = 0; i < 4; i++) {
    const s = 0.143 + rand() * 0.091
    patch(-s * 0.5, 0, 0.035, i * 2.14973, s, s * 0.358, 0.004, 4, (i + rand() * 0.29) / 4)
  }
  return finish()
}
const vert = `
  ${windField}
  uniform float clock;
  uniform float sun;
  uniform float dusk;
  uniform vec4 promenade;
  attribute vec4 blade;
  varying vec3 rgb;
  void main(){
    vec3 base=instanceMatrix[3].xyz;
    float seed=fract(dot(base.xz,vec2(.823,.4234)));
    float phase=front(base.xz);
    float gust=strength(clock,phase);
    vec2 breeze=air(clock,phase);
    float k=blade.x;
    vec3 v=position;
    vec3 hue=vec3(.0);
    if(k>4.5){
      hue=mix(vec3(.029,.216,.127),vec3(.511,.727,.206),blade.z);
      if(k>5.5)hue=mix(vec3(.976,.235,.121),vec3(1.,.952,.733),fract(blade.z+seed));
      if(k>6.5)hue=vec3(.965,.623,.014);
    }else if(k<2.5){
      float bright=blade.z*.669+seed*.331;
      hue=mix(vec3(.057,.164,.087),vec3(.521,.611,.213),bright);
      if(k>1.5){
        v.y*=.644+.361*seed;
        if(seed<.439)v*=0.;
        else hue=mix(vec3(.041,.15,.118),vec3(.344,.537,.148),bright);
      }
    }else{
      hue=mix(vec3(.382,.238,.089),vec3(.821,.637,.209),blade.z);
      if(k>3.5){
        // Phase-lock the release to the front passing this tree. Stagger
        // blades over three cycles so most of the air stays clear.
        float t=fract((clock*.44-phase*.554-.788)/18.84956+floor(blade.z*4.)/3.+seed*.02);
        float fall=smoothstep(.01,.133,t);
        float u=clock*(4.74+blade.z)+seed*6.283;
        float rock=.76*sin(u);
        v.xy=mat2(cos(rock),sin(rock),-sin(rock),cos(rock))*v.xy;
        v*=smoothstep(.0,.008,t)*(1.-smoothstep(.118,.141,t));
        float wander=phase+blade.z*6.28;
        v.y+=4.851*(1.-fall)+.151*(1.-fall)*sin(u);
        v.xz+=vec2(cos(wander),sin(wander))*(1.2+.65*sin(u*.263))
             +breeze*fall*(1.02+.54*gust);
      }
    }
    vec3 p=(instanceMatrix*vec4(v,1.)).xyz;
    if(k>4.5){
      p.xz+=breeze*(.183+.043*sin(clock*4.31+v.z*2.923))*gust*v.y;
    }else if(k<2.5){
      p.xz+=breeze*(.152+.077*sin(clock*4.31+p.z*2.923))*gust*v.y*blade.y;
      vec2 lane=(p.xz-promenade.xy);
      vec2 walk=abs(vec2(dot(lane,promenade.zw),dot(lane,vec2(-promenade.w,promenade.z))));
      float border=min(max(walk.x-3.51,walk.y-91.75),max(walk.x-48.176,walk.y-3.18));
      p.y=base.y+(p.y-base.y)*smoothstep(.0,.237,border);
    }
    rgb=hue*blade.w*(k>4.5?.816+sun*.253:.371+sun*.604+dusk*.233);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`
const frag = `
  varying vec3 rgb;
  uniform float linear;
  void main(){
    gl_FragColor=vec4(linear>.5?pow(rgb,vec3(2.2)):rgb,1.);
  }`
export function flowerBoxes(group: T.Group, count: number) {
  const uniforms = {
    clock: { value: 0 },
    sun: { value: 0 },
    dusk: { value: 0 },
    linear: { value: 1 },
    promenade: { value: new T.Vector4() },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: vert,
    fragmentShader: frag,
    side: T.DoubleSide,
  })
  const flowers = new T.InstancedMesh(planting('planter'), material, count)
  flowers.frustumCulled = false
  flowers.count = 0
  group.add(flowers)
  return {
    clear() {
      flowers.count = 0
    },
    place(m: T.Matrix4) {
      flowers.setMatrixAt(flowers.count++, m)
      flowers.instanceMatrix.needsUpdate = true
    },
    move(time: number, day: number) {
      uniforms.clock.value = time
      uniforms.sun.value = day
    },
    dispose() {
      flowers.dispose()
      flowers.geometry.dispose()
      material.dispose()
    },
  }
}
export function understory() {
  const uniforms = {
    clock: { value: 0 },
    sun: { value: 0 },
    dusk: { value: 0 },
    linear: { value: 0 },
    promenade: { value: new T.Vector4(union.x, union.z, Math.cos(grid), Math.sin(grid)) },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: vert,
    fragmentShader: frag,
    side: T.DoubleSide,
  })
  const group = new T.Group()
  const grass = new T.InstancedMesh(planting(true), material, 64)
  const curb = new T.InstancedMesh(planting(false), material, 48)
  grass.count = curb.count = 0
  grass.frustumCulled = curb.frustumCulled = false
  group.add(grass, curb)
  const mat = new T.Matrix4()
  function plant(meadow: Specimen[], alongRoad: Specimen[]) {
    for (const [mesh, list] of [
      [grass, meadow],
      [curb, alongRoad],
    ] as const) {
      mesh.count = Math.min(mesh.instanceMatrix.count, list.length)
      for (let i = 0; i < mesh.count; i++) {
        const item = list[i]
        const scale = Math.min(1.183, 0.571 + 0.102 * item.r)
        mat.makeRotationY(item.seed)
        mat.scale(new T.Vector3(scale, scale, scale))
        mat.setPosition(item.x, item.y ?? 0.12, item.z)
        mesh.setMatrixAt(i, mat)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  function update(time: number, sun: number, dusk: number, film: boolean) {
    uniforms.clock.value = time
    uniforms.sun.value = sun
    uniforms.dusk.value = dusk
    uniforms.linear.value = film ? 1 : 0
  }
  return {
    group,
    plant,
    update,
    dispose() {
      for (const m of [grass, curb]) {
        m.geometry.dispose()
        m.dispose()
      }
      material.dispose()
      group.clear()
    },
  }
}
