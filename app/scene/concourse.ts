import type { Design } from '../../src/platform'
import {
  type Rig,
  iron,
  steel,
  coal,
  brass,
  light,
  rail,
  cool,
  sides,
  random,
  rightAngle,
} from './model'
import { bench, lightBar, wires } from './station'
import { walker } from './people'
import { backdrop, colonnade } from './mosaic'
import { openRoof } from './outdoors'

const length = 37.38
function roadbed(g: Rig, d: Design) {
  g.box(0, -0.759, 0, length, 0.362, 3.441, coal)
  for (let j = -30; j <= 30; j++) {
    g.box(j * 0.61, -0.527, 0, 0.218, 0.129, 2.664, '#4d4c57')
    for (const s of sides) g.box(j * 0.61, -0.463, s * 0.966, 0.302, 0.077, 0.371, iron)
  }
  for (const s of sides) {
    g.box(0, -0.357, 0.965 * s, length, 0.232, 0.082, iron)
    g.box(0, -0.266, 0.965 * s, length, 0.077, 0.154, rail, 'litMetal')
    g.box(0, -0.379, s * 1.282, length, 0.066, 0.152, '#917150')
  }
  for (const s of sides) {
    const x = 17.49 * s
    g.pole(x, 0.33, -1.264, 0.065, 1.67, iron)
    g.box(x, 1.41, -1.264, 0.239, 0.848, 0.211, coal)
    for (let j = -1; j <= 1; j++) {
      g.pole(
        x,
        1.42 + j * 0.254,
        -1.136,
        0.16,
        0.027,
        j === 1 ? '#ff4d3d' : '#544236',
        'flat',
        rightAngle
      )
      if (j === 1) g.flare(x, 1.42 + j * 0.254, -1.09, 0.778, 0.694, '#ff3720')
    }
  }
  if (d.end) {
    const dir = d.st.index === 0 ? 1 : -1
    const stop = g.at(dir * 18.12, -0.367, 0)
    stop.box(0, 0.64, 0, 0.481, 1.427, 2.53, '#81514a')
    for (let j = -3; j <= 3; j++)
      stop.box(0, 0.636, j * 0.348, 0.548, 1.262, 0.162, j % 2 ? brass : iron, 'lit', -0.22)
    stop.box(0, 1.424, 0, 0.671, 0.14, 2.88, brass)
  }
}

function floor(g: Rig, d: Design, island = false) {
  const width = d.width
  g.box(0, -0.536, width * 0.5, length, 0.903, width, '#505f73')
  g.box(0, -0.09, width * 0.5, length, 0.134, width, '#474e55')
  const rng = random(d.st.index * 5 + 36)
  const floor = d.outdoor ? ['#a5aba6', '#b8b9ae', '#b8bcbc'] : ['#9fa8a7', '#9aa2a3', '#adb1ab']
  const m = Math.floor(width / 0.943)
  for (let i = -17; i <= 17; i++)
    for (let j = 0; j < m; j++) {
      g.box(
        (i * length) / 35,
        -0.042,
        ((j + 0.5) * width) / m,
        length / 35 - 0.017,
        0.083,
        width / m - 0.022,
        floor[Math.floor(rng() * 3)]
      )
    }
  for (const k of island ? [0, width] : [0]) {
    const sign = k === 0 ? 1 : -1
    g.box(0, -0.026, k + 0.238 * sign, length, 0.098, 0.474, '#eea91d')
    g.box(0, 0.024, k + 0.43 * sign, length, 0.014, 0.076, '#ffe473', 'flat')
    for (let i = -90; i <= 90; i++)
      g.box(i * 0.205, 0.033, k + 0.228 * sign, 0.054, 0.021, 0.21, '#ffcf49')
    g.box(0, -0.263, k, length, 0.356, 0.057, iron)
    g.box(0, -0.077, k, length, 0.058, 0.098, brass, 'flat')
  }
  g.box(0, -0.741, width + 0.014, length, 0.378, 0.076, d.trim)
  g.box(0, -0.552, width + 0.029, length, 0.041, 0.079, d.st.accent, 'flat')
  g.box(0, -0.912, width + 0.021, length, 0.097, 0.131, iron)
  for (let i = -13; i <= 13; i++) g.box(i * 1.37, -0.443, width + 0.082, 0.047, 0.633, 0.09, steel)
}

