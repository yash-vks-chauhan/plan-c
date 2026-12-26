import * as T from 'three'
import type { CityUniforms } from './blocks'
import { full, random } from './model'

// The graphics are original artwork for this reconstruction. Paint the print
// surfaces once. Only the LED light patterns run in the animation loop.
const size = 480
function posters() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * 4
  const c = canvas.getContext('2d')!
  const rand = random(4226)
  const paper = '#fff6e7',
    ink = '#141925',
    gold = '#ffc955'
  for (let i = 0; i < 16; i++) {
    c.save()
    c.translate((i % 4) * size, Math.floor(i / 4) * size)
    c.scale(size / 512, size / 512)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    const rect = (color: string | CanvasGradient, x = 0, y = 0, w = 512, h = 512) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    const circle = (x: number, y: number, r: number, col: string) => {
      c.beginPath()
      c.arc(x, y, r, 0, full)
      c.fillStyle = col
      c.fill()
    }
    const txt = (
      s: string,
      y: number,
      w: number,
      h: number,
      color = paper,
      font = '900 104px Arial, sans-serif',
      x = 256
    ) => {
      c.save()
      c.font = font
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = color
      c.translate(x, y)
      c.scale(w / c.measureText(s).width, h / 78)
      c.fillText(s, 0, 5)
      c.restore()
    }
    const line = (x: number, y: number, u: number, v: number, t: number, col: string) => {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.lineWidth = t
      c.strokeStyle = col
      c.stroke()
    }
    const grad = (a: string, b: string, x = 0) => {
      const g = c.createLinearGradient(0, 0, x, 512)
      g.addColorStop(0, a)
      g.addColorStop(1, b)
      rect(g)
    }
    switch (i) {
      case 0:
        grad('#ff046c', '#ed2314', 217)
        for (let k = -330; k < 690; k += 37) line(k, 0, k + 271, 512, 8, '#ea2648')
        txt('THE CITY', 59, 265, 29)
        txt('NEVER', 182, 448, 126)
        txt('STOPS', 313, 453, 125)
        line(60, 413, 452, 413, 5, paper)
        txt('B R O A D W A Y', 452, 257, 19)
        break
      case 1:
        grad('#0a4571', '#05bedc', 262)
        for (let k = 0; k < 19; k++) {
          c.beginPath()
          c.ellipse(
            263 - 5 * Math.cos(k * 0.43) * k,
            263 + Math.sin(k * 0.31) * 53,
            88 + 10 * k,
            28 + 5 * k,
            k * 0.085,
            0,
            full
          )
          c.lineWidth = 5
          c.strokeStyle = k % 4 ? '#60f4fd' : '#fffbd7'
          c.stroke()
        }
        break
      case 2:
        rect(gold)
        c.beginPath()
        c.lineWidth = 36
        c.strokeStyle = ink
        c.moveTo(354, 112)
        c.lineTo(251, 112)
        c.arc(251, 218, 106, -Math.PI / 2, Math.PI / 2, true)
        c.lineTo(354, 324)
        c.stroke()
        line(246, 218, 354, 218, 27, ink)
        for (const v of [112, 324]) {
          circle(354, v, 37, ink)
          circle(354, v, 16, gold)
        }
        txt('Plan C', 421, 278, 56, ink)
        break
      case 3:
        grad('#2e2061', '#eb5362')
        for (let n = 0; n < 270; n++) circle(rand() * 512, rand() * 245, rand() * 1.56 + 0.52, paper)
        circle(295, 294, 168, '#ffd296')
        for (let n = 0; n < 31; n++) {
          const h = 24 + rand() * 138
          rect('#602559', n * 17, 512 - h - 53, 17, 254)
        }
        for (let n = 0; n < 15; n++) {
          const h = 34 + rand() * 123
          rect(ink, n * 36, 512 - h, 39, 180)
          for (let i = 4; i < h; i += 7) if (rand() > 0.41) rect(gold, n * 36 + 8, 512 - i, 17, 2)
        }
        for (const [x, y, w] of [
          [168, 289, 84],
          [181, 256, 57],
          [191, 234, 37],
          [203, 208, 13],
          [208, 164, 4],
        ])
          rect(ink, x, y, w, 202)
        for (let i = 0; i < 5; i++) rect(gold, 188 + i * 9, 264, 3, 40)
        txt('NEW YORK', 63, 377, 39, paper, 'bold 104px Georgia, serif')
        break
      case 4:
        rect('#191733')
        for (let k = 0; k < 13; k++) {
          c.beginPath()
          c.arc(255, 260, 67 + k * 21, 3.33 + k * 0.21, 7.64 + k * 0.21)
          c.lineWidth = 15
          c.strokeStyle = ['#5056ff', '#b628f5', '#ed2884', '#ff8b49', '#feecc2'][Math.floor(k / 3)]
          c.stroke()
        }
        break
      case 5:
        rect('#07234e')
        rect('#2b56fd', 0, 0, 512, 237)
        txt('85', 209, 405, 276)
        txt('MINUTES', 423, 340, 40, gold)
        break
      case 6:
        grad('#ffd260', '#fc4326')
        circle(256, 252, 175, '#ff5929')
        for (let k = 0; k < 9; k++) {
          c.beginPath()
          c.arc(256, 252, 42 + 14 * k, 0.18 + k * 0.254, 3.5 + k * 0.31)
          c.lineWidth = 7
          c.strokeStyle = '#ffd657'
          c.stroke()
        }
        txt('Sol', 257, 268, 126, paper, 'italic 104px Times New Roman,serif')
        break
      case 7:
        rect('#ec2526')
        for (let i = 0; i < 4; i++) txt('TICKETS', 65 + i * 127, 444, 77, i === 1 ? paper : '#fb705a')
        break
      case 8:
        grad('#eff9f2', '#b5e0f6')
        for (let i = 0; i < 4; i++) {
          c.fillStyle = ['#0ea0aa', '#2259a0', '#122592', '#091c57'][i]
          c.beginPath()
          c.moveTo(0, 274 + i * 49)
          c.bezierCurveTo(257, 347 + i * 57, 207, 137 + i * 77, 512, 228 + i * 48)
          c.lineTo(512, 512)
          c.lineTo(0, 512)
          c.closePath()
          c.fill()
        }
        txt('EAST  RIVER', 108, 429, 51, '#06205b', '104px Times New Roman,serif')
        break
      case 9:
        grad('#fffcee', '#ffe4bf', 331)
        for (let j = 0; j < 6; j++) {
          const x = 180 + rand() * 132,
            y = 134 + rand() * 121
          c.save()
          c.translate(x, y)
          c.rotate(j * 1.3)
          for (let k = 0; k < 8; k++) {
            c.rotate(full / 8)
            c.beginPath()
            c.ellipse(0, 67, 24, 84, 0, 0, full)
            c.fillStyle = ['#ff8141', '#e1004c', '#ff2847', '#ff2b67', '#f88b28', '#d40047'][j]
            c.fill()
          }
          c.restore()
        }
        circle(240, 166, 35, '#421b51')
        txt('Bloom', 405, 342, 84, '#4e1e54', 'italic 104px Times New Roman,serif')
        break
      case 10:
        rect('#101121')
        txt('M I D N I G H T', 80, 433, 36, gold)
        for (let n = 0; n < 9; n++) {
          c.beginPath()
          c.ellipse(254, 270, 68 + n * 13, 144, Math.sin(n * 0.81) * 1.77, 0, full)
          c.strokeStyle = '#ffc661'
          c.lineWidth = 3.9
          c.stroke()
        }
        circle(250, 268, 31, paper)
        txt('O N    S T A G E', 461, 317, 20)
        break
      case 11:
        rect('#161728')
        for (let i = 0; i < 560; i++)
          circle(
            rand() * 512,
            rand() * 512,
            rand() * 5 + 1,
            ['#523fbc', '#ee4481', '#3a91ce', '#ff8c85'][i % 4]
          )
        txt('42', 269, 405, 213, paper)
        break
      case 12:
        grad('#344fe0', '#15104f')
        for (let i = 0; i < 7; i++) {
          c.beginPath()
          c.moveTo(50 + i * 44, 0)
          c.bezierCurveTo(440, 425, -203, 135, 140 + i * 57, 512)
          c.strokeStyle = ['#e346fd', '#ce64fc', '#9d74f3', '#eab3fc', '#91c8ff', '#44c1f6', '#68f7fe'][
            i
          ]
          c.lineWidth = 31
          c.stroke()
        }
        break
      case 13:
        rect('#ff353c')
        txt('ONE', 133, 414, 155)
        txt('CITY', 320, 415, 158)
        txt('EVERY RIDER', 450, 333, 21)
        break
      case 14:
        grad('#ffebb4', '#fbab36')
        for (let i = 0; i < 5; i++) {
          c.save()
          c.translate(256, 252)
          c.rotate(0.198 + (i * full) / 5)
          rect(ink, -34, 65, 63, 175)
          c.restore()
        }
        circle(256, 252, 45, ink)
        break
      default:
        grad('#09113d', '#1e437b')
        for (let i = 0; i < 21; i++) {
          c.beginPath()
          c.moveTo(12 + i * 23, 520)
          c.bezierCurveTo(60 + i * 23, 124, 573 - i * 25, 301, 529 - i * 24, -30)
          c.strokeStyle = i % 5 ? '#47a6f1' : '#ff5883'
          c.lineWidth = 9
          c.stroke()
        }
    }
    c.restore()
  }
  const sheet = new T.CanvasTexture(canvas)
  sheet.anisotropy = 4
  return sheet
}
const vertex = `
attribute float poster;
varying vec2 local;
varying float tile;
void main(){
  local=uv;tile=poster;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`
