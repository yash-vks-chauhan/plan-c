import * as T from 'three'
import { liberty, point, type Location } from '../../src/places'
import type { Atlas } from '../../src/district'
import { Architecture, MASONRY, LAWN, WALK } from './architecture'
import { type Rig, brass, iron, steel, light, sides, full, random } from './model'

// The borough outline contains the two piers. The building data has the
// outline of Fort Wood but folds the pedestal into its height. Triangulate
// the two concave footprints separately, then build the plinth above.
function grounds(root: Rig, kit: Architecture, atlas: Atlas, shore: Location[]) {
  const g = root.at(liberty.x, 0, liberty.z)
  const plan = kit.section(liberty)
  function cap(ring: Location[], y: number, kind: number) {
    const p = ring.map((t) => new T.Vector2(t.x, t.z))
    for (const tri of T.ShapeUtils.triangulateShape(p, []))
      plan.face(
        tri.map((i) => [ring[i].x, y, ring[i].z]),
        kind
      )
  }
  const fort = atlas
    .around(liberty.x, liberty.z, 150)
    .flatMap((c) => c.buildings)
    .find((b) => Math.hypot(b.x - liberty.x, b.z - liberty.z) < 20 && b.height > 22)
  if (!fort || shore.length < 3) return
  const wall = Array.from({ length: fort.points.length / 2 }, (_, i) => ({
    x: fort.points[i * 2] * 0.5 - liberty.x,
    z: fort.points[i * 2 + 1] * 0.5 - liberty.z,
  }))
  cap(shore, 0.179, LAWN)
  cap(wall, 8.384, WALK)
  const promenade = wall.map(({ x, z }) => ({ x: x * 1.159, z: z * 1.159 }))
  cap(promenade, 0.191, WALK)
  const rand = random(6138)
  function line(outline: Location[], fort: boolean) {
    for (const [i, a] of outline.entries()) {
      const b = outline[(i + 1) % outline.length],
        dx = b.x - a.x,
        dz = b.z - a.z
      const l = Math.hypot(dx, dz)
      if (l < 0.01) continue
      const sign = fort ? 1 : -1
      const edge = g.at((a.x + b.x) * 0.5, 0, (a.z + b.z) * 0.5, -Math.atan2(dz, dx))
      const top = fort ? 8.384 : 0.296
      plan.face(
        [
          [a.x, top, a.z],
          [b.x, top, b.z],
          [b.x, -1.27, b.z],
          [a.x, -1.27, a.z],
        ],
        MASONRY
      )
      edge.box(0, top, 0, l + 0.142, 0.29, fort ? 0.73 : 0.435, '#b3ad9c')
      edge.box(0, top - 0.516, 0, l + 0.16, 0.197, fort ? 0.546 : 0.52, '#827566')
      const n = Math.max(1, Math.ceil(l / (fort ? 2.31 : 3.71)))
      for (let j = 0; j < n; j++) {
        const x = (j / n - 0.5) * l
        edge.pole(x, top + 0.582, 0, 0.083, 1.121, iron)
        if (!fort && j % 6 === 0) {
          edge.pole(x, 1.993, 0.13, 0.12, 3.462, '#324346')
          edge.box(x, 3.661, 0.127, 0.358, 0.476, 0.358, light, 'flat')
          edge.pole(x, 3.949, 0.13, 0.543, 0.094, iron)
          edge.flare(x, 3.669, 0.309, 2.33, 2.552, '#f6af51')
          edge.pool(x, 0.334, -1.314, 5.046, 6.615, '#bd801a')
        }
      }
      for (const h of [0.531, 1.145]) edge.box(0, top + h, 0, l, 0.073, 0.073, iron)
      if (!fort) {
        edge.box(0, 0.162, -sign * 2.76, l + 0.781, 0.162, 5.579, '#b7afa2')
        for (let j = 0; j < Math.floor(l / 8.73); j++) {
          const x = (j + 0.5) * 8.73 - l * 0.5
          edge.box(x, 0.79, 3.824, 1.981, 0.096, 0.094, steel)
          edge.box(x, 0.54, 3.714, 2.102, 0.154, 0.549, '#956047')
          for (const s of sides) edge.box(x + s * 0.784, 0.387, 3.752, 0.088, 0.248, 0.421, iron)
        }
      } else {
        edge.box(0, 1.144, 0, l + 0.187, 1.954, 0.466, '#716a63')
        for (let j = 0; j < Math.floor(l / 3.46); j++) {
          const x = (j + 0.5) * 3.46 - l * 0.5
          edge.box(x, 5.353, 0, 1.166, 1.29, 0.163, '#23303a')
          edge.box(x, 5.995, 0, 1.436, 0.209, 0.289, '#c3b797')
          edge.box(x, 4.759, 0, 1.416, 0.087, 0.237, '#928976')
          for (const s of sides) edge.box(x + s * 0.594, 5.422, 0, 0.113, 1.137, 0.211, '#b7ac94')
        }
        edge.pool(0, 0.225, -1.87, 12.45, 4.282, '#bd8c65')
      }
    }
  }
  line(wall, true)
  line(shore, false)
  // Paved avenues to the ferry. Lamp and bench placements are illustrative.
  for (const r of atlas.roads) {
    if (Math.hypot(r.x - liberty.x, r.z - liberty.z) > 260) continue
    const p = r.points
    for (let i = 2; i < p.length; i += 2) {
      const a = { x: p[i - 2] * 0.5 - liberty.x, z: p[i - 1] * 0.5 - liberty.z }
      const b = { x: p[i] * 0.5 - liberty.x, z: p[i + 1] * 0.5 - liberty.z }
      const angle = Math.atan2(b.z - a.z, b.x - a.x)
      const len = Math.hypot(b.x - a.x, b.z - a.z)
      const edge = g.at((a.x + b.x) * 0.5, 0, (a.z + b.z) * 0.5, -angle)
      edge.box(0, 0.187, 0, len + 3.11, 0.054, 5.77, '#cbbcaa')
      for (let i = 0; i < len; i += 6.316) {
        const z = rand() * 2 - 1
        const v = edge.at(i - len * 0.5, 0.215, z)
        v.box(0, 0.584, 0, 0.322, 0.71, 0.281, rand() > 0.5 ? '#553938' : '#495b68')
        v.bean(0, 1.392, 0, 0.473, 0.677, 0.344, rand() > 0.5 ? '#4f586e' : '#73343b')
        v.bean(0, 1.868, 0, 0.257, 0.28, 0.294, '#bd936d')
      }
    }
  }
  // West-side visitor float, mooring dolphins and canopy.
  const landing = g.at(-249, 0.314, -56, 0.563)
  landing.box(0, 0.012, 0, 35.484, 0.837, 11.182, '#626771')
  landing.box(-1.14, 3.45, 0.059, 27.167, 0.271, 8.44, '#5b9889')
  for (let i = -4; i <= 4; i++) {
    for (const s of sides) {
      landing.pole(i * 3.316, 1.824, s * 3.44, 0.194, 3.209, iron)
      landing.box(i * 3.316, 3.279, s * 2.63, 1.321, 0.149, 0.316, light, 'flat')
      landing.pole(i * 4.286, 0.231, s * 5.82, 0.68, 3.384, '#594336')
      landing.pole(i * 4.286, 1.984, s * 5.82, 0.719, 0.233, '#dde0d5')
    }
  }
}

