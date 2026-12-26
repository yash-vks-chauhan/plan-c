import { coal, brass, full, iron, light, rightAngle, sides, steel, random, type Rig } from './model'
import { walker } from './people'
import { fence, slab } from './station'
import { positions } from '../../src/ride'

function tree(p: Rig, n: number) {
  const rand = random(n + 129)
  const greens = ['#146458', '#217868', '#3b9673', '#488552', '#67a368', '#538859']
  p.shadow(0, 0.017, 0, 3.2, 1.952)
  p.box(0, 0.039, 0, 0.95, 0.099, 0.82, '#313c43')
  p.pole(0, 0.955, 0, 0.184, 1.85, '#604139')
  for (let k = 0; k < 5; k++) {
    const a = (full * k) / 5
    p.between([0, 1.37, 0], [0.54 * Math.sin(a), 2.25, 0.54 * Math.cos(a)], 0.102, '#573a33')
  }
  for (let j = 0; j < 16; j++) {
    const a = j * 2.41
    const r = (1 - j / 18) * 0.677,
      h = j * 0.081 + 1.916
    const size = 0.64 + 0.746 * rand()
    p.piece(
      'leaf',
      r * Math.cos(a),
      h + 0.22 * rand(),
      r * Math.sin(a),
      size,
      size * 0.955,
      size,
      greens[Math.floor(rand() * 3 + j / 6)],
      'lit',
      rand(),
      a,
      rand()
    )
  }
}
function lamp(p: Rig) {
  p.pole(0, 1.8, 0, 0.076, 3.621, '#314559', 'litMetal')
  p.pole(0, 0.36, 0, 0.145, 0.72, iron)
  p.pole(0, 0.076, 0, 0.309, 0.152, iron)
  p.between([0, 3.43, 0], [0, 3.912, -0.45], 0.068, steel)
  p.between([0, 3.91, -0.427], [0, 3.91, -1.125], 0.068, steel)
  p.box(0, 3.91, -1.054, 0.287, 0.17, 0.69, iron)
  p.box(0, 3.818, -1.075, 0.246, 0.065, 0.548, '#fff1ae', 'flat')
  p.flare(0, 3.821, -0.972, 1.745, 1.618, '#faad52')
  p.pool(0, -0.126, -1.815, 4.15, 3.682, '#e2a458')
  p.pool(0, 0.015, 0.38, 3.031, 1.89, '#d28d44')
}
function tank(g: Rig) {
  for (const i of sides)
    for (const j of sides) {
      g.pole(i * 0.523, 0.563, j * 0.493, 0.081, 1.129, iron)
      g.between([i * 0.52, 0.023, j * 0.497], [-i * 0.52, 1.051, j * 0.497], 0.038, iron)
    }
  g.pole(0, 1.07, 0, 1.887, 0.134, iron)
  g.pole(0, 1.933, 0, 1.711, 1.676, '#9b5d41')
  for (let j = 0; j <= 3; j++) g.pole(0, j * 0.444 + 1.282, 0, 1.733, 0.07, '#493d37')
  g.piece('wedge', 0, 3.081, 0, 2.018, 0.651, 2.018, '#44637b')
  g.pole(0.936, 1.292, 0, 0.048, 2.581, steel)
}
function block(s: Rig, i: number) {
  const rand = random(918 + i)
  const w = [5.2, 5.75, 5.62, 6.3, 5.3][i],
    h = [4.81, 3.474, 3.33, 4.73, 3.035][i]
  const cladding = ['#794336', '#4b6171', '#8d6550', '#835143', '#3f5965'][i]
  const accent = ['#d76b3d', '#215950', '#ae493b', '#356984', '#87604c'][i]
  const shop = ['BOOKS', 'DELI', 'COFFEE', '14  MARKET', 'PIZZA'][i]
  s.box(0, h * 0.5, -0.91, w, h, 1.82, cladding)
  s.box(0, h + 0.02, -0.86, w + 0.076, 0.242, 2.027, iron)
  s.box(0, h + 0.16, -0.867, w * 0.996, 0.074, 1.926, '#617181')
  for (const k of sides) {
    s.box(k * (w / 2 - 0.114), h * 0.51, 0.059, 0.218, h, 0.223, '#564956')
    s.box(k * 1.51, h + 0.309, -0.82, 0.911, 0.306, 0.82, steel)
    s.pole(k * 1.511, h + 0.475, -0.888, 0.528, 0.041, iron)
  }
  if (i === 3) tank(s.at(0, h + 0.216, -0.744))
  if (i === 0 || i === 1) {
    s.pole(-1.213, h + 0.655, -0.161, 0.079, 1.182, steel)
    s.pole(-1.213, h + 1.052, -0.163, 0.042, 0.761, steel, 'lit', 0, rightAngle)
    s.box(1, h + 0.497, -1.019, 0.66, 0.756, 0.79, cladding)
  }
  s.box(0, 1.267, 0.079, w - 0.48, 2.463, 0.139, '#183143')
  for (let j = -2; j <= 2; j++) {
    const wi = (w - 0.705) / 5,
      x = j * wi
    const fill = rand() > 0.36 ? (i === 1 ? '#e0d4b0' : '#ffbd6e') : '#254258'
    s.box(x, 1.243, 0.168, wi - 0.092, 1.984, 0.034, fill, 'flat')
    s.box(x, 1.824, 0.206, wi, 0.066, 0.063, iron)
    s.box(x, 0.412, 0.205, wi, 0.193, 0.051, '#241d28')
    if (rand() > 0.6) s.box(x, 0.858, 0.213, wi * 0.8, 0.629, 0.052, '#825a46')
    if (h > 4) {
      s.box(x, 3.747, 0.051, 0.729, 1.109, 0.108, iron)
      const lit = rand() > 0.59
      s.box(x, 3.765, 0.134, 0.588, 0.951, 0.077, lit ? '#ffcf83' : '#283546', 'flat')
      s.box(x, 3.71, 0.181, 0.676, 0.065, 0.069, iron)
      s.box(x, 3.193, 0.151, 0.852, 0.114, 0.26, '#876e5c')
      if (lit) s.flare(x, 3.65, 0.178, 1.268, 1.674, '#9b5629')
    }
  }
  s.sign(0, 2.644, 0.226, Math.min(w - 0.25, 3.438), 0.579, shop, accent, light)
  s.pool(0, 0.02, 0.61, w, 1.224, '#cf7a40')
  if (i !== 1)
    for (let j = -5; j <= 5; j++) {
      const wi = (w - 0.143) / 11
      s.box(
        j * wi,
        2.107,
        0.495,
        wi,
        0.102,
        0.823,
        j % 2 === 0 || i === 3 ? accent : '#ddd3b6',
        'lit',
        0.308
      )
      s.box(j * wi, 1.924, 0.855, wi, 0.213, 0.069, j % 2 === 0 || i === 3 ? accent : '#ddd3b6')
    }
}
function auto(p: Rig, paint: string, cab = false) {
  p.shadow(0, 0.018, 0, 5.46, 2.114)
  p.shadow(0, 0.026, 0, 4.78, 1.706)
  p.box(0, 0.417, 0, 3.929, 0.419, 1.546, paint)
  p.box(-0.046, 0.686, 0, 3.96, 0.276, 1.616, paint)
  p.box(0.087, 0.287, 0, 3.84, 0.172, 1.487, coal)
  p.box(-0.156, 0.989, 0, 1.934, 0.476, 1.39, '#163148', 'litMetal')
  p.box(-0.136, 1.257, 0, 1.98, 0.127, 1.435, paint)
  p.box(1.155, 0.956, 0, 0.116, 0.825, 1.422, '#31516a', 'litMetal', 0, 0, 0.963)
  p.box(-1.365, 0.971, 0, 0.128, 0.722, 1.422, '#2b4154', 'litMetal', 0, 0, -0.763)
  p.box(1.71, 0.784, 0, 0.586, 0.11, 1.536, paint)
  for (const k of sides) {
    p.box(k * 1.969, 0.411, 0, 0.143, 0.166, 1.408, paint)
    p.box(k * 1.997, 0.457, 0, 0.063, 0.158, 0.49, '#f4b847')
    p.box(-0.15, 0.996, k * 0.694, 0.09, 0.487, 0.041, coal)
    p.box(-0.12, 0.744, k * 0.809, 2.472, 0.036, 0.019, '#1d2631')
    p.box(0.721, 0.929, k * 0.814, 0.168, 0.107, 0.153, paint)
    p.box(1.148, 0.974, k * 0.718, 0.068, 0.841, 0.054, paint, 'lit', 0, 0, 0.96)
    p.box(-1.343, 0.988, k * 0.724, 0.072, 0.749, 0.051, paint, 'lit', 0, 0, -0.762)
    p.box(1.956, 0.656, k * 0.532, 0.098, 0.206, 0.416, '#fff2c2', 'flat')
    p.box(-2.013, 0.635, k * 0.581, 0.083, 0.152, 0.365, '#ff4933', 'flat')
    p.flare(-2.052, 0.625, k * 0.586, 0.844, 0.523, '#f62e12', -rightAngle)
    p.pool(2.95, 0.011, k * 0.539, 3.511, 1.125, '#ffe2a8')
    p.pool(-2.28, 0.016, k * 0.505, 1.984, 0.846, '#de3215')
    for (const j of sides) {
      const x = j * 1.304
      p.pole(x, 0.331, k * 0.748, 0.649, 0.211, '#0b1422', 'lit', rightAngle)
      p.pole(x, 0.331, k * 0.858, 0.393, 0.035, steel, 'litMetal', rightAngle)
      p.pole(x, 0.331, k * 0.881, 0.264, 0.029, iron, 'lit', rightAngle)
    }
    if (cab) p.sign(0.158, 0.521, 0.823, 0.674, 0.274, 'TAXI', '#ffb81c', '#121920')
  }
  if (cab) {
    p.box(-0.119, 1.389, 0, 0.782, 0.154, 0.463, coal)
    p.box(-0.119, 1.533, 0, 0.756, 0.172, 0.354, '#ffedbe', 'flat')
    p.sign(-0.119, 1.532, 0.181, 0.706, 0.184, 'TAXI', '#ffce57', '#28323e')
    p.flare(-0.119, 1.538, 0.296, 1.371, 0.397, '#ffd062')
  }
}
// Clock is in scene seconds. A common lane speed preserves headway.
export function street(g: Rig) {
  const width = 29.422
  const floor = slab(g, [positions[611].x, positions[612].x])
  floor(0, -0.53, -0.709, width, 0.47, 10.487, iron)
  floor(0, -0.235, -1.246, width, 0.156, 3.987, '#20324b')
  floor(0, -0.131, 2.513, width, 0.254, 4.045, '#9aa8ae')
  g.box(0, -0.163, -4.584, width, 0.265, 2.87, '#8a9ba7')
  g.box(0, -0.239, 4.518, width, 0.431, 0.119, '#44576b')
  for (const h of [-0.344, -0.538, -0.683])
    g.pole(0, h, 4.592, 0.061, width - 0.131, steel, 'litMetal', 0, rightAngle)
  for (let n = -14; n <= 14; n++) {
    floor(n, -0.003, 2.504, 0.018, 0.011, 4.02, '#5d6e7f')
    if (n % 2 === 0) g.box(n, -0.144, -2.917, 1.315, 0.017, 0.058, '#af9874')
  }
  for (const z of [0.581, 1.942, 3.735]) floor(0, -0.003, z, width, 0.011, 0.018, steel)
  for (let j = -3; j <= 3; j++) g.box(-2 + j * 0.415, -0.145, -1.324, 0.233, 0.014, 3.193, '#c8c9b1')
  for (const [i, x] of [-11.492, -5.969, -0.221, 5.816, 11.687].entries())
    block(g.at(x, -0.014, -4.142), i)
  for (const x of [-13.671, -6.837, 5.874, 13.407]) tree(g.at(x, 0.015, 1.112), Math.floor(x * 12))
  for (const x of [-11.916, -3.885, 3.706, 11.964]) lamp(g.at(x, 0, 0.654))
  for (const s of sides) {
    fence(g.at(12.735 * s, 0, 4.399), 3.29, iron)
    for (const x of [3.02, 4.85, 11.385, 12.702]) {
      g.pole(x * s, 0.351, 0.62, 0.119, 0.679, iron)
      g.pole(x * s, 0.539, 0.62, 0.131, 0.081, brass, 'flat')
    }
  }
  // Original entrance hardware, marquee and globe lamps.
  const gate = g.at(0.006, 0, 1.148)
  for (const s of sides) {
    gate.pole(s * 1.837, 1.239, 0, 0.093, 2.478, iron)
    gate.bean(s * 1.837, 2.436, 0, 0.332, 0.334, 0.343, '#59e8ab', 'flat')
    gate.flare(s * 1.837, 2.454, 0, 0.83, 0.83, '#46e5bf')
    fence(gate.at(s * 1.844, 0, 0.924, rightAngle), 1.813, iron)
  }
  gate.box(0, 1.855, 0, 3.65, 0.794, 0.125, coal)
  gate.sign(0, 1.91, 0.078, 3.572, 0.571, '6 Av Station', '#09121f')
  gate.box(0, 2.18, 0.088, 3.573, 0.031, 0.019, light, 'flat')
  gate.box(0, 1.584, 0.088, 3.572, 0.049, 0.022, '#ffa839', 'flat')
  gate.box(0, 0.007, 0.744, 3.56, 0.021, 1.869, '#172636')
  for (let j = 0; j < 5; j++) gate.box(0, 0.026, 0.62 + j * 0.218, 3.44, 0.018, 0.058, '#607789')
  const ave = g.at(-3.51, 0, 3.904)
  ave.pole(0, 1.51, 0, 0.094, 3.084, steel)
  ave.sign(0, 2.946, 0.089, 1.802, 0.482, 'W 14 St', '#12644e')
  ave.sign(0.213, 2.48, 0.111, 1.494, 0.431, '6 Av', '#15543d', light, -0.426)
  ave.box(0, 1.9, -0.166, 0.503, 0.85, 0.345, brass)
  ave.box(0, 1.895, 0.04, 0.428, 0.789, 0.168, coal)
  ave.bean(0, 1.697, 0.129, 0.231, 0.23, 0.047, '#7effcc', 'flat')
  walker(g, 1, -6.14, 0, 1.704, 1.181)
  walker(g, 7, 11.425, 0, 2.119, -1.003)
  walker(g, 6, 2.538, 0, 1.123, 2.893)
  const walkers = sides.map((s) => ({
    side: s,
    ...walker(g, s === 1 ? 8 : 3, s * 8, 0, s === 1 ? 3.851 : 4.245, s * rightAngle, true),
  }))
  const cars = ['#ffaf19', '#a04b46', '#3490a6'].map((c, i) => {
    const p = g.at(0, -0.149, -1.265, 0, true)
    auto(p, c, i === 0)
    return p
  })
  const steam = g.at(-11.36, 0, 3.341, 0, true)
  const wisps = Array.from({ length: 6 }, () => steam.at(0, 0, 0))
  for (const a of wisps) a.piece('quad', 0, 0, 0, 1.422, 1.967, 1, '#ebfaff', 'mist')
  g.pole(-11.36, 0.005, 3.341, 0.663, 0.044, iron)
  return (time: number) => {
    for (const [i, c] of cars.entries())
      c.position.x = ((time * 2.491 + 15.881 * i + 20.608) % 47.643) - 23.821
    for (const a of walkers) {
      const d = time * (a.side === 1 ? 0.859 : 1.03)
      a.p.position.x = a.side * (((d + 12 + a.side * 5) % 32) - 16)
      a.step(d)
    }
    for (let i = 0; i < wisps.length; i++) {
      const k = (time * 0.44 + i / wisps.length) % 1
      const v = wisps[i]
      v.position.set(0.74 * k + 0.116 * Math.sin(k * full), 0.137 + 1.922 * k, 0.053 * i)
      v.scale.setScalar(0.06 + Math.sin(k * Math.PI) * 0.82)
    }
  }
}
