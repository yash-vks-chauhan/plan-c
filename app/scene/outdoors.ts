import type { Design } from '../../src/platform'
import { brass, coal, cool, iron, light, rail, random, sides, steel, type Rig } from './model'
import { auto, tank } from './street'
import { fence, lightBar } from './station'
import { mural } from './mosaic'

function bridge(g: Rig, w: number, z: number, h: number, color: string) {
  for (const x of [-15.7, -5.263, 5.263, 15.7]) {
    g.box(x, h * 0.5, z, 0.59, h, 0.51, color)
    for (const s of sides) {
      g.box(x + s * 0.28, h * 0.5, z, 0.137, h, 0.782, steel)
      g.between([x, h - 1.87, z], [x + s * 1.83, h - 0.162, z], 0.278, color, 'lit', 'box')
    }
    g.box(x, 0.277, z, 1.13, 0.56, 1.28, iron)
    g.shadow(x, 0.031, z, 2.4, 1.86)
  }
  const span = w / 16
  g.box(0, h - 0.57, z, w, 1.113, 0.472, iron)
  for (const y of [h - 1.08, h - 0.082]) g.box(0, y, z, w, 0.135, 0.67, color)
  for (let i = 0; i < 16; i++) {
    const x = span * (i - 8)
    g.between([x, h - 1, z + 0.29], [x + span, h - 0.105, z + 0.29], 0.112, steel, 'lit', 'box')
    g.between([x, h - 0.123, z + 0.29], [x + span, h - 1, z + 0.29], 0.104, steel, 'lit', 'box')
  }
}
function base(g: Rig, d: Design, b: number, a: number) {
  const w = b - a,
    mid = (a + b) * 0.5
  g.box(0, -1.14, mid, 37.48, 0.819, w + 0.84, '#384454')
  for (const s of sides) {
    g.box(0, -1.18, mid + s * (w * 0.5 + 0.42), 37.61, 0.195, 0.11, d.trim)
    for (let i = -4; i <= 4; i++) {
      const h = d.raised ? 0.587 : 1.19
      g.box(i * 4.184, -1.383, mid + s * (w * 0.5 + 0.488), 0.385, h, 0.148, steel)
    }
  }
  if (!d.raised) {
    g.box(0, -1.71, mid, 37.51, 0.642, w + 1, iron)
    return () => {}
  }
  const land = g.at(0, -7.56, 0)
  land.box(0, -0.379, mid, 37.64, 0.716, w + 3.7, '#313f4e')
  for (const z of [a + 1.93, b - 1.91]) bridge(land, 37.38, z, 6.19, d.trim)
  for (let j = -5; j <= 5; j++) {
    land.box(j * 3.487, 0.008, mid, 1.928, 0.038, 0.083, light)
    land.box(j * 3.487, 5.954, mid, 0.52, 0.788, w + 0.848, iron)
  }
  for (const k of sides) {
    land.box(0, 0.006, mid + k * 3.046, 37.482, 0.031, 0.106, brass, 'flat')
    land.box(0, 0.122, mid + k * (w * 0.5 + 0.589), 37.479, 0.31, 1.985, steel)
    for (let j = -15; j < 16; j++)
      land.box(j * 1.179, 0.293, mid + k * (w * 0.5 + 0.589), 1.163, 0.079, 1.946, '#a4a5a0')
  }
  for (let i = -2; i <= 2; i++) {
    land.box(i * 6.845, 5.52, mid, 2.333, 0.19, 0.311, '#d5f8ff', 'flat')
    land.pool(i * 6.845, 0.044, mid, 7.45, 7.975, '#547498')
  }
  const cars = [brass, '#a6474d', '#6e95b6', brass, '#d1dde3'].map((color, i) => {
    const root = land.at(0, 0, mid + (i % 2 === 0 ? 1.6 : -1.6), i % 2 === 0 ? 0 : Math.PI, true)
    auto(root, color, color === brass)
    return root
  })
  return (t: number) =>
    cars.forEach((car, i) => {
      car.position.x = (i % 2 === 0 ? 1 : -1) * (((7.87 * t + (i % 2 ? 5.7 : 11) + i * 9.3) % 48) - 24)
    })
}

