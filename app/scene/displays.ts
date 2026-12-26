import * as T from 'three'
import { flowerBoxes } from './understory'
import { random } from './model'

// Two depths of merchandise share a sheet. Intersect the viewing ray with
// the room and the nearer counter in the shop's local coordinates. The
// entire block fits in one batch, including the lights in the transoms.
const rows = 8
function artwork() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = rows * 224
  const c = canvas.getContext('2d')!
  const rect = (x: number, y: number, w: number, h: number, col: string) => {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  const oval = (x: number, y: number, r: number, h: number, col: string, a = 0) => {
    c.fillStyle = col
    c.beginPath()
    c.ellipse(x, y, r, h, a, 0, Math.PI * 2)
    c.fill()
  }
  const bulb = (x: number, y: number, r: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r * 6)
    g.addColorStop(0, '#fff7cb')
    g.addColorStop(0.31, '#ffc88299')
    g.addColorStop(1, '#ff943700')
    c.fillStyle = g
    c.fillRect(x - r * 6, y - r * 6, r * 12, r * 12)
    oval(x, y, r * 0.82, r, '#fffae2')
  }
  for (let i = 0; i < rows; i++) {
    const rand = random(1231 + i * 3187)
    const pick = (p: string[]) => p[Math.floor(rand() * p.length)]
    const best = ['#d17839', '#c6462a', '#d9954f', '#7a9795', '#97493f', '#367266', '#e8b867', '#ffe0b4']
    const book = i === 1,
      florist = i === 3,
      food = i === 4 || i === 6,
      cafe = i === 2
    const trim = pick(['#563429', '#693a23', '#412e28', '#305451'])
    c.save()
    c.translate(0, i * 224)
    c.beginPath()
    c.rect(0, 0, 1024, 224)
    c.clip()
    const light = c.createLinearGradient(0, 0, 0, 224)
    light.addColorStop(0, '#f8c581')
    light.addColorStop(0.42, florist ? '#d3d4a3' : '#f5d09e')
    light.addColorStop(1, '#543225')
    c.fillStyle = light
    c.fillRect(0, 0, 512, 224)
    rect(0, 25, 512, 5, trim)
    for (let s = 0; s < 5; s++) {
      const x = 8 + s * 100
      if ((s === 2 || s === 1) && (cafe || food)) {
        // Hand-lettered menu rails, represented by pen strokes at this scale.
        rect(x, 41, 92, 78, '#6a3e2e')
        rect(x + 3, 44, 86, 72, '#2d3c38')
        rect(x + 19, 51, 52, 3, '#f2c977')
        for (let j = 0; j < 8; j++) {
          rect(x + 9, 62 + j * 6, 24 + rand() * 32, 2, '#e9d8b9')
          rect(x + 76, 62 + j * 6, 7, 2, '#f6dfb2')
        }
      } else {
        rect(x, 35, 94, 125, trim)
        for (let j = 0; j < 4; j++) {
          const y = 39 + 30 * j
          rect(x + 4, y, 86, 26, '#94644a')
          for (let k = x + 5; k < x + 85;) {
            const w = book ? rand() * 4 + 3 : 10
            const h = 11 + rand() * 13
            const col = pick(best)
            rect(k, y + 26 - h, w, h, col)
            rect(k, y + 29 - h, w, 2, '#ffdfb9')
            if (book) rect(k, y + 22, w, 1, '#ffdaae')
            else rect(k + 2, y + 21, w - 4, 3, '#f6e2be')
            k += w + 1
          }
          rect(x + 4, y, 86, 2, '#ffd99c')
        }
      }
      bulb(x + 46, 23, 6)
    }
    rect(0, 138, 512, 79, trim)
    for (let j = 0; j < 25; j++) rect(j * 21, 144, 17, 65, '#855039')
    rect(0, 136, 512, 6, '#e4934b')
    c.translate(512, 0)
    const plant = (x: number, y: number, r: number) => {
      for (let j = 0; j < 19; j++) {
        const a = (rand() - 0.5) * 2.65
        const b = (0.4 + 0.65 * rand()) * r
        oval(
          x + b * 0.78 * Math.sin(a),
          y - b * 0.87 * Math.cos(a),
          b * 0.24,
          b,
          pick(['#396044', '#386339', '#92a342', '#48632b', '#84b854']),
          a
        )
        if (florist && j % 2 === 0)
          oval(
            x + b * 1.34 * Math.sin(a),
            y - b * 1.51 * Math.cos(a),
            5,
            5,
            pick(['#ff8459', '#fbdc87', '#de4767'])
          )
      }
      rect(x - r * 0.54, y - r * 0.12, r * 1.08, r * 0.86, '#a95e3c')
      rect(x - r * 0.62, y - r * 0.17, r * 1.24, r * 0.18, '#ea9661')
    }
    for (let side = 0; side < 2; side++) {
      const x = side ? 323 : 21
      rect(x, 144, 168, 80, trim)
      rect(x - 2, 142, 172, 5, '#f8c777')
      rect(x + 2, 147, 164, 4, '#a87748')
      if (florist) for (let j = 0; j < 4; j++) plant(x + 21 + j * 40, 125, 18 + rand() * 16)
      else if (cafe) {
        plant(x + 23, 127, 20)
        for (let k = 0; k < 2; k++) {
          const u = x + 61 + k * 62
          rect(u, 126, 21, 16, '#f0dbb5')
          oval(u + 10, 126, 11, 3, '#a07341')
          rect(u - 5, 139, 29, 3, '#fff1c3')
          rect(u + 28, 117, 14, 26, trim)
          for (let j = 0; j < 4; j++) rect(u + 29, 121 + j * 4, 12, 1, '#d59d6a')
        }
      } else if (food) {
        rect(x + 7, 98, 153, 45, '#93412f')
        rect(x + 10, 101, 147, 39, '#5b392a')
        for (let j = 0; j < 10; j++) {
          const u = x + 23 + 29 * (j % 5),
            v = j < 5 ? 113 : 134
          oval(u, v, 12, 6, '#e8a148', -0.18)
          for (let k = -1; k <= 1; k++) oval(u + 5 * k, v - 2, 1, 3, '#fce89d', 0.38)
        }
        rect(x + 7, 118, 153, 3, '#e6bc7c')
        rect(x + 7, 100, 153, 2, '#fff3cc')
      } else {
        for (let k = 0; k < 5; k++) {
          const u = x + 5 + k * 32,
            v = 94 + rand() * 22
          rect(u, v, 25, 142 - v, pick(best))
          rect(u + 3, v + 3, 19, 6, '#f9e1ae')
          rect(u + 2, 133, 21, 5, trim)
        }
      }
      for (let j = 0; j < 2; j++) {
        const a = x + 41 + 81 * j,
          b = 49 + rand() * 25
        rect(a - 1, 0, 2, b, trim)
        bulb(a, b + 4, 7)
        oval(a, b - 2, 15, 10, trim)
        rect(a - 16, b, 32, 5, trim)
        rect(a - 16, b + 4, 32, 2, '#ffe5ad')
      }
    }
    c.restore()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.anisotropy = 4
  return tex
}