const pixel = `
uniform sampler2D sheet;
uniform float clock;
uniform float sun;
uniform float cinema;
varying vec2 local;
varying float tile;
void main(){
  vec2 q=local;
  float n=floor(tile+.01);
  if(n==1.||n==4.||n==12.||n==15.){
    vec2 p=q-.5;
    float a=(n==12.||n==15.)?.096*sin(clock*.481):.116*clock;
    p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
    q=.5+p/((abs(cos(a))+abs(sin(a)))*1.006);
  }
  vec2 cell=vec2(mod(n,4.),3.-floor(n*.25));
  vec3 color=texture2D(sheet,(cell+clamp(q,.008,.992))*.25).rgb;
  float streak=fract(.076*clock-.138*q.x-.068*q.y+n*.781);
  float scan=smoothstep(.865,.929,streak)*(1.-smoothstep(.929,.999,streak));
  color+=scan*.102;
  float pixel=mix(.91,1.,smoothstep(.0,.485,fract(q.y*182.)));
  color*=mix(pixel,1.,smoothstep(.001,.0034,fwidth(q.y)));
  color*=1.04-.115*sun;
  gl_FragColor=vec4(cinema>.5?pow(color,vec3(2.2)):color,1.);
}`
export function marquee(uniforms: CityUniforms) {
  const positions: number[] = [],
    tex: number[] = [],
    tile: number[] = [],
    triangles: number[] = []
  // Cylindrical LED walls. Each chord is parameterized by its actual arc
  // distance, with a continuous image across the full sweep.
  function panel(
    x: number,
    y: number,
    z: number,
    yaw: number,
    w: number,
    h: number,
    art: number,
    arc = 0
  ) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      k = arc ? 24 : 1
    for (let i = 0; i <= k; i++) {
      const u = i / k
      const a = (u - 0.5) * arc
      const dx = arc ? (w * Math.sin(a)) / arc : w * (u - 0.5)
      const dz = arc ? (w * (Math.cos(a) - 1)) / arc : 0
      const n = positions.length / 3
      for (let j = 0; j <= 1; j++) {
        positions.push(x + c * dx + s * dz, y + h * (j - 0.5), z - s * dx + c * dz)
        tex.push(u, j)
        tile.push(art)
      }
      if (i < k) triangles.push(n, n + 2, n + 1, n + 1, n + 2, n + 3)
    }
  }
  const sheet = posters()
  const build = () => {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
    geo.setAttribute('poster', new T.Float32BufferAttribute(tile, 1))
    geo.setIndex(triangles)
    const mat = new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: pixel,
      uniforms: {
        clock: uniforms.clock,
        sun: uniforms.sun,
        sheet: { value: sheet },
        cinema: uniforms.cinema,
      },
    })
    const mesh = new T.Mesh(geo, mat)
    return {
      mesh,
      dispose() {
        geo.dispose()
        mat.dispose()
        sheet.dispose()
      },
    }
  }
  return { build, panel }
}
