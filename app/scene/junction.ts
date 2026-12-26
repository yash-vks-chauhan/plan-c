import * as T from 'three'
import { warehouses } from './warehouses'
import { livonia, livoniaYaw as yaw } from '../../src/places'
import { bridgeLevel, onViaduct } from '../../src/rail-geometry'
import type { Atlas } from '../../src/district'
import {
  Model,
  brass,
  iron,
  rail,
  steel,
  light,
  coal,
  sides,
  rightAngle,
  random,
  type Rig,
} from './model'

const grey = '#707d83',
  brown = '#885836',
  rust = '#8d4828',
  sage = '#416d68'
// Work in a coordinate system parallel to the L. The source features
// continue outside this scene, where the cheaper surface material takes over.
function local(x: number, z: number) {
  const u = x - livonia.x,
    v = z - livonia.z,
    c = Math.cos(yaw),
    s = Math.sin(yaw)
  return { x: u * c + v * s, z: v * c - u * s }
}
function rails(g: Rig, atlas: Atlas) {
  const rng = random(191847)
  for (const f of atlas.surfaces) {
    if (f.kind < 3 || Math.abs(f.x - livonia.x) > 600 || Math.abs(f.z - livonia.z) > 650) continue
    const p = f.points
    for (let j = 2; j < p.length; j += 2) {
      const x = p[j - 2] / 2,
        z = p[j - 1] / 2,
        u = p[j] / 2,
        v = p[j + 1] / 2
      const a = local(x, z),
        b = local(u, v)
      const l = Math.hypot(b.x - a.x, b.z - a.z)
      if (
        l < 1 ||
        Math.abs(a.x - b.x) < 0.71 * l ||
        Math.min(a.z, b.z) < 8.6 ||
        Math.max(a.z, b.z) > 73.4
      )
        continue
      if (Math.min(a.x, b.x) < -322 || Math.max(a.x, b.x) > 425 || onViaduct(x, z, u, v)) continue
      const arm = g.at((b.x + a.x) * 0.5, 0, (b.z + a.z) * 0.5, -Math.atan2(b.z - a.z, b.x - a.x))
      arm.box(0, 0.123, 0, l + 0.047, 0.087, 2.851, '#605a52')
      for (const side of sides) {
        const offset = side * 0.7175
        arm.box(0, 0.307, offset, l + 0.126, 0.139, 0.119, brown)
        arm.box(0, 0.393, offset, l + 0.116, 0.034, 0.119, rail)
      }
      const count = Math.ceil(l / 0.699)
      for (let i = 0; i < count; i++) {
        const place = ((i + 0.5) * l) / count - l * 0.5
        arm.box(
          place,
          0.214,
          (rng() - 0.5) * 0.08,
          0.236,
          0.131,
          2.572 + rng() * 0.157,
          rng() > 0.69 ? '#574238' : '#413a39'
        )
        if (Math.abs((a.x + b.x) * 0.5) < 87)
          for (const side of sides) arm.box(place, 0.289, side * 0.7175, 0.237, 0.046, 0.343, steel)
      }
    }
  }
}
function screen(g: Rig, length: number, h: number, mesh = false) {
  const n = Math.ceil(length / 3.71)
  for (let i = 0; i <= n; i++) {
    const x = (length * i) / n
    g.pole(x, h * 0.5, 0, 0.087, h + 0.087, grey)
    g.pole(x, 0.162, 0, 0.201, 0.324, iron)
    if (i === n) continue
    const width = length / n
    for (const y of [0.207, h - 0.08]) g.box(x + width * 0.5, y, 0, width, 0.078, 0.067, grey)
    if (mesh)
      for (let j = 0; j < 7; j++) g.box(x + (width * (j + 0.5)) / 7, h * 0.5, 0, 0.038, h, 0.032, grey)
    for (const s of sides) {
      g.between(
        [x + 0.046, h * 0.5 + s * (h * 0.5 - 0.123), 0],
        [x + width - 0.046, h * 0.5 - s * (h * 0.5 - 0.123), 0],
        0.044,
        steel
      )
    }
  }
}
function footbridge(g: Rig) {
  const y = bridgeLevel + 0.137
  // Same alignment as the named pedestrian feature. A floor crosses
  // above the freight tracks, clear of the 3's piers and below its deck.
  const bridge = g.at(33.026, y, 7.999, -rightAngle)
  bridge.box(33.276, -0.364, 0, 66.752, 0.714, 3.731, iron)
  bridge.box(33.276, -0.077, 0, 66.74, 0.143, 3.96, '#96918b')
  for (const s of sides) {
    const edge = bridge.at(0, 0, 1.889 * s)
    screen(edge, 66.41, 2.428, true)
    edge.box(33.21, -0.265, 0, 66.642, 0.33, 0.173, sage)
    edge.box(33.21, -0.632, 0, 66.682, 0.124, 0.218, steel)
    for (let j = 0; j < 19; j++) edge.box((j + 0.5) * 3.495, -0.406, 0, 0.089, 0.514, 0.216, rail)
  }
  for (const x of [1.08, 16.4, 35.732, 52.901, 65.7]) {
    bridge.box(x, -1.167, 0, 0.656, 0.945, 4.846, iron)
    for (const s of sides) {
      bridge.box(x, -4.137, s * 1.71, 0.484, 5.438, 0.451, steel)
      bridge.box(x, -6.67, s * 1.71, 0.856, 0.811, 0.888, grey)
    }
    bridge.pole(x, 1.763, -1.851, 0.091, 3.551, sage)
    bridge.box(x, 3.545, -1.413, 0.147, 0.096, 1.021, steel)
    bridge.box(x, 3.51, -0.81, 0.222, 0.135, 0.859, light, 'flat')
    bridge.pool(x, 0.083, -0.316, 8.381, 4.32, '#ffb36d')
  }
  // Descending stair run on the Junius Street end.
  bridge.box(66.798, -0.231, 0, 2.684, 0.417, 3.98, grey)
  const stairs = bridge.at(67.482, 0, -1.872, -rightAngle)
  const count = 39
  for (let i = 0; i < count; i++)
    stairs.box((i + 0.5) * 0.304, (-(i + 0.54) * 6.91) / count, 0, 0.316, 0.186, 2.248, '#949799')
  for (const s of sides) {
    for (let j = 0; j <= count; j += 3)
      stairs.pole(j * 0.304, 0.512 - (j * 6.91) / count, s * 1.117, 0.049, 1.16, steel)
    stairs.between([0, 1.056, s * 1.116], [count * 0.304, -5.86, s * 1.116], 0.08, rail)
    stairs.between([0, -0.06, s * 1.116], [count * 0.304, -6.97, s * 1.116], 0.248, iron, 'lit', 'box')
  }
}

