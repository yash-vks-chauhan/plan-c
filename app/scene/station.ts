import {
  brass,
  coal,
  cool,
  iron,
  light,
  navy,
  rail,
  rightAngle,
  sides,
  steel,
  random,
  type Rig,
} from './model'
import { positions, rise } from '../../src/ride'
import { walker } from './people'

export function Ibeam(g: Rig, x: number, y: number, z: number, h: number) {
  g.box(x, y + h / 2, z, 0.14, h, 0.3, steel)
  for (const s of sides) g.box(x, y + h / 2, z + s * 0.151, 0.352, h, 0.067, '#345b6a')
  for (const k of [0, 0.09, h - 0.13]) g.box(x, y + k + 0.039, z, 0.389, 0.079, 0.39, iron)
  for (const k of [0.24, 0.365, h - 0.25, h - 0.38])
    for (const s of sides) g.box(x + s * 0.108, y + k, z + 0.193, 0.038, 0.038, 0.029, rail)
  g.shadow(x, y + 0.015, z, 1.87, 1.17)
}
export function fence(g: Rig, length: number, tint = steel) {
  const pieces = Math.ceil(length / 1.34)
  for (const y of [0.172, 0.893]) g.box(0, y, 0, length, 0.047, 0.044, tint)
  g.pole(0, 0.992, 0, 0.066, length, tint, 'litMetal', 0, rightAngle)
  for (let i = 0; i <= pieces; ++i)
    g.box(length * (i / pieces - 0.5), 0.488, 0, 0.062, 0.98, 0.066, tint)
  for (let i = 0; i < pieces * 4; i++)
    g.box(length * ((i + 0.5) / (pieces * 4) - 0.5), 0.535, 0, 0.022, 0.735, 0.024, tint)
}
export function bench(g: Rig) {
  g.shadow(0, 0.018, 0, 3.44, 1.26)
  for (const z of [-0.175, 0, 0.175]) g.box(0, 0.454, z, 2.655, 0.086, 0.154, '#be7040')
  for (const h of [0.68, 0.88]) g.box(0, h, -0.258, 2.66, 0.158, 0.074, '#d18749', 'lit', -0.12)
  for (const x of [-1.248, 0, 1.248]) {
    g.box(x, 0.232, 0, 0.097, 0.463, 0.427, iron)
    g.box(x, 0.66, -0.222, 0.068, 0.717, 0.075, iron)
    g.box(x, 0.557, 0.18, 0.066, 0.29, 0.067, iron)
    g.box(x, 0.697, 0, 0.086, 0.064, 0.494, iron)
  }
}
export function lightBar(g: Rig, x: number, z: number, y: number, w: number, tone = light) {
  g.box(x, y, z, w, 0.16, 0.293, iron)
  g.box(x, y - 0.1, z, w - 0.085, 0.064, 0.212, tone, 'flat')
  g.flare(x, y - 0.124, z + 0.053, w * 1.54, 0.53, tone)
  g.pool(x, 0.018, z, w * 1.7, 4.1, tone === light ? '#896132' : '#347089')
}
export function wires(g: Rig, w: number, x: number, y: number, z: number) {
  for (let n = 0; n < 3; n++) {
    g.pole(x, y - n * 0.102, z, 0.074, w, n === 1 ? '#c27537' : steel, 'litMetal', 0, rightAngle)
  }
  for (let k = -Math.floor(w / 4); k <= Math.floor(w / 4); k++)
    g.box(x + 2 * k, y - 0.105, z, 0.058, 0.342, 0.087, iron)
}
function tracks(g: Rig) {
  const z = -2.94
  g.box(0, -0.687, z, 30.5, 0.252, 3.4, coal)
  for (let k = -25; k <= 25; k++) {
    g.box(k * 0.585, -0.536, z, 0.214, 0.117, 2.783, '#344352')
    for (const s of sides) g.box(k * 0.585, -0.454, z + s * 0.962, 0.292, 0.077, 0.388, iron)
  }
  for (const s of sides) {
    g.box(0, -0.378, z + 0.962 * s, 30.68, 0.245, 0.096, iron)
    g.box(0, -0.269, z + 0.962 * s, 30.68, 0.075, 0.151, rail, 'litMetal')
  }
  g.box(0, -0.356, z - 1.363, 30.52, 0.066, 0.118, brass)
  for (let i = -3; i <= 3; i++) {
    g.box(4.5 * i, 0.913, -4.52, 4.48, 3.3, 0.21, '#263d51')
    g.sign(4.5 * i, 1.4, -4.4, 1.75, 0.58, '6 Av', '#172332', '#c2d1df')
    g.box(4.5 * i, 2.79, -4.52, 4.48, 0.052, 0.254, '#559aa1')
  }
  for (const s of sides) {
    for (const y of [0, 0.8, 1.6]) {
      g.box(s * 14.76, y, -1.04, 0.121, 0.57, 0.183, coal)
      g.flare(s * 14.76, y, -0.927, 0.382, 0.437, y === 0.8 ? '#fc5626' : '#71693d')
    }
  }
}
export function platform(g: Rig) {
  tracks(g)
  const floor = '#a3b4bc'
  g.box(0, -0.588, 1.612, 29.72, 0.914, 5.957, '#22394c')
  g.box(0, -0.145, 1.612, 29.8, 0.245, 6.012, floor)
  g.box(0, -1.053, 0.02, 30, 0.136, 9.04, iron)
  g.box(0, -1.211, 0.02, 29.64, 0.196, 8.8, coal)
  for (const z of [-0.969, 4.297]) g.box(0, -0.012, z, 29.7, 0.042, 0.436, '#ffc33c')
  for (let k = -14; k <= 14; k++) {
    g.box(k, -0.012, 1.657, 0.016, 0.022, 4.769, '#657986')
    for (let q = 0; q < 3; q++)
      for (const z of [-0.969, 4.297]) {
        g.box(k + (q - 1) * 0.287, 0.016, z, 0.061, 0.015, 0.271, '#e09d24')
      }
  }
  for (let i = 0; i < 5; i++) g.box(0, -0.013, i + 0.026, 29.7, 0.024, 0.016, '#657986')
  for (let i = -7; i <= 7; i++) {
    g.box(i * 1.969, -0.493, 4.601, 1.875, 0.543, 0.063, '#17283c')
    for (const x of [-0.808, 0.808]) g.box(i * 1.969 + x, -0.503, 4.647, 0.042, 0.56, 0.095, steel)
    g.box(i * 1.969, -0.948, 4.629, 1.923, 0.04, 0.042, '#508199')
  }
  wires(g, 29.54, 0, -0.416, 4.692)
  for (const s of sides) {
    g.box(12.915 * s, -0.522, 4.785, 3.37, 0.74, 0.09, navy)
    g.sign(12.915 * s, -0.474, 4.839, 3.12, 0.533, '6 AV    /    L', '#0a182b', '#cedeed')
    g.box(s * 8.51, 4.954, -0.356, 10.58, 0.237, 0.388, iron)
    g.box(s * 8.51, 4.954, 2.61, 10.58, 0.212, 0.388, iron)
    for (const c of [3.41, 7.217, 12.964]) {
      const x = c * s
      Ibeam(g, x, 0, -0.29, rise - 0.54)
      g.box(x, 1.9, -0.06, 0.428, 0.637, 0.053, coal)
      g.sign(x, 1.904, -0.02, 0.389, 0.255, '14', coal)
      lightBar(g, x, 1.545, rise - 0.82, 2.49, c === 7.217 ? cool : light)
    }
    bench(g.at(s * 10.996, 0, 0.223))
    const kiosk = g.at(s * 8.46, 0, 0.89, 0.19 * s)
    kiosk.box(0, 1.22, 0, 0.966, 2.441, 0.274, iron)
    kiosk.box(0, 1.453, 0.146, 0.811, 1.711, 0.025, '#d7e5e3', 'flat')
    for (const i of [-1, 0, 1]) {
      kiosk.between(
        [-0.324, 1.127 + i * 0.168, 0.172],
        [0.351, 1.88 + i * 0.168, 0.172],
        0.036,
        ['#dd612d', '#367ead', '#318674'][i + 1],
        'flat'
      )
    }
    kiosk.sign(0, 2.236, 0.176, 0.809, 0.193, '14 St', coal)
    for (const x of [10, 11, 12]) g.pool(s * x, 0.011, 0.018, 2, 1.34, '#7c613d')
    const logo = g.at(s * 9.981, 3.413, 0.172)
    for (const x of [-1.79, 1.79]) logo.pole(x, 0.775, 0, 0.05, 1.12, steel)
    logo.box(0, 0, 0, 4.337, 0.745, 0.151, coal)
    logo.sign(0, 0, 0.082, 4.221, 0.679, s === -1 ? '←  Brooklyn' : '8 Avenue  →', '#0c1624')
    logo.flare(0, 0.3, 0.084, 4.375, 0.142, '#e9edf3')
  }
  // People and furniture stay out of the two modeled platform paths.
  walker(g, 2, -6.92, 0.002, 1.047, -1.27)
  walker(g, 7, -10.94, 0.002, 2.685, 2.89)
  walker(g, 8, 9.245, 0.002, 2.34, -2.34)
  walker(g, 3, 2.653, 0.002, 0.519, 2.85)
  walker(g, 5, -2.203, 0.002, 0.368, -2.703)
}

