import { release } from './release'
import * as T from 'three'
import {
  type Incident,
  type IncidentCamera,
  type LocationKind,
  pairs,
  passing,
} from '../../src/incident'
import { clamp } from '../../src/corridor'
import { ease } from '../../src/ride'
import {
  Model,
  mix,
  brass,
  coal,
  cool,
  iron,
  light,
  rail,
  red,
  rightAngle,
  sides,
  steel,
  warm,
  random,
  type Rig,
} from './model'
import { post } from './finish'
import { walker } from './people'
import { auto } from './street'
import { train } from './train'

const center = 8.48,
  level = 4.894
const white = '#e9eef1',
  blue = '#82daf9',
  night = '#142238'
const lamplight = (p: Rig, x: number, y: number, z: number) => {
  p.box(x, y, z, 2.91, 0.099, 0.152, light, 'flat')
  p.flare(x, y - 0.012, z + 0.077, 4.77, 0.551, '#ffd293')
}
function platformBase(p: Rig, width: number, depth: number, accent: string) {
  const z = depth / 2
  p.box(0, -0.47, 0, width, 0.81, depth, iron)
  p.box(0, -0.087, 0, width - 0.01, 0.174, depth, '#8794a9')
  p.box(0, -0.19, z + 0.036, width + 0.064, 0.289, 0.126, '#3d566e')
  p.box(0, -0.038, z + 0.101, width + 0.068, 0.064, 0.042, accent, 'flat')
  for (const y of [-0.485, -0.69]) p.pole(0, y, z + 0.077, 0.07, width, steel, 'litMetal', 0, rightAngle)
  for (let x = 1 - width / 2; x < width / 2; x++) p.box(x, 0.003, 0, 0.016, 0.009, depth, '#4d606b')
  for (let at = 1 - z; at < z; at++) p.box(0, 0.003, at, width, 0.009, 0.016, '#50657a')
}
function tiledWall(p: Rig, w: number, color: string, flute = false) {
  const n = Math.ceil(w / 0.493)
  p.box(0, 2, 0, w, 4, 0.168, '#788a99')
  for (let i = 0; i < n; i++) {
    p.box(
      ((i + 0.5 - n / 2) * w) / n,
      2,
      0.082,
      w / n - 0.014,
      3.94,
      0.033,
      i % 5 === 1 ? '#a9bfce' : '#c4cfd6'
    )
    if (flute && i % 7 === 3) p.box(((i + 0.5 - n / 2) * w) / n, 2, 0.195, 0.192, 4, 0.246, '#193a53')
  }
  for (let j = 0; j < 17; j++) p.box(0, j * 0.241, 0.101, w, 0.011, 0.01, steel)
  p.box(0, 0.144, 0.109, w, 0.289, 0.059, iron)
  p.box(0, 2.912, 0.116, w, 0.31, 0.074, color)
  p.box(0, 3.177, 0.116, w, 0.065, 0.074, coal)
  p.box(0, 3.91, 0.122, w, 0.186, 0.087, steel)
}
function postBeam(p: Rig, x: number, z: number, c: string) {
  p.box(x, 1.972, z, 0.192, 3.944, 0.238, c)
  for (const s of sides) p.box(x, 1.97, z + s * 0.125, 0.284, 3.94, 0.061, c)
  p.box(x, 0.294, z, 0.322, 0.588, 0.357, '#263948')
  p.box(x, 3.741, z, 0.686, 0.364, 0.454, '#355067')
  for (const y of [0.8, 2.8]) p.box(x, y, z + 0.183, 0.241, 0.047, 0.019, rail)
}
function sign(p: Rig, x: number, y: number, z: number, text: string, width = 3.92, color = light) {
  p.box(x, y, z, width + 0.095, 0.659, 0.17, coal)
  p.sign(x, y, z + 0.098, width, 0.588, text, coal, color)
  p.box(x, y + 0.281, z + 0.101, width, 0.029, 0.015, white, 'flat')
}
function bench(p: Rig) {
  for (const s of sides) {
    p.box(0.924 * s, 0.231, 0, 0.097, 0.456, 0.462, iron)
    p.box(0.925 * s, 0.604, -0.212, 0.075, 0.661, 0.078, iron)
  }
  for (let j = 0; j < 5; j++) p.box(0, 0.475, (j - 2) * 0.091, 2.426, 0.062, 0.07, '#996551')
  for (let j = 0; j < 4; j++) p.box(0, 0.613 + j * 0.091, -0.207, 2.426, 0.079, 0.052, '#996551')
}
function rails(p: Rig, length: number) {
  p.box(0, -0.839, 0, length, 0.449, 3.31, '#212637')
  for (let x = 0.35 - length / 2; x < length / 2; x += 0.579)
    p.box(x, -0.588, 0, 0.212, 0.116, 2.79, '#604b42')
  for (const sign of sides) {
    p.box(0, -0.456, sign * 0.715, length, 0.15, 0.134, steel)
    p.box(0, -0.378, sign * 0.715, length, 0.053, 0.152, rail, 'litMetal')
  }
  p.box(0, -0.272, -1.364, length, 0.13, 0.127, iron)
  p.box(0, -0.175, -1.364, length, 0.086, 0.151, '#c3b596')
}
// Only the two elevators in the notice are drawn. Blue means the archive
// has no active listing. It must never imply that an elevator is usable.
function shaft(root: Rig, index: number, kind: LocationKind) {
  const times = kind === 'times'
  const { id, near } = pairs[kind][index]
  const x = (index ? 1 : -1) * center
  const p = root.at(x, times ? level : 0, 1.48)
  const signX = index ? -1 : 1
  p.shadow(0, 0.012, 0, 4.7, 3.61)
  for (const a of sides)
    for (const b of sides) {
      p.box(a * 1.196, 3.983, b * 1.061, 0.185, 7.97, 0.175, '#23374f')
      p.box(a * 1.19, 3.964, b * 1.156, 0.084, 7.927, 0.043, '#8ba6bf', 'litMetal')
    }
  for (const s of sides) {
    p.box(s * 1.117, 3.984, 0, 0.023, 7.912, 2.06, '#b5f1ff', 'glass')
    p.box(s * 0.963, 3.854, -0.753, 0.057, 7.716, 0.064, steel)
  }
  p.box(0, 7.955, 0, 2.681, 0.202, 2.369, iron)
  p.box(0, 8.069, 0, 2.32, 0.066, 2.038, '#758992')
  p.box(0, 3.891, 1.028, 2.155, 1.869, 0.037, '#adf4ff', 'glass')
  for (let d = 0; d < 2; d++) {
    const y = d * level
    p.box(0, y + 1.35, 1.065, 2.168, 2.7, 0.092, coal)
    for (const s of sides) {
      p.box(s * 0.443, y + 1.28, 1.155, 0.86, 2.484, 0.123, '#627684', 'litMetal')
      p.box(s * 0.421, y + 1.656, 1.232, 0.429, 0.819, 0.038, '#1b3347')
      p.box(s * 0.42, y + 1.658, 1.262, 0.343, 0.736, 0.027, '#466980')
      p.box(s * 1.035, y + 1.304, 1.113, 0.263, 2.664, 0.212, steel)
    }
    p.box(0, y + 0.016, 1.243, 1.846, 0.029, 0.223, '#bccad7')
    p.box(signX * 1.036, y + 1.219, 1.257, 0.139, 0.308, 0.054, coal)
    p.box(signX * 1.036, y + 1.275, 1.287, 0.065, 0.063, 0.012, light, 'flat')
    sign(p, 0, y + 2.744, 1.139, id, 2.336)
    if (d === 1 && times) {
      const tag = p.at(-signX * 2.756, y, 0.854)
      tag.pole(0, 1.361, 0, 0.094, 2.722, iron)
      tag.sign(0, 2.482, 0.081, 2.135, 0.407, near, '#075440', white)
    }
  }
  const conditions = [false, true].map((blocked) => {
    const state = p.at(0, 0, 0, 0, true)
    const c = blocked ? red : blue
    for (const y of [0, level]) {
      state.box(0, y + 3.09, 1.268, 2.687, 0.133, 0.179, c, 'flat')
      state.flare(0, y + 3.105, 1.386, 4.43, 1.035, c)
      state.pool(0, y + 0.025, 1.768, 3.247, 1.048, c)
      for (const s of sides) {
        state.box(1.213 * s, y + 1.542, 1.215, 0.054, 3.045, 0.032, c, 'flat')
        state.box(s * 1.271, y + 3.09, 0, 0.108, 0.127, 2.361, c, 'flat')
      }
      if (blocked) {
        state.box(0, y + 1.55, 1.333, 0.848, 0.848, 0.072, '#ab2128', 'flat')
        for (const s of sides) {
          state.box(0, y + 1.55, 1.383, 0.135, 0.805, 0.033, light, 'flat', 0, 0, (s * Math.PI) / 4)
          state.pole(s * 0.908, y + 0.414, 1.776, 0.095, 0.827, steel)
          state.box(s * 0.908, y + 0.069, 1.776, 0.352, 0.127, 0.277, iron)
        }
        state.box(0, y + 0.756, 1.787, 2.164, 0.238, 0.116, brass)
        for (let k = -4; k <= 4; k++)
          state.box(k * 0.225, y + 0.757, 1.855, 0.104, 0.236, 0.021, coal, 'lit', 0, 0, -0.52)
      }
    }
    return state
  })
  return (out: boolean) => {
    conditions[0].visible = !out
    conditions[1].visible = out
  }
}
function concourse(root: Rig, times: boolean) {
  const p = root.at(0, level, 0)
  const c = times ? '#a564be' : '#3377ce'
  platformBase(p, 30, 9.61, c)
  tiledWall(p.at(0, 0, -4.612), 29.86, c, true)
  const title = times ? 'Times Sq – 42 St' : '181 Street'
  for (let i = -3; i <= 3; i++) {
    const x = i * 4.29
    if (i % 2 === 0) sign(p, x, 1.975, -4.379, title, 3.435)
    lamplight(p, x, 3.735, -1.24)
    p.pool(x, 0.021, -0.464, 5.72, 5.49, '#ffcb8d')
    if (!times) p.box(x, 3.967, -0.794, 3.96, 0.236, 2.199, '#304562')
  }
  for (const s of sides) {
    for (const x of [3.502, 12.712]) postBeam(p, s * x, -1.17, '#274860')
    bench(p.at(s * 10.89, 0, -3.478))
    const label = times
      ? s === 1
        ? '43 St    →'
        : '←    42 St'
      : s === 1
        ? 'Downtown    →'
        : '←   Uptown'
    sign(p, s * 4.87, 3.221, 1.266, label, 3.913, brass)
    for (const u of sides) p.pole(s * 4.87 + u * 1.254, 3.758, 1.256, 0.05, 0.574, rail)
    for (let j = 0; j < 5; j++) {
      const axis = s * (0.742 + 0.575 * j)
      p.box(axis, 0.488, -1.067, 0.134, 0.982, 1.189, steel)
      p.box(axis, 0.99, -1.067, 0.156, 0.073, 1.282, coal)
      p.box(axis, 1.087, -0.651, 0.178, 0.16, 0.231, '#315e7a')
      p.box(axis, 1.125, -0.52, 0.099, 0.038, 0.033, cool, 'flat')
    }
  }
  const strips = [false, true].map((failed) => {
    const layer = p.at(0, 0, 0, 0, true),
      color = failed ? red : blue
    for (let i = -17; i <= 17; i++) {
      layer.box(i * 0.46, 0.029, 3.735, failed ? 0.29 : 0.449, 0.035, 0.099, color, 'flat')
      if (i % 2 === 0) layer.pool(i * 0.46, 0.025, 3.73, 1.49, 0.462, color)
    }
    for (const s of sides) layer.box(s * 8.249, 0.029, 3.735, 0.781, 0.034, 0.099, color, 'flat')
    return layer
  })
  for (const [i, x] of [-13.55, -6.092, -3.561, -1.851, 4.991, 12.911].entries())
    walker(p, i + 2, x, 0, i % 2 === 0 ? 0.269 : 1.775, Math.cos(i + 4) * 2.663)
  const w = walker(p, 6, 0, 0, 2.824, -rightAngle, true)
  return (state: Incident) => {
    strips[0].visible = !state.affected
    strips[1].visible = state.affected
    const d = state.fraction * 11.594
    w.p.position.x = 5.81 - d
    w.step(d)
  }
}