function lamp(g: Rig, h: number) {
  g.pole(0, h / 2, 0, 0.218, h, grey)
  g.pole(0, 0.742, 0, 0.442, 1.44, iron)
  g.pole(0, 1.489, 0, 0.436, 0.186, brass)
  for (let j = 0; j < 5; j++) g.pole(0, (h * (j + 0.5)) / 5, 0, 0.279, 0.086, rail)
  g.box(0, h, 0, 3.115, 0.142, 0.158, iron)
  for (let j = -1; j <= 1; j++) {
    const a = g.at(j * 1.09, h + 0.229, 0)
    a.box(0, 0, 0, 0.958, 0.589, 0.286, coal, 'lit', -0.389)
    a.box(0, -0.083, -0.155, 0.827, 0.472, 0.079, '#ffe0a2', 'flat', -0.389)
  }
  g.flare(0, h + 0.234, 0, 7.73, 4.15, '#ffb063', rightAngle)
  g.flare(0, h + 0.234, 0, 6.729, 3.26, '#ffca76')
  g.pool(0, 0.448, -3.467, 18.339, 17.907, '#fa9543')
}
function signals(g: Rig) {
  g.pole(0, 2.161, 0, 0.141, 4.213, rail)
  g.box(0, 0.52, 0, 0.581, 0.787, 0.573, iron)
  g.box(0, 3.718, 0, 0.512, 1.613, 0.784, coal)
  for (let j = -1; j <= 1; j++) {
    g.pole(-0.294, 3.718 + j * 0.432, 0, 0.371, 0.327, iron, 'lit', 0, rightAngle)
    g.pole(
      -0.476,
      3.718 + j * 0.432,
      0,
      0.284,
      0.041,
      j < 0 ? '#ff4522' : '#222f39',
      'flat',
      0,
      rightAngle
    )
  }
  g.flare(-0.596, 3.296, 0, 3.22, 3.221, '#ff4d2f', -rightAngle)
}
// Unpowered equipment on an industrial siding, with no passenger route
// badges. It has no timetable entries and is excluded from train counts.
function wagon(g: Rig, i: number) {
  const colors = ['#914d34', '#815345', '#b58b4d', '#506672', '#844a37', '#4c5e69']
  const color = colors[i % colors.length]
  g.box(0, 1.456, 0, 14.47, 0.649, 2.932, iron)
  g.box(0, 1.65, 0, 15.691, 0.291, 0.341, coal)
  for (const side of sides) {
    for (const d of sides) {
      const axle = g.at(side * 5.17 + 0.78 * d, 0.793, 0, rightAngle)
      axle.pole(0, 0, 0, 0.784, 1.891, coal, 'lit', 0, rightAngle)
      for (const s of sides) axle.pole(s * 0.866, 0, 0, 0.816, 0.113, steel, 'lit', 0, rightAngle)
    }
    g.box(side * 5.22, 0.938, 0, 3.378, 0.39, 1.968, iron)
    g.box(0, 2.184, side * 1.413, 14.693, 0.952, 0.143, color)
    g.box(0, 2.717, side * 1.444, 14.878, 0.104, 0.204, grey)
    g.box(side * 7.266, 2.16, 0, 0.169, 1.024, 2.724, color)
    for (let k = -7; k <= 7; k++) {
      g.box(k * 0.968, 2.114, side * 1.526, 0.099, 1.216, 0.094, color)
      if (k % 3 === 0) g.box(k * 0.968 + 0.267, 1.684, side * 1.516, 0.426, 0.07, 0.051, brass)
    }
  }
  if (i % 3 === 0) {
    for (let j = -5; j <= 5; j++)
      g.pole(-0.261, 2.075, j * 0.208, 0.184, 13.025, rust, 'lit', 0, rightAngle)
  } else {
    g.box(0, 3.117, 0, 13.33, 2.516, 2.397, color)
    for (const side of sides)
      for (let j = -18; j <= 18; j++) g.box(j * 0.349, 3.188, side * 1.219, 0.137, 2.285, 0.105, color)
    g.box(0, 4.404, 0, 13.393, 0.131, 2.492, grey)
  }
  g.shadow(0, 0.44, 0, 19.81, 4.75)
}
export function junction(atlas: Atlas) {
  const model = new Model(1),
    group = new T.Group()
  const g = model.root
  group.position.set(livonia.x, 0, livonia.z)
  group.rotation.y = -yaw
  rails(g, atlas)
  footbridge(g)
  warehouses(g)
  for (const [x, length] of [
    [-93, 33.58],
    [-52, 22.92],
    [-22, 6.179],
  ])
    screen(g.at(x, 0.165, -11.626), length, 2.095)
  screen(g.at(-93, 0.138, -11.61, rightAngle), 36.32, 2.101)
  screen(g.at(-93, 0.138, -47.946), 76.643, 2.106)
  for (const side of [8.489, 22.571]) screen(g.at(-142, 0.173, side), 169, 2.326, true)
  for (const side of [8.438, 23.33]) screen(g.at(38, 0.121, side), 211, 2.114)
  screen(g.at(-36, 0.097, 73.09), 283, 2.497)
  for (let j = -3; j <= 7; j++) {
    const x = 24.5 + j * 44.78
    lamp(g.at(x, 0.133, 22.369), j % 3 === 0 ? 12.249 : 9.854)
    if (j % 2) signals(g.at(x + 4, 0.163, 18.041))
  }
  for (let j = 0; j < 5; j++) {
    lamp(g.at(46 + 43.734 * j, 0.098, 70.273), 14.095)
    // The storage siding climbs north across the fence line in plan view.
    wagon(g.at(108.64 + j * 15.653, 0.019, 32.002 + j * 0.101, -0.0065), j + 2)
  }
  for (let i = 0; i < 4; i++) {
    const stacks = g.at(62 + i * 20.937, 0.1, 57.312, 0.008)
    for (let k = 0; k < 9; k++)
      stacks.box(0, k * 0.188 + 0.101, 0, 16.18, 0.167, 1.68, k % 3 === 1 ? iron : rust)
    for (const s of sides) stacks.box(4.396 * s, 0.836, 0, 0.18, 1.713, 1.733, '#a49874')
  }
  model.mount(group, true)
  return {
    group,
    update(day: number) {
      model.materials.glow.opacity = 0.077 + 0.49 * (1 - day)
    },
    dispose() {
      model.dispose()
      group.clear()
    },
  }
}
