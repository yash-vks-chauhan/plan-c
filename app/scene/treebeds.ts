import * as T from 'three'
// A single instanced ground mesh for the curb cuts. The circular opening
// leaves space for the roots. Some plots get guards, others a soil bed.
export type TreePit = { x: number; z: number; heading: number; r: number }
export function beds(max: number) {
  const sun = { value: 0 },
    linear = { value: 0 }
  const geo = new T.PlaneGeometry()
  const mat = new T.ShaderMaterial({
    uniforms: { sun, linear },
    vertexShader: `
    varying vec2 q;
    varying float kind;
    void main(){
      q=uv-.5;
      kind=fract((instanceMatrix[3].x+instanceMatrix[3].z)*.847);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }
  `,
    fragmentShader: `
    varying vec2 q;
    varying float kind;
    uniform float sun;
    uniform float linear;
    float grain(vec2 p){
      return fract(51.641*fract(dot(floor(p),vec2(.0616571,.00834715))));
    }
    float edge(float v,float w,float s){return 1.-smoothstep(w-s,w+s,abs(v));}
    void main(){
      vec2 a=q*vec2(1.26,1.);
      float r=length(a);
      float stone=max(abs(q.x),abs(q.y));
      float aa=clamp(fwidth(r),.001,.064);
      float soil=grain(a*135.);
      vec3 mulch=mix(vec3(.147,.09,.043),vec3(.354,.263,.158),soil);
      mulch*=.38+.62*smoothstep(.05,.313,r);
      vec3 iron=mix(vec3(.17,.22,.246),vec3(.315,.356,.332),soil);
      vec3 ground=mulch;
      if(kind<.674&&r>.237){
        float ring=edge(r-.243,.016,aa)+edge(r-.387,.018,aa);
        float slots=edge(fract(atan(a.x,a.y)*8.276)-.5,.119,min(.22,aa*5.));
        float grid=edge(fract(q.x*22.52)-.5,.152,min(.26,aa*7.));
        float ribs=min(1.,ring+(r<.391?slots:grid));
        ground=mix(mulch*.568,iron,ribs);
      }
      if(stone>.458)ground=iron*(stone>.478?1.09:.631);
      ground*=.565+.509*sun;
      gl_FragColor=vec4(linear>.5?pow(ground,vec3(2.2)):ground,1.);
    }
  `,
    side: T.DoubleSide,
  })
  const mesh = new T.InstancedMesh(geo, mat, max)
  mesh.frustumCulled = false
  mesh.count = 0
  const m = new T.Matrix4(),
    v = new T.Vector3(),
    rot = new T.Euler()
  const populate = (trees: TreePit[]) => {
    mesh.count = Math.min(trees.length, max)
    for (let i = 0; i < mesh.count; i++) {
      const a = trees[i]
      const width = Math.min(1.534, 0.913 + a.r * 0.147)
      m.makeRotationFromEuler(rot.set(-Math.PI * 0.5, -a.heading, 0, 'YXZ'))
      m.scale(v.set(width * 1.26, width, 1)).setPosition(a.x, 0.151, a.z)
      mesh.setMatrixAt(i, m)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  return {
    mesh,
    populate,
    update(day: number, film: boolean) {
      sun.value = day
      linear.value = film ? 1 : 0
    },
    dispose() {
      geo.dispose()
      mat.dispose()
      mesh.dispose()
    },
  }
}
