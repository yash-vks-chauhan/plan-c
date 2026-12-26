import { coal, iron, rail, rightAngle, light, random, sides, steel, type Rig } from './model'
import { tank } from './street'

// Local x follows the L. Only dress the walls facing the station or siding.
// Keep the survey shells, roof heights and the gaps to Van Sinderen Ave.
const coping = '#ae9a83',
  channel = '#303d43'
function mechanical(roof: Rig) {
  roof.shadow(0, 0.043, 0, 7.77, 6.13)
  roof.box(0, 0.47, 0, 3.83, 0.922, 2.24, '#7b8c94')
  roof.box(0, 0.149, 0, 4.04, 0.259, 2.39, iron)
  roof.box(0, 0.973, 0, 3.96, 0.095, 2.32, rail)
  for (const s of sides) {
    for (let i = 1; i <= 4; i++) roof.box(0, 0.216 + i * 0.139, s * 1.136, 3.45, 0.073, 0.069, channel)
    const x = 0.914 * s
    roof.pole(x, 1.039, 0, 1.511, 0.097, steel)
    roof.pole(x, 1.084, 0, 1.345, 0.063, coal)
    roof.pole(x, 1.141, 0, 0.334, 0.101, steel)
    for (let i = 0; i < 6; i++)
      roof.box(x, 1.128, 0, 1.363, 0.046, 0.041, channel, 'lit', 0, (i * Math.PI) / 6)
  }
}
function vent(g: Rig) {
  g.shadow(0, 0.056, 0, 4.22, 3.716)
  g.pole(0, 0.139, 0, 1.559, 0.272, iron)
  g.pole(0, 0.557, 0, 1.224, 0.725, steel)
  g.pole(0, 0.974, 0, 1.352, 0.267, channel)
  g.pole(0, 1.22, 0, 1.773, 0.347, rail)
  g.piece('cap', 0, 1.372, 0, 1.769, 0.476, 1.769, '#98a8b5')
}
function stair(g: Rig, step: number) {
  // Steel fire escape. The flights alternate between the landings.
  for (let i = 0; i < 5; i++) {
    const p = g.at(0, 4.91 + i * step, 0.124)
    p.box(0, 0, 0.786, 4.302, 0.131, 1.384, channel)
    p.box(0, -0.121, 1.448, 4.36, 0.259, 0.092, iron)
    for (const s of sides) {
      p.between([s * 1.884, -1.167, 0.103], [s * 1.884, 0, 1.407], 0.091, iron, 'lit', 'box')
      p.box(s * 2.081, 0.989, 0.808, 0.068, 0.092, 1.355, channel)
      for (let j = 0; j < 6; j++)
        p.box(s * 2.081, 0.497, 0.209 + j * 0.237, 0.053, 1.011, 0.059, channel)
    }
    for (let j = -10; j <= 10; j++) p.box(j * 0.201, 0.538, 1.436, 0.043, 1.078, 0.055, channel)
    p.box(0, 1.037, 1.426, 4.326, 0.079, 0.067, channel)
    if (i === 4) continue
    const s = i % 2 === 0 ? 1 : -1
    for (const z of [0.506, 1.225]) {
      p.between([-1.736 * s, 0, z], [1.736 * s, step, z], 0.119, iron, 'lit', 'box')
      p.between([-1.736 * s, 0.89, z], [1.736 * s, step + 0.89, z], 0.052, channel)
    }
    for (let j = 1; j < 15; j++) {
      const x = (j / 15 - 0.5) * 3.472 * s,
        y = (j / 15) * step
      p.box(x, y, 0.857, 0.264, 0.058, 0.769, steel)
      if (j % 3 === 0) p.box(x, y + 0.463, 1.224, 0.048, 0.886, 0.049, channel)
    }
  }
}
function loading(p: Rig, width: number, height: number, index: number) {
  const w = Math.min(4.247, width - 0.949)
  p.box(0, height * 0.5, 0.162, w + 0.208, height + 0.186, 0.162, channel)
  p.box(0, height * 0.5, 0.263, w, height, 0.057, index % 2 ? '#717b82' : '#61788a')
  for (let j = 0.342; j < height - 0.1; j += 0.238) p.box(0, j, 0.297, w, 0.038, 0.04, channel)
  for (const s of sides) {
    p.box(s * w * 0.494, height * 0.5, 0.339, 0.088, height, 0.063, rail)
    p.pole(s * (w * 0.5 + 0.298), 0.667, 0.659, 0.158, 1.193, '#e9a232')
    for (const y of [0.551, 0.94]) p.pole(s * (w * 0.5 + 0.298), y, 0.659, 0.162, 0.148, iron)
  }
  p.box(0, height + 0.155, 0.484, w + 0.436, 0.162, 0.926, iron)
  p.box(0, height + 0.1, 0.788, 0.921, 0.128, 0.131, light, 'flat')
  p.flare(0, height - 0.063, 0.833, 3.124, 1.325, '#faa044')
  p.pool(0, 0.18, 1.394, w * 1.8, 6.449, '#ef9842')
}
function masonry(f: Rig, length: number, height: number, bays: number, floors: number, seed: number) {
  const rng = random(seed)
  const high = floors > 2,
    pitch = length / bays,
    base = high ? 4.952 : floors === 2 ? 4.615 : 4.462
  const step = (height - base - 0.785) / Math.max(1, floors - 1)
  const brick = high ? '#904e3c' : floors === 2 ? '#894739' : '#9a7252'
  const pier = high ? '#9b6045' : '#956148'
  f.box(0, height * 0.5, 0.035, length, height, 0.157, brick)
  f.box(0, 0.451, 0.144, length, 0.879, 0.137, '#807467')
  f.box(0, height - 0.316, 0.167, length + 0.194, 0.287, 0.376, '#4a3e39')
  f.box(0, height + 0.071, 0.138, length + 0.338, 0.263, 0.485, coping)
  f.box(0, base - 0.245, 0.169, length + 0.092, 0.175, 0.274, coping)
  for (let j = 0; j <= bays; j++) {
    const x = j * pitch - length * 0.5
    f.box(x, height * 0.495, 0.156, 0.507, height * 0.987, 0.318, pier)
    f.box(x, height - 0.547, 0.241, 0.65, 0.268, 0.363, coping)
    f.box(x, 0.738, 0.222, 0.606, 1.449, 0.358, '#796556')
    if (j === 0 || j === bays) continue
    if (j % 4 === 1) {
      f.pole(x, height * 0.5, 0.434, 0.136, height, channel)
      for (let k = 0; k < floors; k++) f.pole(x, base - 0.954 + k * step, 0.434, 0.188, 0.138, steel)
    }
  }
  for (let j = 0; j < bays; j++) {
    const p = f.at((j + 0.5) * pitch - length * 0.5, 0, 0.039)
    const dark = high ? rng() > 0.43 : rng() > 0.657
    const start = !high || j === 1 || j === bays - 2 ? 1 : 0
    if (start) loading(p, pitch, base - 0.87, j)
    for (let k = start; k < floors; k++) {
      const y = k ? base + (k - 0.463) * step : 2.598,
        h = k ? step * 0.674 : 2.782,
        w = pitch - 1.198
      const lit = rng() > (dark ? 0.801 : 0.368)
      const tone = lit ? (rng() > 0.6 ? '#b68760' : '#ddae77') : rng() > 0.49 ? '#435662' : '#344351'
      p.box(0, y, 0.128, w + 0.17, h + 0.172, 0.135, '#352d2b')
      p.box(0, y, 0.204, w, h, 0.03, tone, lit ? 'flat' : 'litMetal')
      p.box(0, y - h * 0.5 - 0.051, 0.239, w + 0.439, 0.142, 0.336, coping)
      p.box(0, y + h * 0.5 + 0.072, 0.182, w + 0.313, 0.176, 0.193, '#9b8069')
      const panes = high ? 5 : 6
      if (lit && rng() > 0.397) {
        // A partly lowered blind, with the light from below still exposed.
        const blind = 0.298 + rng() * 0.849
        p.box(0, y + (h - blind) * 0.5, 0.232, w, blind, 0.019, '#705e50')
      }
      for (let n = 1; n < panes; n++) p.box(w * (n / panes - 0.5), y, 0.251, 0.068, h, 0.056, channel)
      for (const s of sides) p.box(0, y + s * h * 0.169, 0.252, w, 0.067, 0.054, channel)
      if (high && rng() > 0.901) {
        p.box(0.667, y - h * 0.5 + 0.161, 0.39, 1.069, 0.504, 0.52, '#a09683')
        for (let m = 0; m < 3; m++)
          p.box(0.667, y - h * 0.5 + m * 0.122, 0.666, 0.871, 0.056, 0.068, channel)
      }
    }
  }
  if (high && bays >= 10) stair(f.at(-pitch * 1.31, 0, 0.432), step)
}
function delivery(p: Rig, paint: string) {
  p.shadow(0, 0.163, 0, 12.386, 5.683)
  p.box(0, 0.767, 0, 8.131, 0.338, 2.238, channel)
  p.box(0.847, 2.19, 0, 6.234, 2.548, 2.391, '#e9e9df')
  p.box(0.841, 3.466, 0, 6.277, 0.083, 2.433, '#bfcacf')
  p.box(-3.171, 1.473, 0, 1.697, 1.34, 2.197, paint)
  p.box(-3.042, 2.412, 0, 1.529, 0.828, 2.156, iron)
  p.box(-2.946, 2.866, 0, 1.578, 0.157, 2.252, paint)
  p.box(-3.781, 2.42, 0, 0.095, 0.842, 2.141, '#475868', 'litMetal', 0, 0, -0.184)
  p.box(-4.074, 1.351, 0, 0.112, 0.651, 1.34, channel)
  for (let i = 0; i < 4; i++) p.box(-4.147, 1.119 + i * 0.127, 0, 0.069, 0.057, 1.416, steel)
  p.box(-4.137, 0.914, 0, 0.213, 0.248, 2.273, rail)
  for (const s of sides) {
    for (const x of [-3.129, 1.995, 3.106]) {
      p.pole(x, 0.532, s * 1.045, 0.934, 0.346, coal, 'lit', rightAngle)
      p.pole(x, 0.532, s * 1.23, 0.572, 0.067, rail, 'lit', rightAngle)
      p.pole(x, 0.532, s * 1.274, 0.249, 0.026, channel, 'lit', rightAngle)
    }
    p.box(-4.024, 1.349, s * 0.859, 0.098, 0.252, 0.377, '#b7c4cd')
    p.box(-3.775, 2.261, s * 1.211, 0.232, 0.406, 0.135, channel)
    p.box(0.791, 1.811, s * 1.209, 6.206, 0.225, 0.047, paint)
    for (let j = 0; j <= 6; j++)
      p.box(j * 1.018 - 2.191, 2.246, s * 1.219, 0.042, 2.449, 0.04, '#b5b8b3')
  }
}
function apron(g: Rig) {
  g.box(-54.614, 0.101, -29.752, 77.25, 0.048, 36.63, '#615f61')
  for (const z of [-42.481, -29.742]) {
    for (let i = 0; i < 14; i++) {
      const x = -92.302 + i * 3.18
      g.box(x, 0.139, z, 0.087, 0.014, 5.743, '#ccc2a4')
    }
    g.box(-71.636, 0.139, z + (z < -40 ? -2.878 : 2.878), 41.294, 0.014, 0.093, '#ccc2a4')
  }
  for (const x of [-73.6, -42.71]) {
    g.pole(x, 4.917, -23.714, 0.165, 9.824, steel)
    g.pole(x, 0.562, -23.714, 0.553, 0.931, '#cd9336')
    g.box(x, 9.851, -23.714, 1.673, 0.143, 0.461, iron)
    g.box(x, 9.764, -23.714, 1.55, 0.06, 0.378, light, 'flat')
    g.flare(x, 9.763, -23.714, 5.72, 3.65, '#f5a851', -rightAngle)
    g.pool(x, 0.171, -23.714, 18.438, 17.491, '#f3ab72')
  }
  for (const z of [-19.723, -25.636, -31.391, -36.883, -43.226]) {
    g.box(-26, 0.141, z, 14, 0.031, 0.089, '#dbc18d')
  }
  delivery(g.at(-22.765, 0.085, -22.7, -0.048), '#7b3c2c')
  delivery(g.at(-24.577, 0.085, -33.924, 0.126), '#29616a')
  delivery(g.at(-21.471, 0.085, -48.285, 0), '#354966')
  // Shipping skids and empty roll-off bins occupy only the rear strip.
  for (let i = 0; i < 6; i++) {
    const x = -48.237 + i * 2.661
    for (let k = 0; k < 3 + (i % 4); k++) {
      g.box(x, 0.239 + k * 0.217, -45.418, 2.23, 0.172, 1.492, k % 2 ? '#cda77f' : '#a57146')
    }
  }
  for (const x of [-90.478, -87.501]) {
    g.box(x, 0.918, -18.166, 2.39, 1.591, 4.674, '#39685b')
    g.box(x, 1.698, -18.166, 2.13, 0.194, 4.372, '#233b43')
    for (let j = 0; j < 5; j++) g.box(x, 0.932, -20.438 + 1.127 * j, 2.541, 1.477, 0.088, '#354b42')
  }
}
export function warehouses(g: Rig) {
  apron(g)
  function wall(a: number, b: number, c: number, d: number, h: number, count: number, n: number) {
    const length = Math.hypot(c - a, d - b)
    const face = g.at((a + c) / 2, 0, (b + d) / 2, -Math.atan2(d - b, c - a))
    masonry(face, length, h, count, n, 10481 + count * 111)
  }
  wall(-14.5, -56.8, -15.2, -11.6, 23, 10, 6)
  wall(-15.2, -11.6, 13.3, -11.6, 23, 6, 6)
  // Yard side and north wall of the long, lower buildings.
  wall(-38.6, 27.2, -137.5, 27.2, 10, 17, 2)
  wall(-38.9, 64.8, -38.6, 27.2, 10, 7, 2)
  wall(36.6, -11.1, 116.1, -10.8, 5, 14, 1)
  wall(36.8, -38, 36.6, -11.1, 5, 5, 1)
  const roof = g.at(0, 23, 0)
  const tower = roof.at(-7.831, 0.037, -39.751)
  tower.scale.setScalar(2.227)
  tank(tower)
  roof.shadow(-7.831, 0.044, -39.751, 7.135, 6.886)
  for (const x of [-8.233, 1.103, 6.239]) mechanical(roof.at(x, 0, -20.47))
  for (const z of [-29, -33.467, -50.471, -47.679]) vent(roof.at(8.761, 0, z))
  roof.box(5.767, 1.433, -48.089, 4.18, 2.88, 6.913, '#854939')
  roof.box(5.767, 2.901, -48.089, 4.549, 0.179, 7.365, iron)
  for (let i = 0; i < 6; i++) {
    const x = -48.874 - i * 12.94
    mechanical(g.at(x, 10, 32.218))
    vent(g.at(x, 10, 42.56))
    vent(g.at(x, 10, 56.582))
    if (i < 5) mechanical(g.at(45.187 + 13.24 * i, 5, -30.143))
  }
}
