import { chrysler, empire, flatiron, freedom, grid, vanderbilt, type Location } from '../../src/places'
import { Architecture, LIMESTONE, GLASS, STEEL, WALL } from './architecture'
import { type Rig, rail, steel, light, iron, cool, sides, brass } from './model'

const offset = (g: Rig, p: Location, a = grid) => g.at(p.x, 0, p.z, -a)
function spire(g: Rig, from: number, to: number, diameter: number) {
  const h = to - from
  for (let i = 0; i < 7; i++) {
    g.pole(
      0,
      from + ((i + 0.5) * h) / 7,
      0,
      diameter * (1 - i * 0.129),
      h / 7 + 0.12,
      i % 2 ? rail : steel
    )
    g.pole(0, from + ((i + 0.1) * h) / 7, 0, diameter * (1 - i * 0.129) + 0.43, 0.49, light, 'flat')
  }
  g.bean(0, to, 0, 1.13, 1.32, 1.13, '#ff4321', 'flat')
  for (const a of [0, Math.PI / 2]) g.flare(0, to, 0, 9, 9, '#ff4711', a)
}
function trim(g: Rig, w: number, d: number, y: number, h: number, color: string, glow = false) {
  g.box(0, y, 0, w, h, d, color, glow ? 'flat' : 'lit')
  if (glow)
    for (const k of sides) {
      g.flare(0, y, d * 0.503 * k, w * 1.61, h * 8, color)
      g.flare(w * 0.503 * k, y, 0, d * 1.61, h * 8, color, Math.PI / 2)
    }
}
function empireState(root: Rig, kit: Architecture) {
  const g = offset(root, empire)
  const { box } = kit.section(empire, grid)
  box(-8, 0, 0, 23, 126, 58)
  box(0, 0, 23, 65, 92, 54)
  box(0, 0, 65, 87, 78, 51)
  box(0, 0, 87, 256, 54, 42)
  box(0, 0, 256, 289, 48, 38)
  box(0, 0, 289, 314, 41, 33)
  box(0, 0, 314, 323, 36, 29)
  for (const s of sides) {
    box(0, s * 22, 56, 273, 34, 9)
    box(0, s * 20.59, 272, 306, 26, 6, WALL, 23, 5)
    box(s * 26, 0, 78, 230, 8, 27)
    box(s * 24, 0, 227, 274, 7, 21)
    for (let i = -2; i <= 2; i++) {
      g.box(i * 7.51, 167, s * 26.62, 1.26, 207, 1.06, '#b6ada0')
      g.box(s * 30.09, 157, i * 5.94, 0.8, 141, 0.95, '#d2c7b4')
    }
    for (let j = -1; j <= 1; j++) g.box(j * 9.46, 288, s * 23.624, 1.715, 35, 0.955, '#efd6b5')
    for (const k of sides) {
      g.box(20.829 * s, 300, k * 15.875, 0.84, 23, 0.82, '#ffdda7', 'flat')
      g.box(16.275 * s, 288, k * 20.637, 0.68, 29, 0.772, '#ffe8c0', 'flat')
      g.box(23.575 * s, 270, k * 18.877, 0.758, 27, 0.792, '#f9d19b', 'flat')
    }
  }
  for (const [y, w, d] of [
    [65, 95, 56],
    [87, 80, 53],
    [256, 56, 44],
    [289, 49, 39],
    [307, 43, 35],
    [314, 42, 34],
  ]) {
    trim(g, w, d, y, 0.886, '#d6c7b3')
    if (y >= 289) trim(g, w + 0.02, d + 0.02, y - 0.747, 0.554, '#ffd598', true)
  }
  for (const [y, w, d, h] of [
    [323, 37, 30, 2.26],
    [326, 32, 26, 3.6],
    [329, 27, 21, 3.24],
    [332, 23, 18, 3.18],
  ]) {
    trim(g, w, d, y, h, '#d9d4c9')
    trim(g, w + 0.4, d + 0.4, y - 0.868, 0.44, '#ffdea2', true)
  }
  g.pole(0, 349, 0, 13.944, 34.12, '#b4b6b3')
  g.pole(0, 370.55, 0, 10.82, 13.63, steel)
  g.piece('wedge', 0, 379.57, 0, 11.133, 6.65, 11.133, rail)
  for (let i = 0; i < 12; i++) {
    const p = g.at(0, 0, 0, (i * Math.PI) / 6)
    p.box(0, 349, 7.13, 0.793, 33.71, 0.79, '#ffdd9f', 'flat')
    p.box(0, 370.54, 5.546, 0.537, 9.74, 0.476, cool, 'flat')
    if (i % 3 === 0) {
      p.between([0, 333, 11.384], [0, 363, 6.64], 1.46, '#c3beb1', 'lit', 'box')
      p.flare(0, 349, 7.8, 21.1, 49.1, '#f6a857')
    }
  }
  for (const [y, w, h] of [
    [335, 17, 1.55],
    [362, 15, 1.01],
    [366, 16, 2.57],
    [368, 14, 1.22],
    [375, 13, 1.15],
  ])
    g.pole(0, y, 0, w, h, light, 'flat')
  spire(g, 380, 443, 3.756)
}
function chryslerBuilding(root: Rig, kit: Architecture) {
  const g = offset(root, chrysler)
  const { box } = kit.section(chrysler, grid)
  box(0, 0, 0, 65, 63, 48)
  box(0, 0, 64, 116, 54, 44)
  box(0, 0, 115, 172, 45, 42)
  box(0, 0, 171, 215, 39, 38)
  for (const [y, w] of [
    [62, 63],
    [111, 54],
    [166, 45],
    [211, 39],
  ]) {
    for (let j = 0; j < 3; j++)
      trim(g, w + 0.83, Math.min(w, 48) + 0.74, y + j * 1.463, 0.648, j === 2 ? rail : iron)
  }
  box(0, 0, 213, 282, 36, 36, STEEL, 3.1, 3.1)
  // Stepped steel fans and triangular lights, repeated on all four faces.
  for (let side = 0; side < 4; side++) {
    const sideRig = g.at(0, 0, 0, (side * Math.PI) / 2)
    for (let j = 0; j < 7; j++) {
      const y = 212.33 + j * 10.02
      const r = 18.75 - j * 2.175
      const face = sideRig.at(0, y, r)
      const arc = (k: number, f = 1, z = 0.715) => [
        r * f * Math.cos((k * Math.PI) / 24),
        r * 0.793 * f * Math.sin((k * Math.PI) / 24),
        z,
      ]
      face.box(0, -3.39, 0, r * 2, 7.86, 0.87, '#a9b6c1')
      for (let i = 0; i < 24; i++) {
        const u = ((i + 0.5) * Math.PI) / 24,
          x = r * Math.cos(u),
          b = r * 0.793 * Math.sin(u)
        face.box(
          x,
          b * 0.5,
          0.438,
          Math.max(0.429, r * 0.151 * Math.sin(u)),
          b + 0.62,
          0.456,
          i % 3 === 0 ? steel : rail
        )
        face.between(arc(i, 1, 1.015), arc(i + 1, 1, 1.015), 0.437, light, 'flat', 'box')
        face.between(arc(i, 0.62), arc(i + 1, 0.62), 0.361, iron, 'lit', 'box')
      }
      for (let i = 0; i < 8; i++) {
        const tip = arc(i * 3 + 1.5, 0.96, 1.031)
        const left = arc(i * 3 + 0.19, 0.667, 1.031),
          right = arc(i * 3 + 2.81, 0.667, 1.031)
        face.between(left, tip, 0.399, iron, 'lit', 'box')
        face.between(tip, right, 0.397, iron, 'lit', 'box')
        face.between(left, right, 0.315, '#fff2cc', 'flat', 'box')
      }
      face.flare(0, r * 0.52, 1.086, r * 2.59, r * 1.62, '#b4dbff')
    }
    for (const y of [115, 175, 205]) {
      const r = y === 115 ? 21.71 : 18.734
      const fin = sideRig.at(r, y, r, Math.PI * 0.25)
      fin.box(0, 0, 2, 2.7, 2.796, 6.8, steel, 'litMetal')
      fin.box(0, 1.415, 4.376, 1.861, 0.764, 4.99, rail, 'lit', -0.36)
      fin.box(0, 1.859, 7.19, 1.469, 0.764, 1.966, rail, 'lit', 0.307)
      fin.box(0, 1.528, 7.736, 0.681, 0.416, 1.18, light, 'flat')
    }
  }
  spire(g, 279, 319, 3.75)
}
function worldTradeCenter(root: Rig, kit: Architecture) {
  const yaw = 0.149
  const g = offset(root, freedom, yaw)
  const { face, box } = kit.section(freedom, yaw)
  box(0, 0, 0, 57, 59.7, 59.7, STEEL)
  const ring: [[number, number], [number, number], [number, number], [number, number]] = [
    [-30, 30],
    [30, 30],
    [30, -30],
    [-30, -30],
  ]
  const top = [
    [0, 27],
    [27, 0],
    [0, -27],
    [-27, 0],
  ]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const a = ring[i],
      b = ring[j],
      p = top[i],
      q = top[j]
    face(
      [
        [a[0], 57, a[1]],
        [b[0], 57, b[1]],
        [p[0], 417, p[1]],
      ],
      GLASS
    )
    face(
      [
        [p[0], 417, p[1]],
        [q[0], 417, q[1]],
        [b[0], 57, b[1]],
      ],
      GLASS
    )
    for (const end of [a, b])
      g.between([end[0], 57, end[1]], [p[0], 417, p[1]], 0.977, '#a4ceda', 'lit', 'box')
    const side = g.at(0, 0, 0, (i * Math.PI) / 2)
    for (let j = -14; j <= 14; j++) side.box(j * 2, 27.7, 29.898, 0.452, 55.4, 0.472, rail)
    side.box(0, 56, 30.14, 60.272, 1.921, 0.5, cool, 'flat')
  }
  const crown = g.at(0, 0, 0, Math.PI * 0.25)
  for (const [h, size] of [
    [416, 38.2],
    [419, 34.91],
    [422, 31.275],
  ]) {
    crown.box(0, h, 0, size, 1.29, size, h === 416 ? cool : steel, h === 416 ? 'flat' : 'lit')
  }
  for (let i = 0; i < 12; i++) {
    const arm = crown.at(0, 0, 0, (i * Math.PI) / 6)
    arm.between([0, 422, 9.44], [0, 442, 8.76], 0.695, rail)
    if (i % 3 === 0) arm.between([0, 422, 14.247], [0, 475, 1.129], 0.295, rail)
  }
  for (const y of [427, 434, 441]) g.pole(0, y, 0, 23.52, 1.36, steel)
  spire(g, 422, 541.3, 4.38)
}
function oneVanderbilt(root: Rig, kit: Architecture) {
  const g = offset(root, vanderbilt)
  const { box } = kit.section(vanderbilt, grid)
  for (const [x, z, start, end, w, d] of [
    [0, 0, 0, 189, 64, 48],
    [-4, 0, 189, 304, 55, 44],
    [-8, 5, 304, 351, 47, 32],
    [-12, 10, 351, 381, 37, 20],
    [2, 11, 381, 397, 10, 16],
  ]) {
    box(x, z, start, end, w, d, GLASS, w - 3, d - 2)
    g.box(x, end, z, w - 0.58, 0.883, d - 0.58, cool, 'flat')
  }
  spire(g.at(2, 0, 11), 397, 427, 2.31)
}
// Local coordinates from the city's measured footprint, including the
// curved, narrow point. Cornices and window surrounds are reconstructed.
function flatironBuilding(root: Rig, kit: Architecture) {
  const { extrude, box } = kit.section(flatiron, grid)
  const g = offset(root, flatiron)
  const ring = [
    [-3.63, 30.15],
    [-1.3, 32.29],
    [23.08, 31.96],
    [24.59, 30.55],
    [24.3, 29],
    [3.42, -21.17],
    [1.1, -23.31],
    [-1.32, -28.734],
    [-1.911, -29.813],
    [-2.596, -30.072],
    [-3.247, -29.802],
    [-3.72, -29.226],
    [-3.91, -19.97],
  ]
  const pale = '#e8d5b1',
    buff = '#c9b699',
    aged = '#b5a28c'
  extrude(ring, 0, 86.659, LIMESTONE)
  box(5, 15, 86.516, 90.51, 8.88, 15.699, WALL)
  box(4.381, -1.674, 86.58, 88.51, 4.16, 7.929, STEEL)
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i],
      [u, v] = ring[(i + 1) % ring.length]
    const width = Math.hypot(u - x, v - z)
    const wall = g.at(0.5 * (x + u), 0, 0.5 * (z + v), -Math.atan2(v - z, u - x))
    for (const [y, h, d, color] of [
      [0.63, 1.12, 0.622, aged],
      [5.326, 0.699, 0.529, buff],
      [12.847, 0.397, 0.721, pale],
      [13.429, 0.377, 1.121, buff],
      [18.381, 0.592, 0.517, pale],
      [18.944, 0.175, 0.846, aged],
      [68.789, 0.469, 0.629, buff],
      [73.671, 0.236, 0.78, aged],
      [74.59, 0.547, 1.207, pale],
      [75.144, 0.333, 0.709, buff],
      [81.321, 0.711, 0.748, aged],
      [82.021, 0.324, 1.031, pale],
      [83.416, 0.441, 1.281, buff],
      [84.101, 0.853, 1.778, aged],
      [84.639, 0.389, 2.366, pale],
      [85.712, 1.803, 0.845, buff],
      [86.691, 0.294, 1.086, pale],
    ] as const)
      wall.box(0, y, d * 0.279, width + Math.min(d * 0.619, 0.714), h, d, color)
    if (width < 5.3) {
      wall.box(0, 41.829, 0.041, width + 0.06, 80, 0.231, buff)
      continue
    }
    const bays = Math.round(width / 2.316)
    const w = width / bays
    for (let j = 0; j <= bays; j++) {
      const a = w * j - width * 0.5
      if (j % 2 === 0) {
        wall.box(a, 43.717, 0.074, 0.498, 49.65, 0.372, buff)
        wall.box(a, 71.109, 0.058, 0.737, 3.843, 0.489, buff)
        for (const h of [18.79, 68.347, 69.478, 73.023]) wall.box(a, h, 0.128, 0.893, 0.357, 0.653, pale)
      }
      wall.pole(a, 9.226, 0.181, 0.732, 6.582, pale)
      wall.pole(a, 78.143, 0.236, 0.528, 5.344, buff)
      for (const h of [6.12, 12.373, 75.753, 80.649]) wall.box(a, h, 0.198, 0.888, 0.403, 0.792, aged)
      if (j === bays) continue
      const b = a + w * 0.5
      for (let j = 0; j < 3; j++) {
        const u = a + ((j + 0.5) * w) / 3
        wall.box(u, 82.88, 0.465, 0.278, 1.217, 0.922, pale)
        wall.box(u, 84.221, 1.067, 0.355, 0.396, 0.78, buff)
      }
      // Recessed shop windows and transoms at sidewalk level.
      wall.box(b, 3, 0.097, w - 0.359, 3.861, 0.158, '#29353c')
      wall.box(b, 2.948, 0.214, w - 0.554, 3.317, 0.079, '#476171')
      wall.box(b, 4.771, 0.277, w - 0.547, 0.324, 0.092, brass)
      wall.box(b, 3.781, 0.298, w - 0.51, 0.09, 0.136, aged)
      wall.box(b, 2.473, 0.295, 0.082, 2.581, 0.097, aged)
    }
  }
  for (let i = 0; i < 8; i++) {
    const cap = g.at(6.982, 87.029, i * 3.332 + 3.612)
    cap.box(0, 0, 0, 2.422, 0.93, 2.358, steel)
    for (const s of [-1, 1]) cap.pole(s * 0.589, 0.517, 0, 0.937, 0.089, iron)
  }
}
export function skyline(root: Rig, kit: Architecture) {
  empireState(root, kit)
  chryslerBuilding(root, kit)
  worldTradeCenter(root, kit)
  oneVanderbilt(root, kit)
  flatironBuilding(root, kit)
}
