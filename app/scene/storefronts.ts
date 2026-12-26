import { type Atlas, districts, nearestRoad } from '../../src/district'
import { doorway, roofAt } from '../../src/explore'
import type { interiors } from './displays'
import { isStreet, signalAt } from '../../src/traffic'
import { type Rig, coal, iron, rail, sides, steel, light, random } from './model'

// Original shopfronts and civic furniture for the close camera. The
// footprint and street alignment come from the geometry, the tenants do not.
const shops = [
  ['DELI', '#9c3926'],
  ['BOOKS', '#076c5c'],
  ['ESPRESSO', '#363341'],
  ['FLOWERS', '#884256'],
  ['PIZZA', '#a0452e'],
  ['MARKET', '#214d75'],
  ['BAKERY', '#7f4832'],
]
function flowerBox(g: Rig) {
  g.shadow(0, 0.06, 0, 1.8, 1.14)
  g.box(0, 0.279, 0, 1.244, 0.553, 0.576, '#97583a')
  for (const h of [0.082, 0.34, 0.548]) g.box(0, h, 0, 1.29, 0.051, 0.609, iron)
  g.box(0, 0.572, 0, 1.213, 0.062, 0.527, '#392822')
  for (let j = 0; j < 8; j++)
    g.box(-0.533 + 0.152 * j, 0.216, 0.292, 0.143, 0.189, 0.018, j % 3 ? '#935036' : '#a8643a')
}
export function corner(g: Rig) {
  const emitters: Rig[] = []
  g.pole(0, 2.39, 0, 0.121, 4.75, '#c68b36')
  g.pole(0, 0.31, 0, 0.254, 0.611, iron)
  g.box(0, 4.697, -0.511, 0.134, 0.144, 1.12, iron)
  for (const s of sides) {
    const h = g.at(0, 4.151, -0.94, Math.PI * 0.5 * s)
    h.box(0, 0, 0.064, 0.517, 1.44, 0.177, '#e8a32f')
    h.box(0, 0, 0.157, 0.429, 1.31, 0.105, coal)
    for (let j = 0; j < 3; j++) {
      h.box(0, 0.636 - j * 0.42, 0.245, 0.424, 0.062, 0.262, iron)
      const lamp = h.at(0, 0.423 - j * 0.42, 0.222, 0, true)
      const color = ['#ff492e', '#ffb231', '#67fcac'][j]
      h.pole(0, 0.423 - j * 0.42, 0.221, 0.279, 0.05, '#151e2d', 'flat', Math.PI * 0.5)
      lamp.pole(0, 0, 0.026, 0.272, 0.025, color, 'flat', Math.PI * 0.5)
      lamp.flare(0, 0, 0.092, 1.23, 1.12, color)
      emitters.push(lamp)
    }
  }
  g.box(0, 2.353, 0.13, 0.619, 0.603, 0.26, '#d49a32')
  g.box(0, 2.365, 0.28, 0.509, 0.5, 0.05, coal)
  const stop = g.at(0, 2.352, 0.32, 0, true)
  stop.box(0, -0.038, 0, 0.174, 0.157, 0.041, '#ff704d', 'flat')
  for (let i = 0; i < 4; i++)
    stop.box(-0.066 + 0.045 * i, 0.066, 0, 0.034, 0.133 - 0.036 * (i % 2), 0.041, '#ff704d', 'flat')
  stop.box(-0.11, 0.002, 0, 0.043, 0.126, 0.04, '#ff704d', 'flat', 0, 0, 0.48)
  const cross = g.at(0, 2.36, 0.32, 0, true)
  cross.bean(0.011, 0.138, 0, 0.071, 0.071, 0.044, light, 'flat')
  cross.box(0, 0.021, 0, 0.055, 0.154, 0.034, light, 'flat', 0, 0, -0.16)
  for (const s of sides) {
    cross.box(s * 0.053, -0.112, 0, 0.042, 0.161, 0.034, light, 'flat', 0, 0, s * 0.59)
    cross.box(s * 0.067, 0.029, 0, 0.119, 0.035, 0.034, light, 'flat', 0, 0, s * -0.51)
  }
  return (clock: number) => {
    if (!g.visible) return
    const state = signalAt(-g.rotation.y, clock)
    for (let i = 0; i < emitters.length; i++) emitters[i].visible = i % 3 === state
    cross.visible = signalAt(-g.rotation.y + Math.PI * 0.5, clock) === 2
    stop.visible = !cross.visible
  }
}
function storefront(g: Rig, i: number) {
  const [name, color] = shops[i % shops.length]
  g.box(0, 1.719, 0.084, 4.626, 3.286, 0.173, '#1f2930')
  g.box(0, 0.374, 0.147, 4.651, 0.367, 0.21, steel)
  for (const s of sides) {
    g.box(s * 1.38, 1.484, 0.216, 1.524, 1.729, 0.05, '#213f53', 'flat')
    g.box(s * 2.229, 1.53, 0.212, 0.084, 2.651, 0.16, iron)
    g.box(s * 1.38, 1.718, 0.372, 0.062, 1.349, 0.062, iron)
    g.box(s * 1.38, 2.054, 0.372, 1.49, 0.057, 0.062, iron)
    for (const k of sides) g.box(s * 1.38 + k * 0.724, 1.723, 0.307, 0.054, 1.321, 0.158, iron)
    g.box(s * 1.38, 1.109, 0.37, 1.49, 0.075, 0.176, iron)
    g.box(s * 1.38, 1.119, 0.28, 1.52, 0.075, 0.057, iron)
    g.box(s * 1.38, 0.857, 0.262, 1.52, 0.345, 0.034, color)
  }
  g.box(0, 1.318, 0.293, 1.029, 2.381, 0.069, steel)
  for (const s of sides) g.box(0.45 * s, 1.315, 0.37, 0.063, 2.314, 0.076, iron)
  g.box(0, 0.885, 0.379, 0.887, 0.059, 0.058, iron)
  g.box(0, 2.337, 0.379, 0.887, 0.059, 0.058, iron)
  g.box(0.31, 1.186, 0.41, 0.061, 0.54, 0.067, rail)
  g.box(0, 2.982, 0.584, 4.71, 0.094, 1.051, color, 'lit', 0.405)
  g.box(0, 2.649, 1.01, 4.71, 0.391, 0.125, color)
  g.sign(0, 2.65, 1.086, name.length <= 5 ? 1.8 : 2.34, 0.374, name, color, light)
  for (let i = 0; i < 12; i++)
    g.box(i * 0.402 - 2.21, 2.973, 0.58, 0.1, 0.113, 1.041, '#e0c999', 'lit', 0.405)
  g.box(0, 2.545, 0.5, 3.78, 0.044, 0.088, light, 'flat')
  g.pool(0, 0.192, 1.014, 5.5, 3.6, '#c38b51')
  if ((i % shops.length) % 2 === 1) flowerBox(g.at(-1.53, 0.105, 0.761))
}
function escape(g: Rig) {
  for (const s of sides) {
    g.box(s * 1.76, 0.602, 0.93, 0.043, 1.187, 0.052, iron)
    g.between([1.7 * s, -0.73, 0.027], [1.7 * s, 0, 0.94], 0.069, iron, 'lit', 'box')
  }
  g.box(0, 0.107, 0.44, 3.611, 0.114, 1.043, iron)
  for (const y of [0.495, 1.142]) g.box(0, y, 0.937, 3.62, 0.057, 0.065, iron)
  for (let i = 0; i < 14; i++) g.box(i * 0.24 - 1.56, 0.619, 0.938, 0.026, 0.917, 0.026, iron)
  for (const s of sides) g.box(s * 0.319, -1.53, 1.064, 0.061, 3.382, 0.074, iron)
  for (let i = 1; i <= 10; i++) g.box(0, -0.304 * i, 1.049, 0.682, 0.048, 0.069, iron)
}