const vertex = `
varying vec2 at;
varying vec3 ray;
varying float row;
void main(){
  vec4 p=instanceMatrix*vec4(position,1.);
  vec3 diff=p.xyz-cameraPosition*500.;
  ray=vec3(dot(diff,instanceMatrix[0].xyz),diff.y,dot(diff,instanceMatrix[2].xyz));
  at=position.xy+vec2(0.,1.39);
  row=instanceColor.r;
  gl_Position=projectionMatrix*modelViewMatrix*p;
}`
const pixel = `
varying vec2 at;
varying vec3 ray;
varying float row;
uniform sampler2D sheet;
uniform float day;
vec4 imageAt(vec2 xy, float layer){
  vec2 q=clamp(xy/vec2(4.52,3.07)+vec2(.5,0.),.006,.994);
  return texture2D(sheet,vec2((q.x+layer)*.5,1.-(1.+row-q.y)*.125));
}
void main(){
  float u=abs(at.x);
  bool door=u<.417 && at.y>.916 && at.y<2.313;
  bool window=u>.675 && u<2.077 && abs(u-1.38)>.035 && at.y>1.147 && at.y<2.311 &&
    (at.y<2.019||at.y>2.091);
  if(!(door||window))discard;
  vec2 v=ray.xy/max(.01,-ray.z);
  vec2 wall=(vec2(sign(v.x)*2.26,1.535+sign(v.y)*1.535)-at)/
    (mix(vec2(-1.),vec2(1.),step(vec2(0.),v))*max(abs(v),.0001));
  float d=min(3.62,min(wall.x,wall.y));
  vec2 q=at+v*d;
  float side=step(wall.x,wall.y)*step(wall.x,3.61);
  if(side>.5) q.x=sign(q.x)*(d*1.24-2.24);
  vec3 color=imageAt(q,0.).rgb*(1.-.247*side);
  if(wall.y<min(wall.x,3.62)){
    color=v.y<0.?vec3(.406,.253,.179):vec3(.96,.78,.568);
  }
  vec4 display=imageAt(at+v*.61,1.);
  color=mix(color,display.rgb,display.a*step(.61,d));
  vec3 sight=normalize(ray);
  float fresnel=pow(1.+sight.z,2.4);
  float pane=step(.51,fract(3.7*sight.x+.086*at.x));
  vec3 tint=mix(vec3(.213,.313,.431),vec3(.422,.536,.612),day)+.084*pane;
  color=mix(color,tint,.098+.152*day+.471*fresnel);
  color+=.069*smoothstep(1.51,2.36,at.y);
  gl_FragColor=vec4(pow(max(color,vec3(.002)),vec3(2.2)),1.);
}`