// Subtract the shaft footprints from the slab and each surface seam.
// A moving cabin must actually fit through its landing.
export function slab(g: Rig, shafts: number[]) {
  return function box(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    const tile = (l: number, r: number, b: number, f: number) => {
      if (r - l > 0.0001 && f - b > 0.0001) g.box((r + l) / 2, y, (f + b) / 2, r - l, h, f - b, color)
    }
    let left = x - w / 2
    const right = x + w / 2,
      back = z - d / 2,
      front = z + d / 2
    for (const cx of shafts) {
      if (front <= -0.017 || back >= 2.019 || right <= cx - 1.079 || left >= cx + 1.079) continue
      const xl = Math.max(cx - 1.079, left),
        xr = Math.min(cx + 1.079, right)
      tile(left, xl, back, front)
      tile(xl, xr, back, -0.017)
      tile(xl, xr, 2.019, front)
      left = xr
    }
    tile(left, right, back, front)
  }
}
export function mezzanine(g: Rig) {
  const cut = g.at(0, 0, 0, 0, true)
  const rng = random(172)
  for (const s of sides) {
    const x = 8.32 * s
    const floor = slab(g, [positions[610].x * s]),
      ceiling = slab(g, [positions[612].x * s])
    floor(x, -0.29, 0.127, 10.838, 0.423, 7.827, iron)
    floor(x, -0.094, 0.127, 10.957, 0.152, 7.929, '#bbcbca')
    for (let n = -5; n <= 5; n++) floor(x + n, -0.011, 0.09, 0.019, 0.019, 7.695, steel)
    for (let n = -3; n <= 3; n++) floor(x, -0.012, 0.095 + n, 10.827, 0.019, 0.017, steel)
    g.box(x, -0.446, 4.042, 10.825, 0.123, 0.124, coal)
    g.box(x, -0.403, 4.139, 10.82, 0.03, 0.014, cool, 'flat')
    wires(g, 10.6, x, -0.116, 4.129)
    // Tile and stripe pattern behind a simplified access gate.
    g.box(x, 1.91, -3.694, 10.866, 3.874, 0.276, '#809fb1')
    for (let i = 0; i < 15; i++) {
      for (let k = -3; k <= 3; k++) {
        g.box(
          x + (i - 7) * 0.711,
          1.803 + k * 0.514,
          -3.538,
          0.687,
          0.491,
          0.059,
          rng() > 0.4 ? '#b2c2c5' : '#d0dbd7'
        )
      }
    }
    g.box(x, 2.89, -3.485, 10.813, 0.272, 0.038, '#336d85')
    g.box(x, 2.65, -3.476, 10.798, 0.096, 0.038, '#203a52')
    g.box(x, 1.986, -3.432, 2.763, 0.86, 0.067, navy)
    g.sign(x, 1.983, -3.385, 2.706, 0.811, '14 St', '#202b3e', '#faf4df')
    for (const a of [-2.01, 1.985]) {
      g.box(x + a, 1.021, -1.531, 0.32, 2.064, 0.499, '#657e8a', 'litMetal')
      g.box(x + a, 1.846, -1.268, 0.277, 0.344, 0.073, coal)
      g.box(x + a, 1.739, -1.224, 0.18, 0.051, 0.027, '#52e1ae', 'flat')
      g.box(x + a + s * 0.409, 0.98, -1.529, 0.688, 1.21, 0.055, '#7eb9c6', 'glass')
    }
    for (const col of [3.525, 7.029, 12.487]) {
      Ibeam(g, col * s, 0, -2.051, rise - 0.627)
      lightBar(g, col * s, 1.067, rise - 0.891, 2.36, cool)
    }
    for (const z of [-2.417, 1.43]) ceiling(x, 4.684, z, 10.822, 0.285, 0.241, iron)
    for (const edge of [-1, 1]) fence(g.at(x + edge * 5.358, 0, 0.114, rightAngle), 7.803)
    fence(cut.at(x, 0, 3.991), 10.786, '#537784')
    const hang = g.at(7.22 * s, 3.223, -0.068)
    for (const a of [-1.062, 1.062]) hang.pole(a, 0.808, 0, 0.037, 1.135, steel)
    hang.box(0, 0, 0, 2.57, 0.723, 0.17, coal)
    hang.sign(0, 0.022, 0.102, 2.46, 0.627, s === -1 ? '←  Exit' : 'Exit  →', '#161c28', '#ffdb66')
    hang.box(0, -0.317, 0.106, 2.395, 0.029, 0.041, '#ffba46', 'flat')
    walker(g, s === 1 ? 4 : 5, 7.454 * s, 0, 1.045, -0.921 * s)
    walker(g, s === 1 ? 1 : 7, 12.153 * s, 0, -0.523, 1.94 * s)
    g.pool(x, 0.02, -2.715, 9.47, 2.12, '#4f8d99')
  }
  return cut
}
