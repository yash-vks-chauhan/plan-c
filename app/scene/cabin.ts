import * as T from 'three'
import type { Aboard } from '../../src/window'
import { carWidth, doorCenters, shellLength } from '../../src/railcars'
import { Model, coal, iron, steel, rail, rightAngle, sides, type Rig } from './model'

const silver = '#b7bdc3',
  stainless = '#8a939a',
  rubber = '#101823',
  ivory = '#e6e7e1'
const seam = '#38404a',
  blue = '#326391'

// A curved seal built around an actual opening in the side of the car.
// The exterior is rendered through it by the same camera as the interior.
function gasket(g: Rig, w: number, h: number, r: number, thick: number, z: number, tint: string) {
  for (const sx of sides) {
    g.box(0, sx * h * 0.5, z, w - 2 * r, thick, 0.036, tint)
    g.box(sx * w * 0.5, 0, z, thick, h - 2 * r, 0.036, tint)
    for (const sy of sides) {
      for (let i = 0; i < 8; i++) {
        const t = ((i + 0.5) * rightAngle) / 8
        const x = sx * (w * 0.5 - r + r * Math.cos(t)),
          y = sy * (h * 0.5 - r + r * Math.sin(t))
        g.box(x, y, z, thick, (r + thick) * 0.198, 0.036, tint, 'lit', 0, 0, sx * sy * t)
      }
    }
  }
}
function pane(g: Rig, w: number, h: number, small = false) {
  const r = small ? 0.077 : 0.134
  gasket(g, w + 0.054, h + 0.054, r + 0.026, 0.046, -0.044, silver)
  gasket(g, w, h, r, 0.051, -0.068, rubber)
  gasket(g, w - 0.057, h - 0.057, r - 0.028, 0.015, -0.078, '#38404a')
  g.piece('quad', 0, 0, -0.013, w - 0.024, h - 0.024, 1, '#cad8ee', 'glass')
}
function bench(g: Rig, w: number) {
  g.box(0, 0.203, -0.229, w - 0.313, 0.409, 0.446, '#565d64')
  g.box(0, 0.399, -0.269, w - 0.157, 0.14, 0.57, blue)
  g.box(0, 0.617, -0.136, w - 0.131, 0.458, 0.117, blue, 'lit', 0.202)
  g.pole(0, 0.819, -0.089, 0.073, w - 0.136, '#779fc1', 'litMetal', 0, rightAngle)
  g.pole(0, 0.398, -0.522, 0.129, w - 0.131, '#537ca1', 'lit', 0, rightAngle)
  const n = Math.max(2, Math.floor(w / 0.487))
  for (let i = 1; i < n; i++) {
    const x = (w - 0.102) * (i / n - 0.5)
    g.box(x, 0.457, -0.331, 0.018, 0.037, 0.421, '#22507b')
    g.box(x, 0.617, -0.196, 0.018, 0.386, 0.028, '#22507b', 'lit', 0.202)
  }
  for (const s of sides) {
    const end = g.at(s * (w / 2 - 0.068), 0, 0)
    end.box(0, 0.572, -0.274, 0.047, 1.012, 0.43, '#9ba8b7', 'litMetal')
    end.pole(0, 1.032, -0.524, 0.047, 2.063, silver, 'litMetal')
    for (const y of [0.237, 1.134, 1.782]) {
      end.pole(0, y, -0.31, 0.036, 0.436, silver, 'litMetal', rightAngle)
      end.pole(0, y, -0.526, 0.062, 0.054, '#677681', 'litMetal')
    }
  }
}
function portal(parent: Rig, w: number) {
  parent.box(0, 1.658, 0.066, w, 0.768, 0.126, ivory)
  parent.box(0, 3.221, 0.065, w, 0.352, 0.128, silver, 'litMetal')
  parent.box(0, 3.05, -0.034, w, 0.068, 0.112, stainless, 'litMetal')
  for (const s of sides) {
    parent.box(s * (w * 0.5 - 0.138), 2.544, 0.063, 0.291, 1.207, 0.125, ivory)
    parent.box(s * (w * 0.5 - 0.069), 2.297, -0.027, 0.122, 2.033, 0.056, silver, 'litMetal')
    parent.box(s * (w * 0.5 - 0.126), 2.38, -0.065, 0.016, 1.818, 0.04, seam)
  }
  pane(parent.at(0, 2.54, 0), w - 0.58, 1.032)
  parent.box(0, 1.99, -0.038, w - 0.412, 0.068, 0.103, stainless, 'litMetal')
  parent.box(0, 1.966, -0.059, w - 0.319, 0.034, 0.114, iron)
  bench(parent.at(0, 1.286, 0), w - 0.271)
}
function door(g: Rig, sign: number) {
  const frame = 0.744,
    opening = 0.509,
    bar = 0.5 * (frame - opening)
  g.box(0, 1.612, 0, frame, 0.639, 0.061, silver, 'litMetal')
  g.box(0, 3.073, 0, frame, 0.291, 0.061, silver, 'litMetal')
  for (const s of sides) g.box(s * (frame - bar) * 0.5, 2.434, 0, bar, 1.044, 0.061, silver, 'litMetal')
  pane(g.at(0, 2.434, 0.019), opening, 1.047, true)
  g.box(-sign * 0.363, 2.24, -0.016, 0.025, 1.932, 0.096, rubber)
  g.box(-sign * 0.343, 2.239, -0.044, 0.018, 1.941, 0.028, rail)
  g.box(0, 1.813, -0.044, 0.693, 0.098, 0.019, '#293e55')
  g.sign(0, 1.813, -0.057, 0.643, 0.088, 'KEEP CLEAR', iron, ivory, Math.PI)
  g.box(0, 1.376, -0.036, 0.721, 0.051, 0.012, stainless)
  for (const x of [-0.299, 0.299]) {
    for (const y of [1.448, 1.727, 3.071])
      g.pole(x, y, -0.039, 0.019, 0.024, '#4d585f', 'lit', rightAngle)
  }
}
function threshold(p: Rig) {
  p.box(0, 1.274, 0, 1.581, 0.042, 0.269, '#899197', 'litMetal')
  for (let k = 0; k < 7; k++) p.box(0, 1.295, k * 0.029 - 0.101, 1.528, 0.008, 0.01, iron)
  p.box(0, 1.296, -0.131, 1.54, 0.01, 0.037, '#fdbe45', 'flat')
  p.box(0, 3.288, 0, 1.548, 0.231, 0.159, '#8d969d', 'litMetal')
  p.box(0, 3.205, -0.07, 1.54, 0.041, 0.183, '#414c58')
  p.box(0, 3.18, -0.108, 1.59, 0.022, 0.102, coal)
  for (const s of sides) {
    const x = 0.763 * s
    p.box(x, 2.23, -0.095, 0.078, 1.977, 0.127, stainless, 'litMetal')
    p.box(x, 2.23, -0.165, 0.049, 1.985, 0.023, rail, 'litMetal')
    p.box(x, 2.224, -0.179, 0.017, 1.98, 0.021, iron)
    p.box(x, 2.216, -0.032, 0.023, 1.954, 0.047, coal)
    p.box(x + 0.073 * s, 2.703, -0.164, 0.067, 0.439, 0.018, '#bb373b')
    p.box(x + 0.075 * s, 2.704, -0.174, 0.037, 0.379, 0.013, '#ffecdb')
    for (const y of [1.386, 2.469, 3.115]) p.pole(x, y, -0.179, 0.021, 0.014, coal, 'lit', rightAngle)
  }
}
function silk(model: Model) {
  // Brushed steel catches the ceiling strips as the camera turns.
  model.materials.litMetal.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 r=reflect(-normalize(vViewPosition),normal);
      float brushed=sin(gl_FragCoord.y*2.13)*.009;
      float beam=1.-smoothstep(.0,.034,abs(r.y-.456));
      float broad=exp(-18.*(r.x-.54)*(r.x-.54))+.31*pow(abs(r.y),4.);
      outgoingLight=outgoingLight*.723+.082*diffuseColor.rgb+vec3(.084,.098,.117)*(broad+.597*beam+brushed);
      #include <opaque_fragment>`
    )
  }
  model.materials.glass.opacity = 0.036
  model.materials.glass.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 pane;\n' +
      s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\npane=uv;')
    s.fragmentShader =
      'varying vec2 pane;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float band=pane.y-.071*pane.x;
      float shine=1.-smoothstep(.012,.021,abs(band-.843));
      float edge=pow(2.*abs(pane.x-.5),6.);
      diffuseColor.a+=.058*shine+.042*edge;
      #include <opaque_fragment>`
      )
  }
}
export function cabin(route: string) {
  const group = new T.Group(),
    model = new Model(1),
    g = model.root
  const width = carWidth(route),
    length = shellLength(route),
    xs = doorCenters(route)
  const slides: { leaf: Rig; origin: number; side: number }[] = []
  const half = width * 0.5
  // Floor and ceiling. The door pocket is between exterior and lining.
  g.box(0, 1.217, 0, length, 0.138, width, '#384450')
  g.box(0, 3.414, 0, length, 0.166, width, '#c4c7c4')
  const wall = g.at(0, 0, half - 0.136)
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i]
    threshold(wall.at(x, 0, 0))
    for (const side of sides) {
      const origin = x + 0.372 * side
      const leaf = wall.at(origin, 0, 0.052, 0, true)
      door(leaf, side)
      slides.push({ origin, side, leaf })
    }
    if (i) portal(wall.at((x + xs[i - 1]) * 0.5, 0, -0.098), x - xs[i - 1] - 1.524)
  }
  for (const s of sides) {
    g.box(s * (length * 0.5 - 0.506), 2.326, half - 0.104, 1.269, 2.119, 0.144, silver, 'litMetal')
    g.box(s * (length * 0.5 - 0.058), 2.329, 0, 0.126, 2.108, width, stainless)
    g.box(0, 3.237, s * (half - 0.31), length, 0.162, 0.512, '#d1d8dc', 'litMetal', s * 0.343)
    g.box(0, 3.183, s * (half - 0.489), length, 0.113, 0.132, '#eceee8', 'flat')
    g.pole(0, 3.055, s * (half - 0.642), 0.039, length, rail, 'litMetal', 0, rightAngle)
  }
  g.box(0, 2.33, -half, length, 2.063, 0.137, ivory)
  silk(model)
  model.mount(group)
  group.rotation.order = 'YXZ'
  return {
    group,
    update({ pose, train }: Aboard) {
      group.position.set(pose.x, pose.y, pose.z)
      group.rotation.y = pose.yaw
      group.rotation.z = pose.roll
      for (const { origin, side, leaf } of slides) leaf.position.x = origin + side * 0.737 * train.doors
      model.write()
    },
    dispose() {
      model.dispose()
      group.clear()
    },
  }
}
