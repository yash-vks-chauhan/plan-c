import * as T from 'three'
import { grid, times } from '../../src/places'
import {
  Model,
  type Rig,
  sides,
  rightAngle,
  iron,
  coal,
  brass,
  rail,
  light,
  random,
  full,
} from './model'
import { walker } from './people'
import { auto } from './street'
import { marquee } from './marquee'
import type { CityUniforms } from './blocks'

const red = '#ff1529'
const chrome = '#7c98ac'
function steps(g: Rig) {
  // Theatre district steps. The glass rails follow both the taper of the
  // staircase and its pitch. The glass-fronted booth is underneath.
  const x = 7.87
  for (let i = 0; i < 27; i++) {
    const z = -7.7 - 0.655 * i
    const w = 11.834 + 0.146 * i,
      h = 0.189 * (i + 1)
    g.box(x, h * 0.5 + 0.07, z, w, h, 0.67, '#bc0714')
    g.box(x, h + 0.074, z, w, 0.087, 0.652, red, 'flat')
    g.box(x, h - 0.011, z + 0.325, w, 0.107, 0.036, '#fe243c', 'flat')
    g.box(x, h + 0.102, z + 0.29, w, 0.025, 0.053, '#ffa184', 'flat')
    for (const side of sides) {
      g.box(x + side * w * 0.5, h + 0.627, z, 0.094, 1.158, 0.664, '#bce8fc', 'glass')
      if (i % 3 === 0) g.pole(x + side * w * 0.5, h + 0.561, z, 0.077, 1.181, chrome)
    }
    if (i % 4 === 0 || i === 26) g.flare(x, h + 0.113, z + 0.35, w * 1.48, 1.124, '#fa122b')
  }
  for (const s of sides) {
    g.between([x + s * 5.88, 1.352, -7.384], [x + s * 7.921, 6.38, -25.18], 0.102, rail)
    g.between([x + s * 5.88, 0.92, -7.384], [x + s * 7.921, 5.93, -25.18], 0.073, rail)
    g.pool(x + s * 7.97, 0.205, -15.9, 6.7, 31, red)
  }
  g.box(x, 2.586, -25.62, 15.92, 5.21, 1.29, iron)
  g.box(x, 5.779, -25.149, 15.813, 1.071, 0.053, rail, 'glass')
  g.box(x, 6.35, -25.167, 15.871, 0.079, 0.117, chrome)
  for (let i = 0; i < 8; i++) {
    g.box(x + (i - 3.5) * 1.91, 1.674, -26.29, 1.761, 1.553, 0.109, '#ffdfbf', 'flat')
    g.box(x + (i - 3.5) * 1.91, 1.23, -26.48, 1.76, 0.121, 0.552, chrome)
  }
  g.sign(x, 3.75, -26.32, 11, 1.742, 'TICKETS', red, light, Math.PI)
  g.pool(x, 0.173, -6, 21, 8, red)
  for (let i = 0; i < 24; i++) {
    const row = ((i * 13) % 20) + 5
    const offset = ((i * 5.357) % 11) - 5.5
    if (row < 13 && Math.abs(offset) < 2.8) continue
    walker(
      g,
      i + 13,
      x + offset,
      0.15 + row * 0.189,
      -7.7 - 0.655 * (row - 1),
      Math.sin(i * 1.751) * 0.658
    )
  }
}
function shop(g: Rig, x: number, z: number, yaw: number, w: number, name: string, paint: string) {
  const shop = g.at(x, 0, z, yaw),
    n = Math.floor(w / 2.27)
  shop.box(0, 2.97, -0.743, w, 5.998, 1.577, coal)
  for (let i = 0; i < n; i++) {
    const offset = ((i + 0.5) / n - 0.5) * w,
      dx = w / n - 0.219
    shop.box(offset, 2.11, 0.071, dx, 3.771, 0.052, i % 5 === 2 ? '#b5cdf2' : '#ffd397', 'flat')
    shop.box(offset, 1.503, 0.128, dx * 0.849, 2.29, 0.067, i % 3 ? '#49576d' : '#985641')
    shop.box(offset, 0.861, 0.192, dx * 0.928, 1.319, 0.095, coal)
    shop.box(offset, 0.917, 0.261, 0.096, 1.42, 0.086, paint, 'flat')
    shop.box(offset, 2.602, 0.194, dx, 0.266, 0.125, chrome)
  }
  shop.box(0, 4.783, 0.542, w, 1.327, 1.86, coal)
  shop.sign(0, 4.768, 1.496, Math.min(w * 0.911, 14.56), 1.115, name, coal, light)
  for (const s of sides) shop.box(0, 4.786 + s * 0.639, 1.491, w, 0.091, 0.133, paint, 'flat')
  for (let i = 0; i < Math.floor(w / 0.835); i++)
    shop.bean(-w * 0.5 + 0.42 + i * 0.835, 4.105, 1.328, 0.194, 0.172, 0.189, light, 'flat')
  shop.pool(0, 0.183, 1.382, w * 1.1, 8.41, paint)
}
function streetFurniture(g: Rig) {
  const positions = [-24, -9, 5, 19, 31]
  for (const s of sides) {
    for (const [i, z] of positions.entries()) {
      const x = s === 1 ? 20.67 : -15 + z * 0.224
      g.pole(x, 3.85, z, 0.213, 7.74, coal)
      g.pole(x, 0.622, z, 0.489, 1.092, iron)
      g.pole(x, 1.187, z, 0.371, 0.133, chrome)
      g.box(x, 7.585, z, 2.816, 0.214, 0.212, iron)
      for (const side of sides) {
        g.box(x + side * 1.186, 7.497, z, 0.75, 0.29, 0.389, chrome)
        g.box(x + side * 1.186, 7.307, z, 0.641, 0.146, 0.29, light, 'flat')
        g.flare(x + side * 1.186, 7.283, z, 2.375, 2.375, '#ffe9c3')
        g.flare(x + side * 1.186, 7.283, z, 3.689, 0.27, '#ffcc86')
      }
      g.pool(x, 0.211, z, 9, 11, '#dd9349')
      if (i === 4 || i === 0) {
        for (const a of [0, Math.PI]) {
          g.sign(
            x,
            5.52,
            z + 0.149 * Math.cos(a),
            2.856,
            0.58,
            s === 1 ? '7 AV' : 'BROADWAY',
            '#116446',
            light,
            a
          )
          g.sign(
            x,
            4.838,
            z + 0.149 * Math.cos(a),
            2.856,
            0.58,
            i === 4 ? 'W 46 ST' : 'W 47 ST',
            '#136648',
            light,
            a
          )
        }
      } else {
        g.box(x - 0.67, 4.929, z, 1.37, 2.585, 0.118, i % 2 === 0 ? red : '#215fd2')
        g.sign(x - 0.664, 5.401, z + 0.071, 1.196, 0.467, 'NYC', i % 2 === 0 ? red : '#215fd2', light)
        g.sign(
          x - 0.664,
          5.401,
          z - 0.071,
          1.196,
          0.467,
          'NYC',
          i % 2 === 0 ? red : '#215fd2',
          light,
          Math.PI
        )
      }
    }
  }
  for (let i = 0; i < 21; i++) {
    const z = -22.5 + i * 2.883
    g.pole(21.314, 0.581, z, 0.293, 1.061, chrome)
    g.pole(21.314, 0.937, z, 0.302, 0.085, light, 'flat')
  }
  for (let i = 0; i < 19; i++) {
    const x = i * 1.598 - 8.32
    g.pole(x, 0.57, 35.85, 0.281, 1.044, chrome)
    g.pole(x, 0.871, 35.85, 0.288, 0.082, light, 'flat')
  }
  // A small news kiosk and seating at the Broadway edge of the plaza.
  for (let i = 0; i < 5; i++) {
    const x = -9.69 + i * 1.63,
      z = 1.87 + i * 6.624
    const b = g.at(x, 0.101, z, 0.21)
    b.box(0, 0.257, 0, 1.043, 0.497, 3.914, chrome)
    b.box(0, 0.521, 0, 1.126, 0.139, 4.141, '#b68359')
    b.shadow(0, 0.029, 0, 2.46, 6.92)
    if (i === 4 || i === 0) {
      b.box(0, 1.535, 0, 1.725, 2.912, 4.312, coal)
      b.box(0, 3.064, 0, 2.921, 0.289, 4.84, '#ad272a')
      b.sign(0.874, 2.587, 0, 3.462, 0.594, 'DAILY NEWS', coal, light, rightAngle)
      b.box(0.921, 1.73, 0, 0.182, 0.946, 3.957, '#ffe1ab', 'flat')
      b.box(1.062, 1.295, 0, 0.62, 0.146, 4.109, chrome)
    }
  }
}
function plaza(g: Rig) {
  const rand = random(470)
  const visitors = [] as ((t: number) => void)[]
  const used: { x: number; z: number }[] = []
  for (let i = 0; i < 104; i++) {
    const x = rand() * 24 - 5,
      z = rand() * 38 - 4
    if (used.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 1.01)) continue
    if ((x < 0 && z > 21) || Math.abs(x - 12) < 2.8) continue
    used.push({ x, z })
    const who = walker(g, i + 31, x, 0.124, z, rand() * full)
    if (i % 10 === 0) {
      const col = [red, '#3b8fc7', '#eea631', '#a51247'][(i / 10) % 4]
      who.p.pole(0.266, 1.667, 0.077, 0.028, 1.112, chrome)
      who.p.piece('cap', 0.266, 2.016, 0.077, 1.618, 0.574, 1.618, col)
      who.p.bean(0.266, 2.331, 0.077, 0.086, 0.096, 0.086, iron)
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = i % 2 ? 16.777 + (i % 4) * 0.912 : -2.344 + (i % 8) * 1.369
    const z = rand() * 60,
      speed = 0.927 + rand() * 0.426
    const who = walker(g, 117 + i, x, 0.136, z, 0, true)
    visitors.push((t) => {
      const d = (speed * t + z) % 60
      who.p.position.z = d < 30 ? d + 1.84 : 61.84 - d
      who.p.rotation.y = d > 30 ? Math.PI : 0
      who.step(speed * t)
    })
  }
  // Seventh Avenue is southbound. Two yellow-cab lanes stay in their
  // section of the roadway and follow its change in bearing.
  for (let i = 0; i < 22; i++) {
    const cab = g.at(0, 0.257, 0, -rightAngle, true)
    const yellow = i % 4 !== 2
    auto(cab, yellow ? '#ffb81d' : i % 3 ? '#30455d' : '#e1ebf6', yellow)
    cab.scale.setScalar(1.09)
    const lane = i % 2
    visitors.push((t) => {
      const z = ((i * 17.256 + t * (6.97 + lane * 1.127)) % 379.632) - 118
      const x = z < 44 ? 29 + (z + 35) * 0.023 : 31 - Math.min(4.951, (z - 44) * 0.043)
      cab.position.set(x + (lane ? 2.919 : -2.876), 0.262, z)
      cab.rotation.y = -rightAngle + (z < 44 ? 0.023 : z < 158 ? -0.043 : 0)
    })
  }
  return (t: number) => {
    for (const visit of visitors) visit(t)
  }
}
export function broadway(uniforms: CityUniforms) {
  const group = new T.Group(),
    model = new Model()
  group.position.set(times.x, 0, times.z)
  group.rotation.y = -grid
  const board = marquee(uniforms),
    g = model.root
  function screen(
    x: number,
    y: number,
    z: number,
    angle: number,
    w: number,
    h: number,
    art: number,
    arc = 0
  ) {
    const q = g.at(x, y, z, angle),
      depth = arc ? (w * (1 - Math.cos(arc / 2))) / arc : 0
    const width = arc ? (2 * w * Math.sin(arc * 0.5)) / arc : w
    q.box(0, 0, -0.643 - depth, width + 0.425, h + 0.508, 1.021, coal)
    if (arc) {
      for (let j = 0; j < 18; j++) {
        const a = arc * ((j + 0.5) / 18 - 0.5)
        const frame = q.at((w / arc) * Math.sin(a), 0, (w / arc) * (Math.cos(a) - 1), a)
        frame.box(0, 0, -0.328, w / 17.94, h + 0.417, 0.415, iron)
      }
    }
    for (const s of sides) q.box(width * 0.5 * s, 0, -depth - 0.114, 0.207, h + 0.143, 0.293, chrome)
    board.panel(x, y, z, angle, w, h, art, arc)
  }
  const east = -rightAngle,
    west = rightAngle,
    south = Math.PI
  // From West 47th to 46th, following the diagonal edge of Broadway.
  for (const [x, z, w, name] of [
    [-26, -17, 17, 'ORCHESTRA'],
    [-21.37, 0.089, 17, 'THE RECORD ROOM'],
    [-16.8, 18.1, 19, 'BROADWAY'],
    [-13.478, 30.41, 7, 'DINER'],
  ] as const) {
    shop(g, x, z, west + 0.239, w, name, '#ff4c4b')
  }
  screen(-26, 22, -16, west + 0.232, 17, 31, 9)
  screen(-21.035, 12.94, 2.114, west + 0.238, 18.444, 14.221, 6)
  screen(-19.718, 24.97, 4.684, west + 0.249, 13.749, 8.915, 12)
  screen(-15.496, 16.285, 23.66, west + 0.234, 23.704, 20.26, 0)
  screen(-15.637, 32.262, 24.142, west + 0.234, 22.046, 10.777, 1)
  screen(-13.54, 16.287, 37.102, 0.235, 18.244, 20.664, 11)
  shop(g, 41.603, 5, east, 57, 'THEATRE   •   47', brass)
  screen(39.878, 18.323, -12.134, east, 30.459, 24.812, 10)
  screen(39.952, 52.99, -12.134, east, 30.459, 43.67, 4)
  screen(39.29, 15.616, 13.707, east, 19.696, 18.973, 8)
  screen(39.32, 38.623, 18.769, east, 28.781, 25.998, 3)
  screen(39.388, 14.87, 29.993, east, 12.037, 17.018, 13)
  screen(51.316, 14.093, 35.821, 0, 19.111, 15.514, 1)
  // Anchoring corner displays frame the Seventh Avenue vanishing point.
  shop(g, 4.959, 76.509, west, 43.477, 'THE BROADWAY STAGE', '#ff5727')
  screen(4.31, 20.623, 53.329, 2.346, 29.392, 28.648, 2, 1.086)
  screen(3.647, 40.217, 53.582, 2.346, 29.329, 9.414, 12, 1.086)
  screen(6.128, 18.032, 86.989, west, 43.224, 23.95, 4)
  screen(5.956, 48.603, 86.879, west, 44.596, 36.33, 15)
  screen(-16.352, 19.814, 52.891, south, 18.29, 26.513, 7)
  screen(-15.676, 45.711, 52.894, south, 25.325, 23.76, 14)
  screen(42.664, 26.518, 52.693, -2.365, 26.621, 39.654, 3, 0.894)
  screen(43.096, 57.438, 53.019, -2.365, 26.846, 20.936, 14, 0.894)
  screen(40.884, 20.319, 87.844, east, 42.621, 27.876, 15)
  screen(40.882, 44.011, 86.976, east, 42.562, 18.359, 6)
  screen(64.361, 16.073, 51.828, south, 20.396, 18.025, 9)
  screen(68.811, 41.993, 51.923, south, 28.923, 32.711, 10)
  shop(g, 41.016, 83.141, east, 59.717, 'S E V E N T H', '#6fd3f7')
  // North-facing walk back toward the stepped seating.
  screen(-2.685, 17.426, -43.68, 0, 27.684, 23.66, 8)
  screen(-2.542, 43.531, -43.474, 0, 28.515, 27.626, 11)
  screen(12.976, 23.46, -46.676, 0.671, 8.018, 35.088, 12)
  screen(46.735, 17.481, -42.578, -0.329, 16.793, 22.127, 5)
  screen(41.118, 40.624, -53.799, -1.334, 20.468, 22.119, 1)
  screen(-46.859, 22.453, -44.129, 0, 27.818, 32.639, 4)
  shop(g, -3.912, -44.021, 0, 30.845, 'PLAYHOUSE', red)
  // A stepped signal tower with the New Year's ball over One Times Square.
  g.box(44.465, 52.765, 312.65, 9.789, 105.53, 8.691, iron)
  g.box(44.462, 107.025, 312.753, 11.117, 3.98, 10.651, coal)
  g.pole(44.46, 121.312, 312.765, 0.711, 26.311, chrome)
  g.bean(44.46, 132.971, 312.765, 5.59, 5.59, 5.59, '#fbfcff', 'flat')
  g.flare(44.46, 132.971, 312.765, 19.511, 19.5, '#fffccc')
  g.sign(44.46, 106.621, 307.273, 10.7, 3.7, 'NYC', coal, light, Math.PI)
  for (let i = 0; i < 4; i++)
    screen(44.426, 19.011 + i * 24.411, 307.623, south, 10.898, 23.837, [1, 9, 13, 5][i])
  for (const [x, z, sign, upper] of [
    [10, 131, 5, 0],
    [44, 132, 13, 15],
    [12, 211, 11, 9],
    [57, 211, 12, 4],
  ]) {
    const a = x < 26 ? 2.392 : -2.392
    screen(x, 18.5, z, a, 17.281, 24, sign, 0.867)
    screen(x, 46.561, z, a, 17.123, 31.111, upper, 0.867)
  }
  const leds = board.build()
  group.add(leds.mesh)
  steps(g)
  streetFurniture(g)
  const crowd = plaza(g)
  model.mount(group)
  return {
    group,
    update(t: number) {
      const { x, y } = uniforms.focus.value
      group.visible = Math.hypot(times.x - x, times.z - y) < 1631
      if (group.visible) {
        model.materials.glow.opacity = 0.731 - 0.54 * uniforms.sun.value
        crowd(t)
        model.write()
      }
    },
    dispose() {
      model.dispose()
      leds.dispose()
      group.clear()
    },
  }
}