export function interiors(group: T.Group, amount: number) {
  const boxes = flowerBoxes(group, amount)
  const sheet = artwork()
  const geometry = new T.PlaneGeometry(4.43, 2.26)
  const uniforms = { sheet: { value: sheet }, day: { value: 0 } }
  const material = new T.ShaderMaterial({ vertexShader: vertex, fragmentShader: pixel, uniforms })
  const panes = new T.InstancedMesh(geometry, material, amount)
  panes.frustumCulled = false
  group.add(panes)
  const pose = new T.Matrix4(),
    row = new T.Color()
  return {
    move(time: number, day: number) {
      uniforms.day.value = day
      boxes.move(time, day)
    },
    place(faces: { x: number; z: number; a: number; shop: number }[]) {
      boxes.clear()
      panes.count = 0
      for (const f of faces) {
        if (!f) continue
        const m = pose.makeRotationY(-f.a)
        m.setPosition(f.x - Math.sin(f.a) * 0.369, 1.39, f.z + Math.cos(f.a) * 0.369)
        panes.setMatrixAt(panes.count, m)
        panes.setColorAt(panes.count++, row.setRGB(f.shop, 0, 0))
        if (f.shop % 2 === 1) {
          m.setPosition(
            f.x - 1.53 * Math.cos(f.a) - 0.761 * Math.sin(f.a),
            0.695,
            f.z - 1.53 * Math.sin(f.a) + 0.761 * Math.cos(f.a)
          )
          boxes.place(m)
        }
      }
      panes.instanceMatrix.needsUpdate = true
      if (panes.instanceColor) panes.instanceColor.needsUpdate = true
    },
    dispose() {
      boxes.dispose()
      panes.dispose()
      material.dispose()
      sheet.dispose()
      geometry.dispose()
    },
  }
}