export const baysPerBlock = 63
export function localFronts(root: Rig, atlas: Atlas, displays: ReturnType<typeof interiors>) {
  const entries = Array.from({ length: baysPerBlock }, (_, i) => {
    const store = root.at(0, 0, 0)
    const stairs = root.at(0, 0, 0)
    storefront(store, i)
    for (let n = 0; n < 3; n++) escape(stairs.at(0, 3.22 * (n + 2), 0))
    return { store, stairs }
  })
  const entrances = districts.flatMap((s) => s.gates).map((g) => doorway(g, atlas))
  return (x: number, z: number) => {
    const tiles = atlas.around(x, z, 237)
    const roads = tiles
      .flatMap((c) => c.roads)
      .filter((r) => isStreet(r) && Math.hypot(x - r.x, z - r.z) < 243 + r.length * 0.5)
    const buildings = tiles
      .flatMap((c) => c.buildings)
      .filter((b) => Math.hypot(x - b.x, z - b.z) < 153 && b.height >= 4)
    const faces = []
    for (const b of buildings) {
      const p = b.points
      const local = roads.filter(
        (r) => Math.abs(b.x - r.x) < 54 + r.length * 0.57 && Math.abs(b.z - r.z) < 54 + r.length * 0.57
      )
      for (let i = 0; i < p.length; i += 2) {
        const x1 = p[i] * 0.5,
          z1 = p[i + 1] * 0.5,
          x2 = p[(i + 2) % p.length] * 0.5,
          z2 = p[(i + 3) % p.length] * 0.5
        const len = Math.hypot(x2 - x1, z2 - z1)
        if (len < 5) continue
        // A corner lot can front two different streets. Long walls get
        // several bays, leaving room for entrances and blank frontage.
        const bays = Math.min(9, Math.max(1, Math.floor(len / 7.68)))
        for (let bay = 0; bay < bays; bay++) {
          const t = (bay + 0.5) / bays
          const u = x1 + t * (x2 - x1),
            v = z1 + t * (z2 - z1)
          const match = nearestRoad(local, u, v)
          if (!match) continue
          const { snap: street, road } = match
          const clear = Math.hypot(u - street.x, v - street.z) - road.width * 0.5
          if (clear < 1.35 || clear > 11.3) continue
          let angle = Math.atan2(z2 - z1, x2 - x1)
          if (Math.cos(angle - street.angle) ** 2 < 0.881) continue
          if ((street.x - u) * -Math.sin(angle) + (street.z - v) * Math.cos(angle) < 0) angle += Math.PI
          if ((u - b.x) * -Math.sin(angle) + (v - b.z) * Math.cos(angle) < 0.43) continue
          if (entrances.some((p) => Math.hypot(u - p.x, v - p.z) < 4.21)) continue
          const seed = (Math.round(u * 4) * 1621) ^ (Math.round(v * 4) * 17)
          const rand = random(seed)
          if (rand() > (road.width > 9 ? 0.724 : 0.411)) continue
          if (roofAt(tiles, u - Math.sin(angle) * 1.35, v + Math.cos(angle) * 1.35)) continue
          faces.push({
            x: u,
            z: v,
            a: angle,
            shop: Math.abs(seed) % shops.length,
            d: Math.hypot(x - u, z - v),
            ladder: b.height > 14.55 && b.height < 46 && rand() > 0.21,
          })
        }
      }
    }
    faces.sort((a, b) => a.d - b.d)
    const counts = Array<number>(shops.length).fill(0)
    const fronts: typeof faces = []
    for (const face of faces) {
      const index = face.shop + shops.length * counts[face.shop]++
      if (index < entries.length) fronts[index] = face
    }
    for (const [i, { store, stairs }] of entries.entries()) {
      const face = fronts[i]
      store.visible = !!face
      stairs.visible = !!face?.ladder
      if (!face) continue
      store.position.set(face.x, 0, face.z)
      stairs.position.copy(store.position)
      stairs.rotation.y = store.rotation.y = -face.a
    }
    displays.place(fronts)
    return fronts.flatMap((f) =>
      f.d < 106
        ? [
            {
              x: f.x - Math.sin(f.a) * 1.385,
              z: f.z + Math.cos(f.a) * 1.385,
              radius: 5.16,
              intensity: 0.871,
            },
          ]
        : []
    )
  }
}