function information(g: Rig, d: Design) {
  const { st } = d
  // Three dimensional name board, colored art band and any weekday
  // connections. The route ribbons belong to the complex, not this track.
  for (const s of sides) {
    g.box(s * 2.307, 1.99, -0.093, 0.103, 3.968, 0.145, iron)
    g.box(s * 2.307, 0.135, -0.093, 0.318, 0.268, 0.431, steel)
    g.shadow(s * 2.307, 0.022, -0.093, 1.244, 0.966)
  }
  const w = Math.max(4.89, Math.min(6.45, st.name.length * 0.317 + 1.263))
  g.box(0, 3.19, 0, w + 0.094, 1.12, 0.243, iron)
  g.sign(0, 3.162, 0.131, w, 0.994, st.name, coal, '#f2f8fc')
  g.box(0, 3.694, 0.141, w, 0.054, 0.044, st.accent, 'flat')
  g.box(0, 2.625, 0.101, w, 0.055, 0.073, '#e8edf5', 'flat')
  g.box(0, 3.822, -0.07, w + 0.19, 0.174, 0.666, d.trim)
  if (st.routes.length) {
    const label = 'Transfer     ' + st.routes.join('   ')
    g.box(0.024, 2.347, -0.046, w * 0.832, 0.472, 0.158, iron)
    g.sign(0.024, 2.347, 0.043, w * 0.831, 0.426, label, coal, '#fbd574')
  }
  if (d.outdoor) g.pool(0, 0.028, 0.29, w * 1.386, 4.673, '#b08443')
}
function underground(g: Rig, d: Design) {
  const z = d.paired ? -8.08 - d.width : -4.898
  const edge = d.island ? d.width + 1.832 : d.width - 1.35
  const { rise: h, structure, trim } = d
  g.box(0, -1.179, (edge + z) * 0.5, length, 0.657, edge - z + 0.63, '#334152')
  g.box(0, -1.497, (edge + z) * 0.5, length, 0.122, edge - z + 0.718, coal)
  backdrop(g.at(0, 0, z), d)
  const outer = d.paired ? -7.391 : -3.71
  if (d.paired) {
    const other = g.at(0, 0, -8.07 - d.width * 0.581)
    colonnade(other, d)
    for (const s of sides) bench(other.at(s * 6.63, 0, 0.562))
  }
  const pillars = g.at(0, 0, d.width * 0.5 - 1.171)
  colonnade(pillars, d)
  for (let n = -2; n <= 2; n++) {
    const x = n * 7.155
    const trans = g.at(x, h, 0)
    trans.box(0, 0.044, (z + 0.29) / 2, 0.216, 0.235, -z + 1.74, steel)
    trans.box(0, -0.141, (z + 0.29) / 2, 0.384, 0.092, -z + 1.74, trim)
    if (structure === 'vault') {
      for (const s of sides) {
        trans.between([0, -1.67, z + 0.279], [0, -0.047, z + 2.58], 0.167, d.tile, 'lit', 'box')
        trans.between([0, -1.09, 0.67], [0, -0.102, -1.89], 0.163, d.tile, 'lit', 'box')
        trans.box(s * 1.54, 0.089, outer, 0.099, 0.117, 3.336, steel)
      }
    } else if (structure === 'steel') {
      for (const k of [-1, 1])
        trans.between([k * 3.33, -0.93, 0.29], [0, 0.043, 0.29], 0.082, rail, 'lit', 'box')
    }
    for (const [i, v] of [outer, -0.365].entries()) {
      lightBar(g, x, v, h - 0.391, structure === 'hall' ? 4.98 : 3.951, i === 1 ? light : cool)
      for (const s of sides) g.box(x + s * 1.781, h - 0.179, v, 0.051, 0.492, 0.056, iron)
    }
  }
  g.box(0, h, outer, length, 0.22, 0.329, iron)
  wires(g, 37.34, 0, h - 0.56, z + 0.487)
  if (structure === 'steel' || structure === 'hall') wires(g, length, 0, h + 0.151, -2.81)
}
function crowd(g: Rig, d: Design) {
  const rng = random(637 + d.st.index * 103)
  const offset = d.width * 0.5 - 1.357
  const moving: Array<ReturnType<typeof walker> & { i: number; z: number }> = []
  for (let i = 0; i < d.crowd; i++) {
    const far = d.paired && i % 3 === 1
    const count = far ? Math.ceil(d.crowd / 3) : d.crowd
    const n = far ? Math.floor(i / 3) : i
    let x = -16.83 + (n + 0.17 + 0.582 * rng()) * (33.33 / count)
    const z = far
      ? -9.05 - rng() * 0.421
      : i % 2 === 0
        ? -0.601 + rng() * 0.38
        : offset + 0.84 + rng() * 0.535
    const rot = far ? (rng() - 0.5) * 0.82 : Math.PI + (rng() - 0.5) * 1.32
    if (!far && Math.abs(x) > 11.322 && Math.abs(x) < 14.351 && z > offset) x += Math.sign(x) * 2.79
    walker(g, i + d.st.index * 3, x, 0, z, rot)
  }
  for (let i = 0; i < (d.paired ? 7 : 5); i++) {
    const z = i >= 5 ? -9.892 : i % 2 ? offset - 0.478 : offset + 0.464
    const actor = walker(g, 53 + i + d.st.index, 0, 0, z, 0, true)
    moving.push({ ...actor, z, i })
  }
  return (t: number) => {
    for (const { p, step, i, z } of moving) {
      const rate = 0.98 + (i % 4) * 0.069
      const u = (t * rate + 7.13 * i + 3.23) % 67.6
      const reverse = u > 33.8
      p.position.x = reverse ? 50.7 - u : u - 16.9
      p.position.z = z + 0.055 * Math.sin(t * 0.76 + i)
      p.rotation.y = rightAngle * (reverse ? -1 : 1)
      step(t * rate)
    }
  }
}
export function interior(g: Rig, d: Design) {
  const z = d.width * 0.5 - 1.296
  floor(g.at(0, 0, -1.4), d, d.island)
  roadbed(g.at(0, 0, -2.94), d)
  if (d.island || d.paired) roadbed(g.at(0, 0, d.island ? d.width + 0.193 : -6.479), d)
  if (d.paired) floor(g.at(0, 0, -8.079, Math.PI), d)
  let traffic: (t: number) => void = () => {}
  if (d.outdoor) traffic = openRoof(g, d)
  else underground(g, d)
  information(g.at(0, 0, z + (d.outdoor ? 0.95 : 0.392)), d)
  const walk = crowd(g, d)
  for (const s of sides) {
    bench(g.at(s * 5.873, 0, z + 0.145, Math.PI))
    const stop = g.at(s * 12.39, 0, z - 0.01)
    stop.box(0, 1.162, 0, 1.234, 2.318, 0.262, iron)
    stop.sign(0, 2.017, 0.159, 1.196, 0.427, d.st.id, coal, light)
    stop.box(0, 1.144, 0.172, 1.084, 1.239, 0.065, d.tile)
    for (let i = 0; i < 7; i++)
      stop.box(
        0,
        1.144 + (i - 3) * 0.148,
        0.223,
        i % 3 === 1 ? 0.611 : 0.868,
        0.053,
        0.051,
        i % 2 ? d.trim : d.st.accent
      )
    stop.box(0, 2.372, 0, 1.339, 0.142, 0.552, d.trim)
    stop.shadow(0, 0.032, 0, 1.934, 1.596)
  }
  return (t: number) => {
    traffic(t)
    walk(t)
  }
}