// A small original sculpted silhouette. The drapery is lofted along a
// series of elliptical cross-sections, with the ridges following the pose.
export function statue(root: Rig, kit: Architecture, atlas: Atlas, shore: Location[]) {
  grounds(root, kit, atlas, shore)
  const yaw = 0.78
  const g = root.at(liberty.x, 0, liberty.z, yaw)
  const stone = '#b7a28c',
    trim = '#978578',
    copper = '#4a9d89',
    dark = '#2d7266',
    green = '#7cb499'
  const foundation = kit.section(liberty, -yaw)
  foundation.box(0, 0, 8, 14, 31, 31, MASONRY, 26, 26)
  foundation.box(0, 0, 14, 39, 22, 22, MASONRY, 16.55, 16.55)
  for (let i = 0; i < 4; i++) {
    const stairs = g.at(0, 8.384, 17.751, 0)
    stairs.rotation.y = (i * full) / 4
    stairs.position.set(
      Math.sin(stairs.rotation.y) * 17.751,
      8.384,
      Math.cos(stairs.rotation.y) * 17.751
    )
    for (let j = 0; j < 11; j++)
      stairs.box(0, 0.094 + j * 0.174, 2.007 - j * 0.396, 9.721, 0.216, 0.486, '#c5b7a4')
    for (const s of sides) stairs.box(4.64 * s, 1.286, -0.11, 0.417, 0.677, 5.693, trim, 'lit', 0.411)
  }
  for (const [h, w, b] of [
    [10, 30, 1],
    [14, 28, 2],
    [17, 24, 1.76],
    [35, 21, 0.97],
    [40, 19, 1.12],
    [43, 20, 2.5],
    [45, 17, 2.32],
    [47, 14, 1.13],
  ])
    g.box(0, h, 0, w, b, w, stone)
  for (let j = 0; j < 4; j++) {
    const side = g.at(0, 0, 0, (Math.PI / 2) * j)
    for (let i = -4; i <= 4; i++) {
      side.box(i * 2, 37.724, 9.16, 1.432, 3.961, 1.754, trim)
      side.box(i * 2, 37.66, 10.13, 1.023, 2.361, 0.266, iron)
      side.box(i * 2, 37.66, 10.296, 0.247, 1.797, 0.126, light, 'flat')
    }
    for (const k of sides) side.box(k * 6.638, 28, 9.72, 1.367, 16.914, 1.685, stone, 'lit', -0.132)
    side.flare(0, 28, 11.724, 12, 18, '#e4a95e')
  }
  const xyz: number[] = [],
    colors: number[] = []
  type Section = [number, number, number, number, number, number]
  const robe = (sections: Section[], count: number, folds: number, tint: string) => {
    const color = new T.Color(tint)
    const pts = sections.map(([x, y, z, rx, rz, phase]) =>
      Array.from({ length: count }, (_, i) => {
        const a = (Math.PI * 2 * i) / count
        const twist = a + phase * 0.163
        const r = 1 + 0.057 * Math.sin(folds * twist) + 0.041 * Math.cos(folds * twist * 1.5)
        const v = point(
          liberty,
          x + rx * Math.cos(a) * r,
          y + 0.159 * Math.sin(2 * twist),
          z + rz * Math.sin(a) * r,
          -yaw
        )
        return [v.x, v.y, v.z]
      })
    )
    for (let i = 1; i < sections.length; i++)
      for (let j = 0; j < count; j++) {
        const next = (j + 1) % count,
          lo = pts[i - 1],
          hi = pts[i]
        const scale = 0.906 + 0.091 * Math.sin(j * 5)
        for (const p of [lo[j], hi[j], lo[next], lo[next], hi[j], hi[next]]) {
          xyz.push(...p)
          colors.push(color.r * scale, color.g * scale, color.b * scale)
        }
      }
  }
  robe(
    [
      [0, 47, 0, 6.776, 5.466, 0.1],
      [0.1, 49, 0.137, 6.11, 4.764, 0.22],
      [-0.41, 54, 0, 5.35, 4.219, 0.47],
      [-0.61, 59, -0.308, 4.741, 3.61, 0.49],
      [-0.55, 64, -0.311, 4.02, 3.377, 0.981],
      [0.13, 66, 0.16, 4.66, 3.574, 1.94],
      [0.328, 70, 0.381, 4.144, 3.228, 2.297],
      [-0.115, 73, 0, 5.117, 3.223, 1.356],
      [-0.414, 74.33, 0.128, 4.938, 3.127, 1.602],
      [-0.145, 76, 0, 1.713, 1.527, 0.992],
    ],
    64,
    14,
    copper
  )
  robe(
    [
      [-0.511, 61.7, 0.2, 4.83, 3.94, 0],
      [-0.434, 64.21, 0.266, 4.477, 3.526, 0.831],
      [0.619, 67.9, -0.1, 4.491, 3.864, 2.67],
      [0.819, 71, -0.166, 4.33, 3.657, 4.12],
      [1.649, 73.53, 0.08, 3.572, 3.487, 4.744],
      [2.29, 74.84, 0, 2.346, 2.199, 4.711],
    ],
    48,
    10,
    '#6da991'
  )
  g.pole(0, 76.01, 0.382, 2.49, 3.377, copper)
  // Continuous taper from the chin to the crown, with relief for the
  // cheekbones, mouth, eye sockets and the central ridge of the nose.
  const head = [
    [75.953, 0.639, 0.77, 1.111],
    [76.194, 1.041, 1.177, 1.209],
    [76.559, 1.367, 1.574, 1.041],
    [77.059, 1.601, 1.921, 0.974],
    [77.181, 1.712, 1.961, 0.943],
    [77.394, 1.741, 1.921, 0.91],
    [77.574, 1.813, 1.959, 0.829],
    [77.777, 1.846, 2.042, 0.681],
    [78.033, 1.877, 2.054, 0.624],
    [78.397, 1.897, 2.037, 0.544],
    [78.638, 1.928, 2.011, 0.569],
    [78.828, 1.996, 2.073, 0.613],
    [79.144, 2.079, 2.151, 0.566],
    [79.861, 2.193, 2.147, 0.469],
    [80.314, 2.213, 2.201, 0.433],
  ]
  const copperFace = new T.Color('#72af99')
  const bell = (v: number, r: number) => Math.exp((-v * v) / (r * r))
  const sculpture = head.map(([y, w, r, q]) =>
    Array.from({ length: 64 }, (_, j) => {
      const a = (j * full) / 64,
        x = w * Math.sin(a),
        front = Math.max(0, Math.cos(a))
      const side = Math.abs(x)
      let z = q + r * Math.cos(a)
      const eye = bell(side - 0.81, 0.453) * bell(y - 78.416, 0.223)
      const nose = bell(x, 0.245) * bell(y - 77.886, 0.651)
      const lip = bell(x, 0.52) * bell(y - 77.21, 0.172)
      z +=
        front ** 2 *
        (nose * 0.789 -
          eye * 0.243 +
          lip * 0.141 +
          bell(side - 1.047, 0.384) * bell(y - 77.86, 0.472) * 0.219)
      const p = point(liberty, x, y, z, -yaw)
      return {
        p,
        tint:
          1 +
          front * (0.052 * lip - 0.447 * eye - 0.111 * bell(side - 1.7, 0.43)) +
          0.023 * Math.cos(j * 2.64),
      }
    })
  )
  for (let i = 1; i < sculpture.length; i++)
    for (let j = 0; j < 64; j++) {
      const k = (j + 1) % 64,
        low = sculpture[i - 1],
        high = sculpture[i]
      for (const { p, tint } of [low[j], low[k], high[j], high[j], low[k], high[k]]) {
        xyz.push(p.x, p.y, p.z)
        colors.push(copperFace.r * tint, copperFace.g * tint, copperFace.b * tint)
      }
    }
  g.bean(0, 78.129, -0.373, 4.224, 5.167, 3.836, dark)
  g.bean(0, 77.288, 2.868, 0.799, 0.183, 0.176, copper)
  g.bean(0, 77.106, 2.863, 0.839, 0.141, 0.197, green)
  g.bean(0, 77.172, 2.951, 1.011, 0.061, 0.081, dark)
  for (const s of sides) {
    g.bean(0.247 * s, 77.779, 2.906, 0.363, 0.222, 0.429, copper)
    g.bean(0.773 * s, 78.411, 2.276, 0.681, 0.204, 0.194, dark, 'lit', 0, s * 0.354, s * 0.035)
    g.bean(0.783 * s, 78.657, 2.442, 0.976, 0.184, 0.311, green, 'lit', 0, s * 0.358, -s * 0.144)
    g.bean(s * 2.041, 77.929, 0.107, 0.384, 1.13, 0.709, copper)
    for (let i = 0; i < 6; i++) {
      g.bean(
        s * (1.227 + 0.167 * i),
        79.711 - i * 0.616,
        1.526 - 0.393 * i,
        1.295,
        1.681,
        1.468,
        dark,
        'lit',
        0.369,
        0,
        s * 0.328
      )
      g.bean(
        s * (1.207 + 0.191 * i),
        79.694 - i * 0.619,
        1.946 - 0.389 * i,
        1.121,
        0.618,
        1.124,
        copper,
        'lit',
        -0.328,
        0,
        -s * 0.443
      )
    }
  }
  g.pole(0, 80.387, 0.344, 5.186, 1.104, dark)
  g.pole(0, 79.831, 0.312, 5.538, 0.352, green)
  g.pole(0, 80.941, 0.338, 5.38, 0.316, green)
  g.piece('cap', 0, 81, 0.344, 4.821, 1.994, 4.537, copper)
  for (let i = 0; i < 18; i++) {
    const bar = g.at(0, 80.438, 0.355, (Math.PI * i) / 9)
    bar.box(0, 0, 2.57, 0.451, 0.53, 0.106, '#18473d')
  }
  for (let i = 0; i < 7; i++) {
    const spike = g.at(0, 80.77, 0.266, ((i + 0.51) * Math.PI * 2) / 7)
    spike.piece('wedge', 0, 1.151, 3.421, 0.611, 4.61, 0.791, green, 'lit', 1.048)
  }
  g.bean(4.761, 69.514, 0.327, 3.672, 9.442, 4.234, copper, 'lit', -0.106, 0.21, 0.362)
  g.bean(5.42, 66.072, 2.614, 3.549, 3.421, 5.119, dark)
  const tablet = g.at(4.904, 68.933, 4.03)
  tablet.rotation.set(-0.326, 0.534, -0.27)
  tablet.box(0, 0, 0, 4.261, 7.29, 0.957, green)
  for (const side of sides) {
    tablet.box(0, side * 3.379, 0.513, 3.951, 0.09, 0.12, copper)
    tablet.box(side * 1.926, 0, 0.513, 0.09, 6.862, 0.12, copper)
  }
  tablet.sign(0, 1.625, 0.514, 3.152, 0.688, 'JULY  IV', green, dark)
  tablet.sign(0, 0.738, 0.514, 3.491, 0.518, 'MDCCLXXVI', green, dark)
  for (let i = 0; i < 4; i++)
    tablet.bean(1.816, -1.54 + i * 0.437, 0.504, 1.598, 0.377, 0.496, copper, 'lit', 0, -0.176, 0.07)
  g.bean(5.354, 67.029, 4.366, 1.901, 2.069, 1.038, green)
  robe(
    [
      [-4.142, 70.36, 0.183, 2.133, 2.582, 0.545],
      [-4.916, 73.9, 0.478, 2.253, 2.456, 0.337],
      [-5.949, 76.422, 0.586, 1.596, 1.744, 0.067],
      [-6.336, 78.282, 0.765, 1.344, 1.462, 0.53],
    ],
    24,
    7,
    copper
  )
  g.between([-6.11, 76.4, 0.786], [-7.134, 81.98, 1.18], 1.857, green)
  g.bean(-7.19, 82.096, 1.187, 1.84, 2.273, 1.755, green)
  g.between([-7.14, 81.62, 1.134], [-7.79, 86.71, 1.729], 1.412, green)
  g.bean(-7.79, 86.649, 1.898, 1.713, 2.143, 2.08, green)
  const torch = g.at(-7.864, 86.82, 1.898)
  torch.pole(0, 0, 0, 0.788, 4.4, dark)
  torch.pole(0, 2.067, 0, 3.63, 0.802, copper)
  torch.pole(0, 2.772, 0, 3.059, 0.724, brass)
  for (let j = 0; j < 14; j++) {
    const stem = torch.at(0, 0, 0, (Math.PI * j) / 7)
    stem.pole(0, 2.55, 1.713, 0.076, 1.446, steel)
  }
  torch.bean(0, 3.851, 0, 2.667, 2.734, 2.429, '#ffb72f', 'flat')
  torch.piece('wedge', 0.442, 4.946, 0, 2.539, 3.473, 2.166, '#ffdf79', 'flat', 0.145, 0, -0.376)
  for (const a of [0, Math.PI / 2]) torch.flare(0, 4.38, 0, 10.92, 11.47, '#fa9813', a)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  return {
    mesh: new T.Mesh(geo, material),
    dispose() {
      geo.dispose()
      material.dispose()
    },
  }
}