function shelter(g: Rig, d: Design, x: number, z: number, length: number) {
  const { rise: h, trim, structure } = d
  const k =
    structure === 'fan' ? -0.193 : structure === 'shed' ? 0.185 : structure === 'field' ? -0.066 : 0.063
  const w = Math.min(d.width * 0.501, 2.37)
  for (const s of sides) {
    const side = g.at(x, h, z)
    side.rotation.x = s * k
    // Local wings meet along the ridge. Leave the side closest to
    // the cut face open, so the people underneath remain visible.
    const reach = s > 0 ? w * 0.459 : w
    side.box(
      0,
      0,
      s * reach * 0.5,
      length,
      0.103,
      reach + 0.034,
      structure === 'shed' ? steel : '#638393'
    )
    side.box(0, -0.107, s * reach, length, 0.25, 0.121, trim)
    side.box(0, -0.182, s * (reach + 0.064), length, 0.052, 0.034, d.st.accent, 'flat')
    for (let n = 0; n < Math.floor(length / 0.387); n++) {
      side.box(-length * 0.492 + n * 0.387, 0.071, s * reach * 0.5, 0.054, 0.064, reach, rail)
    }
  }
  for (const i of [-1, 0, 1]) {
    const u = x + i * (length * 0.5 - 0.65)
    g.box(u, h * 0.5, z, 0.123, h, 0.326, trim)
    for (const s of sides) {
      g.box(u, h * 0.5, z + s * 0.18, 0.292, h, 0.084, steel)
      g.between(
        [u, h - 1.197, z],
        [u, h - 0.157 - s * k, z + s * w * (s > 0 ? 0.41 : 0.88)],
        0.13,
        trim,
        'lit',
        'box'
      )
    }
    g.box(u, 0.2, z, 0.492, 0.4, 0.492, steel)
    g.shadow(u, 0.018, z, 1.623, 1.4)
  }
  lightBar(g, x - 1.91, z - 0.73, h - 0.467, 2.401)
  lightBar(g, x + 1.91, z - 0.73, h - 0.467, 2.401, cool)
}
export function openRoof(g: Rig, d: Design) {
  const edge = -1.4 + d.width
  const mid = (d.width - 2.8) * 0.5
  const end = d.paired ? -8.08 - d.width : -4.55
  const back = g.at(0, 0, end - 0.21)
  const front = d.island ? edge + 3.19 : edge + 0.26
  const traffic = base(g, d, front, end)
  fence(back.at(0, 0, 0), 37.5, d.trim)
  for (let i = -8; i <= 8; i++) {
    const x = i * 2.188
    back.box(x, 1.291, 0, 0.091, 2.573, 0.163, steel)
    back.box(x, 1.727, 0, 2.155, 1.63, 0.099, '#86c7df', 'glass')
    back.box(x, 2.576, 0, 2.19, 0.092, 0.111, iron)
  }
  for (const s of sides) {
    const x = 10.525 * s
    mural(back.at(x, 1.922, 0.124), d, 5.3, 1.71)
    const shelterLength = d.structure === 'shed' ? 13.763 : d.structure === 'field' ? 8.478 : 11.76
    const offset = d.structure === 'fan' ? 9.4 : 8.56
    shelter(g, d, s * offset, mid + 0.385, shelterLength)
    if (d.paired) shelter(g, d, s * 8.6, end + d.width * 0.42, 12.5)
    for (const sign of sides) {
      const p = g.at(s * (sign > 0 ? 16.75 : 2.88), 0, mid + 0.365)
      p.pole(0, 1.855, 0, 0.173, 3.71, iron)
      p.box(0, 3.612, 0, 0.196, 0.213, 2.286, steel)
      for (const k of sides) {
        p.box(0, 3.551, k * 1.149, 0.672, 0.157, 0.427, iron)
        p.box(0, 3.443, k * 1.149, 0.569, 0.071, 0.328, light, 'flat')
        p.flare(0, 3.37, k * 1.149, 1.29, 1.3, '#ffd07e')
        p.pool(0, 0.022, k * 1.149, 3.227, 4.188, '#d29652')
      }
    }
  }
  back.sign(0, 1.894, 0.206, 6.17, 0.876, d.st.name, coal)
  if (!d.island) for (const s of sides) fence(g.at(s * 11.85, 0, edge - 0.07), 12.981, d.trim)
  if (!d.raised) {
    const land = g.at(0, -1.146, end - 3)
    land.box(0, -0.17, 0, 37.49, 0.32, 5.887, '#2d5343')
  }
  // Distinct rooflines outside the cutaway. The real footprints are
  // available in map mode. This background is a theatrical miniature.
  const rand = random(d.st.index + 902)
  const block = back.at(0, -(d.raised ? 7.53 : 1.43), -6.8)
  for (let i = -3; i <= 3; i++) {
    if (rand() < 0.18) continue
    const x = 5.1 * i,
      h = (d.raised ? 5.68 : 1.38) + rand() * (d.raised ? 6.622 : 2.54)
    const r = block.at(x, 0, -rand() * 1.82)
    r.box(0, h * 0.5, 0, 5.115, h, 3.78, rand() > 0.5 ? '#734849' : '#44566a')
    for (let j = 0; j < Math.floor(h / 1.593); j++)
      for (let k = -1; k <= 1; k++) {
        r.box(
          1.45 * k,
          0.914 + j * 1.593,
          1.911,
          0.746,
          0.868,
          0.056,
          rand() > 0.75 ? '#f5bc70' : '#243548',
          'flat'
        )
        r.box(1.45 * k, 0.452 + j * 1.593, 1.955, 0.869, 0.095, 0.113, iron)
      }
    r.box(0, h, 0, 5.15, 0.219, 3.864, steel)
    if (i === 1 || i === -3) tank(r.at(-0.838, h, -0.655))
    else r.box(0.64, h + 0.313, 0, 1.606, 0.629, 1.259, steel)
  }
  return traffic
}