function broadway(root: Rig) {
  const p = root.at(0, level * 2, 0)
  const rand = random(248)
  platformBase(p, 30.164, 9.623, '#91aac6')
  p.box(0, 0.018, -1.761, 30.2, 0.056, 3.553, '#273748')
  p.box(0, 0.074, 0.046, 30.2, 0.151, 0.121, '#b2b7be')
  p.box(0, 0.104, -3.573, 30.2, 0.229, 0.233, steel)
  for (let i = -3; i <= 3; i++) {
    p.box(1.026 + i * 0.52, 0.05, -1.721, 0.319, 0.009, 3.178, '#dcd6b8')
  }
  for (const x of [-13.6, -10.73, -7.13, -4.59, 4.03, 7.02, 10.31, 13.76])
    p.box(x, 0.052, -2.914, 1.564, 0.018, 0.073, brass)
  const billboards = [
    ['BROADWAY', '42', 'TONIGHT', '\u2014'],
    ['MIDNIGHT', 'JAZZ', 'CLUB', ''],
    ['PLAN C', 'ONE CITY', 'EVERY RIDER', ''],
    ['THEATER', 'NEW YORK', 'PREMIERE', ''],
    ['SOHO', 'FILM', 'FESTIVAL', ''],
    ['WEST 43', 'OPEN', 'LATE', ''],
  ]
  const neon = ['#ee284a', '#1b59a8', '#ffb734', '#9228a4', '#eb6531', '#188f87']
  for (let j = 0; j < 6; j++) {
    const s = p.at((j - 2.5) * 4.986, 0, -4.997, (j - 2.5) * -0.078)
    const h = [5.851, 7.601, 6.103, 7.317, 5.317, 6.13][j]
    const tint = neon[j]
    s.box(0, h * 0.5, -0.673, 4.96, h, 1.637, iron)
    s.box(0, h + 0.078, -0.671, 4.983, 0.167, 1.731, rail)
    for (let k = -4; k <= 4; k++) {
      s.box(k * 0.528, 1.199, 0.153, 0.479, 2.088, 0.096, rand() < 0.33 ? '#345978' : warm, 'flat')
      s.box(k * 0.528, 0.472, 0.206, 0.469, 0.548, 0.029, night)
    }
    const w = 4.712,
      a = 2.364,
      b = h + 0.139,
      dh = b - a
    s.box(0, (a + b) / 2, 0.213, w + 0.169, dh + 0.237, 0.134, coal)
    s.box(0, (a + b) / 2, 0.299, w, dh, 0.058, tint, 'flat')
    for (const side of sides) {
      s.box(side * (w / 2 - 0.082), (a + b) * 0.5, 0.345, 0.063, dh - 0.15, 0.044, white, 'flat')
      for (let k = 0; k < 16; k++)
        s.box(side * 2.341, a + (dh * (k + 0.54)) / 16, 0.362, 0.045, 0.089, 0.042, warm, 'flat')
    }
    const [top, middle, bottom] = billboards[j]
    const ink = j === 2 ? '#191629' : white
    s.sign(0, b - 0.468, 0.353, w * 0.765, 0.471, top, tint, ink)
    s.sign(0, (a + b) / 2, 0.353, 4.104, Math.min(1.604, dh * 0.407), middle, tint, ink)
    s.sign(0, a + 0.523, 0.353, w * 0.787, 0.388, bottom, tint, ink)
    s.flare(0, a + 0.981, 0.42, w * 1.921, dh * 1.512, tint)
    s.pool(0, 0.067, 2.032, 5.673, 6.875, tint)
    s.box(0, 2.112, 0.561, 4.794, 0.225, 0.834, night)
    s.box(0, 2.101, 1.001, 4.714, 0.081, 0.056, light, 'flat')
  }
  const booth = p.at(0, 0, 1.211)
  for (const s of sides) {
    booth.pole(s * 2.213, 1.328, 0, 0.093, 2.701, iron)
    booth.bean(s * 2.213, 2.601, 0, 0.363, 0.364, 0.365, '#5ef1b9', 'flat')
    booth.flare(s * 2.213, 2.603, 0, 1.21, 1.214, '#35af90')
    const x = s * 12.956
    p.pole(x, 2.119, 0.289, 0.111, 4.25, iron)
    p.pole(x, 0.381, 0.281, 0.195, 0.747, steel)
    p.box(x, 4.191, -0.166, 0.15, 0.172, 1.044, rail)
    p.box(x, 4.087, -0.649, 0.433, 0.195, 0.771, white, 'flat')
    p.flare(x, 4.088, -0.532, 2.71, 2.769, '#f6b678')
    p.pool(x, 0.066, -1.612, 6.492, 4.61, '#ffd39f')
    for (let k = 0; k <= 8; k++) {
      const width = 2.312
      booth.pole(s * 2.186, 0.528, (k * width) / 8, 0.058, 1.052, '#104638')
    }
    booth.pole(s * 2.186, 1.061, 1.156, 0.075, 2.41, rail, 'litMetal', rightAngle)
  }
  sign(booth, 0, 2.071, 0, 'Times Sq – 42 St', 4.281)
  booth.box(0, 0.035, 1.124, 4.369, 0.073, 2.334, '#121f32')
  for (let j = 0; j < 8; j++) booth.box(0, 0.082, 2.135 - j * 0.244, 4.262, 0.019, 0.048, steel)
  for (const [i, x] of [-13.841, -11.121, -5.424, -4.381, 3.649, 5.817, 12.352].entries())
    walker(p, i + 1, x, 0.033, 0.81 + ((i * 13) % 11) * 0.285, Math.sin(i + 2) * 1.718)
  const traffic = ['#eeb12b', '#33719a', '#eeb12b'].map((paint, i) => {
    const car = p.at(0, 0.057, -1.661, 0, true)
    auto(car, paint, i !== 1)
    return car
  })
  return (t: number) => {
    for (const [i, car] of traffic.entries())
      car.position.x = ((20 + i * 14.815 + t * 43.284) % 44.445) - 22.223
  }
}
function timesRail(root: Rig) {
  const p = root.at(0, 0, 0)
  const shade = '#b04bbe'
  platformBase(p.at(0, 0, 1.085), 29.976, 4.752, shade)
  rails(p.at(0, 0, -2.94), 30.026)
  rails(p.at(0, 0, 5.117), 30.026)
  tiledWall(p.at(0, -0.073, -4.641), 29.985, shade)
  for (let k = -3; k <= 3; k++) {
    const x = k * 4.223
    postBeam(p, x + 0.774, 1.127, '#226057')
    lamplight(p, x, 3.685, 1.947)
    p.pool(x, 0.013, 0.311, 4.68, 3.92, '#bcd7ff')
    sign(p, x, 1.811, -4.422, 'Times Sq', 3.238)
  }
  for (const s of sides) {
    const x = s * 8.483
    sign(p, x, 2.963, 2.076, '7    Times Sq – 42 St', 5.39)
    p.box(x, 2.615, 2.157, 5.393, 0.071, 0.073, shade, 'flat')
    for (const a of sides) p.pole(x + 1.544 * a, 3.611, 2.058, 0.041, 0.641, rail)
    p.box(0, 0.013, 1.092 + s * 2.104, 29.972, 0.028, 0.49, '#e7b444')
    for (let j = 0; j < 141; j++)
      p.box((j - 70) * 0.21, 0.034, 1.092 + s * 2.104, 0.034, 0.02, 0.359, '#c99237')
  }
  sign(p, 0, 3.069, 0.584, '7     34 St – Hudson Yards   →', 5.629, white)
  bench(p.at(-3.916, 0.011, 1.394))
  for (const [i, x] of [
    -13, -11.25, -9.364, -6.557, -2.818, -1.565, 2.862, 6.803, 8.937, 12.321,
  ].entries()) {
    walker(p, i + 3, x, 0.017, i % 2 === 0 ? 0.102 : 2.295, Math.cos(i) * 2.959)
  }
  const move = train(p, '7', '34 ST')
  return (t: number) => move(passing('seven', t))
}
function heightsRail(root: Rig) {
  const up = train(root.at(1.199, 0, -9.46, rightAngle), 'A', '207 ST', 1)
  const down = train(root.at(4.681, 0, 0.084, rightAngle), 'A', 'DOWNTOWN', 1)
  root.box(0, 1.431, -11.476, 6.929, 5.316, 0.158, '#081122')
  root.box(0, 1.33, -11.32, 0.386, 5.52, 0.294, '#2c3b51')
  for (const s of sides) {
    root.box(1.72 * s, 3.471, -11.28, 3.24, 0.88, 0.421, iron)
    root.box(3.204 * s, 1.486, -11.264, 0.184, 3.54, 0.365, steel)
    root.pole(
      2.937 * s,
      1.51,
      -11.055,
      0.181,
      0.129,
      s === 1 ? '#ff334e' : '#68ffc7',
      'flat',
      rightAngle
    )
  }
  for (const s of sides) {
    const p = root.at(s * 9.214, 0, -3.364)
    platformBase(p, 11.494, 16.361, '#2677c7')
    tiledWall(p.at(0, 0, -8.107), 11.44, '#386dad')
    tiledWall(p.at(s * 5.73, 0, 0, -s * rightAngle), 16.262, '#3076a7')
    rails(root.at(s * 1.742, 0, -3.364, rightAngle), 16.381)
    p.box(-s * 5.457, 0.012, 0, 0.528, 0.025, 16.252, '#e6ac42')
    for (let j = 0; j < 75; j++)
      p.box(-s * 5.451, 0.032, (j - 37) * 0.217, 0.385, 0.016, 0.041, '#bf8131')
    for (let j = 0; j < 5; j++) {
      const z = -6.942 + j * 3.035
      postBeam(p, -s * 3.35, z, '#214669')
      lamplight(p, -s * 2.081, 3.705, z + 0.182)
      p.pool(-s * 3.211, 0.024, z, 4.49, 4.331, '#ffd197')
    }
    sign(p, 0, 2.42, -7.868, '181 Street', 5.65)
    sign(p, -s * 3.726, 2.969, 6.526, s === 1 ? 'A    Downtown' : 'A    Uptown', 3.644)
    bench(p.at(s * 3.773, 0, -1.096, -s * rightAngle))
    for (let j = 0; j < 7; j++) {
      walker(
        p,
        j + 3,
        (-3.61 + Math.cos(j * 13) * 1.026) * s,
        0.016,
        -6.513 + j * 2.087,
        -s * rightAngle
      )
    }
  }
  return (t: number) => {
    up(passing('uptown', t))
    down(passing('downtown', t))
  }
}
export type Angle = { yaw: number; pitch: number; zoom: number }
export const home: Angle = { yaw: 0, pitch: 0, zoom: 1 }
export function buildArchive(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, kind: LocationKind) {
  const times = kind === 'times'
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.setClearColor(0x071425, 0)
  const clip = new T.Plane(new T.Vector3(0, -1, 0), 60)
  const bounds = times ? [15.23, 6.836, 7.213] : [15.23, 5.15, 11.657]
  renderer.clippingPlanes = [
    new T.Plane(new T.Vector3(1, 0, 0), bounds[0]),
    new T.Plane(new T.Vector3(-1, 0, 0), bounds[0]),
    new T.Plane(new T.Vector3(0, 0, -1), bounds[1]),
    new T.Plane(new T.Vector3(0, 0, 1), bounds[2]),
    clip,
  ]
  const m = new Model(17)
  const scene = new T.Scene(),
    grade = post(renderer)
  const camera = new T.PerspectiveCamera(19, 1, 0.187, 280)
  const key = (c: string, n: number, x: number, y: number, z: number) => {
    const l = new T.DirectionalLight(c, n)
    l.position.set(x, y, z)
    scene.add(l)
  }
  scene.add(new T.HemisphereLight('#d3e3ff', '#8791d6', 1.241))
  key('#ffddad', 2.16, -14, 16, 12)
  key('#ace3ff', 1.272, 14, 5, -13)
  key(times ? '#d580f9' : '#7198ff', 1.429, 8, 15, -11)
  const shaft1 = shaft(m.root, 0, kind),
    shaft2 = shaft(m.root, 1, kind)
  const hall = concourse(m.root, times)
  const movement = times ? timesRail(m.root) : heightsRail(m.root)
  const street = times ? broadway(m.root) : null
  m.mount(scene)
  const towards = new T.Vector3()
  function pose(cameraMode: IncidentCamera, ratio: number, fraction: number) {
    if (cameraMode === 'train')
      return times
        ? {
            x: 2,
            y: 1.752,
            z: 0,
            pitch: 0.165,
            yaw: -0.348 + 0.389 * fraction,
            span: Math.max(6.03, 16.35 / ratio),
            cut: 4,
            fov: 23,
          }
        : {
            x: 0,
            y: 1.316,
            z: -2.46,
            pitch: 0.216,
            yaw: 0.357 - 0.629 * fraction,
            span: Math.max(8.866, 18.349 / ratio),
            cut: 4,
            fov: 26,
          }
    if (cameraMode !== 'station') {
      const s = cameraMode === 'left' ? -1 : 1
      return {
        x: s * center,
        y: times ? 9.023 : 4.295,
        z: 1.243,
        pitch: 0.14,
        yaw: -0.295 * s,
        span: Math.max(11.62, 10.243 / ratio),
        cut: 42,
        fov: 17,
      }
    }
    const yaw = times ? 0.257 - 0.151 * fraction : 0.144 - 0.288 * fraction
    return {
      x: 0,
      y: times ? 7.968 : 3.589,
      z: times ? 0 : -1.394,
      pitch: times ? 0.185 : 0.282,
      yaw,
      span: Math.max(times ? 22.71 : 15.623, 34.593 / ratio),
      cut: 42,
      fov: times ? 13.7 : 16,
    }
  }
  let last: ReturnType<typeof pose> | undefined,
    start: typeof last,
    at = 0,
    prev: IncidentCamera | undefined
  function draw(
    w: number,
    h: number,
    incident: Incident,
    mode: IncidentCamera,
    offset: Angle,
    reduced: boolean,
    ms: number
  ) {
    const k = incident.fraction
    const density = Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(2010000 / (w * h))))
    if (canvas.width !== Math.floor(w * density) || canvas.height !== Math.floor(h * density))
      renderer.setDrawingBufferSize(w, h, density)
    shaft1(incident.lifts[0].listed)
    shaft2(incident.lifts[1].listed)
    hall(incident)
    movement(k)
    street?.(k)
    m.write()
    const shot = pose(mode, w / h, k)
    shot.pitch = clamp(shot.pitch + offset.pitch, 0.04, 0.807)
    shot.yaw += offset.yaw
    shot.span /= offset.zoom
    if (prev !== mode) {
      start = last
      prev = mode
      at = ms
    }
    const finished = reduced || !start || ms - at >= 860
    if (!finished && start) {
      const step = ease((ms - at) / 860)
      for (const field of Object.keys(shot) as Array<keyof typeof shot>)
        shot[field] = mix(start[field], shot[field], step)
      shot.span += Math.sin(step * Math.PI) * 1.114
    }
    last = shot
    clip.constant = shot.cut
    camera.fov = shot.fov
    camera.aspect = w / h
    const range = shot.span / (2 * Math.tan((shot.fov * Math.PI) / 360))
    camera.far = range + 60
    towards.set(shot.x, shot.y, shot.z)
    camera.position.set(
      Math.sin(shot.yaw) * Math.cos(shot.pitch),
      Math.sin(shot.pitch),
      Math.cos(shot.yaw) * Math.cos(shot.pitch)
    )
    camera.position.multiplyScalar(range).add(towards)
    camera.lookAt(towards)
    camera.updateProjectionMatrix()
    grade.render(scene, camera, { w, h, left: 0, bottom: 0 })
    return !finished
  }
  return {
    draw,
    dispose() {
      grade.dispose()
      m.dispose()
      scene.clear()
      release(renderer)
    },
  }
}
