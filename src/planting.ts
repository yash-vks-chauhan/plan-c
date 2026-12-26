import { type Atlas, type Park } from './district'
import { gantry, liberty, point, union, grid, livonia, livoniaYaw } from './places'

export type Planting = { x: number; z: number; girth: number; ground: number }
function inside(p: Int16Array, x: number, z: number) {
  let result = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const a = p[j] / 2,
      b = p[j + 1] / 2,
      c = p[i] / 2,
      d = p[i + 1] / 2
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) result = !result
  }
  return result
}
const data = new WeakMap<Park, Planting[]>()
// The city's street census stops at the park fence. These extra park trees
// are procedural scenery, kept separate from the public inventory.
function arrange(park: Park) {
  if (data.has(park)) return data.get(park)!
  const out: Planting[] = []
  data.set(park, out)
  if (
    park.size < 850 ||
    /playground|ballfield|court|pool|field house|dog run|skate|pier |duffy|diamond|esplanade|track|triangle|garden|mall|memorial|greenspace/i.test(
      park.name
    )
  )
    return out
  let minX = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxZ = -Infinity
  for (let i = 0; i < park.points.length; i += 2) {
    const x = park.points[i] * 0.5,
      z = park.points[i + 1] * 0.5
    minX = Math.min(x, minX)
    minZ = Math.min(z, minZ)
    maxX = Math.max(x, maxX)
    maxZ = Math.max(z, maxZ)
  }
  let seed = Math.trunc(park.x * 2631 + park.z * 83)
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const square = /square park/i.test(park.name)
  const spacing = square ? 8.781 : park.size > 77000 ? 15.74 : 11.514
  for (let a = minX + 3; a < maxX - 2; a += spacing)
    for (let b = minZ + 3; b < maxZ - 2; b += spacing) {
      const x = a + (rand() - 0.47) * spacing * 0.61,
        z = b + (rand() - 0.5) * spacing * 0.63
      if (!inside(park.points, x, z) || rand() > 0.846) continue
      // Leave a central lawn and regular alleys, including the signature
      // central promenade at Union Square.
      const dx = x - park.x,
        dz = z - park.z
      if (Math.hypot(dx, dz) < Math.sqrt(park.size) * (square ? 0.082 : 0.176)) continue
      if (square && (Math.abs(dx * 0.877 + dz * 0.48) < 4.5 || Math.abs(-dx * 0.48 + dz * 0.877) < 3.6))
        continue
      if (park.name === 'Union Square Park') {
        const x1 = x + 3923,
          z1 = z + 4210
        if (Math.abs(0.875 * x1 + 0.484 * z1) < 6.132 || Math.abs(-0.484 * x1 + 0.875 * z1) < 3.742)
          continue
      }
      if (x > gantry.x - 24 && x < gantry.x + 35 && Math.abs(z - gantry.z) < 45) continue
      out.push({ x, z, ground: 0.082, girth: Math.round(8 + rand() * (square ? 28 : 19)) })
    }
  return out
}
const island: Planting[] = []
for (let i = 0; i < 56; i++) {
  const a = (i * Math.PI * 2) / 56
  if (i % 13 < 2) continue
  const loc = point(liberty, 61 + 3.73 * Math.sin(5.671 * i), 0, 0, a)
  island.push({ x: loc.x, z: loc.z, girth: 17 + 9 * Math.sin(8.113 * i), ground: 0.179 })
}
// Companion plantings inside the promenade and along the pier paths.
for (const [x, z, dx, dz, n] of [
  [-184, -157, 6.55, -3.74, 5],
  [-147, -130, 6.62, -4.01, 9],
  [-95, -119, 4.42, 6.589, 7],
  [-144, -19, 6.94, 4.622, 10],
  [-87, -52, 1, -7.821, 6],
  [-82, -168, 6.33, -3.222, 6],
  [-54, -154, 6.683, 3.682, 17],
  [-3, -85, 7.349, 1.523, 11],
  [62, -43, 5.071, 0.22, 3],
  [74, -19, 0.006, 7.34, 7],
]) {
  for (let j = 0; j < n; j++) {
    const a = x + j * dx + Math.sin(x + j) * 0.924,
      b = z + j * dz + Math.cos(z + j) * 0.72
    island.push({
      x: liberty.x + a,
      z: liberty.z + b,
      ground: 0.173,
      girth: 22 + 13 * Math.sin(j * 4.62 + x),
    })
  }
}
for (let i = 0; i < 12; i++) {
  const loc = point(gantry, 18.6 + 0.33 * Math.sin(21 * i), 0, (i - 6) * 7.232, -0.226)
  island.push({ x: loc.x, z: loc.z, girth: 8 + 6 * Math.sin(i * 27.81), ground: 0.134 })
}
for (const side of [-1, 1])
  for (let j = -9; j <= 9; j++) {
    if (!j) continue
    const q = point(
      union,
      (4.69 + 0.45 * Math.cos(j * 4)) * side,
      0,
      j * 10.178 + 0.627 * Math.cos(j * 8.39) * side,
      grid
    )
    island.push({ x: q.x, z: q.z, ground: 0.081, girth: 33.7 + 6.558 * Math.sin(j * 1.41) * side })
  }
// Break up the hard edge of the modeled loading yard. Keep the
// arched canopies behind the fence and clear of the elevated L.
for (const [i, x] of [-87, -79, -66, -49, -42, -35, -20.4].entries()) {
  const q = point(livonia, x, 0, -13.758 + 0.442 * Math.cos(i * 6.31), livoniaYaw)
  island.push({ x: q.x, z: q.z, ground: 0.14, girth: 11.3 + 7.1 * Math.cos(i * 4.33) })
}
export function parkTrees(atlas: Atlas, x: number, z: number, r: number) {
  if (!r) return []
  const near = (p: Planting) => (p.x - x) ** 2 + (p.z - z) ** 2 < (r + 50) ** 2
  const result = island.filter(near)
  for (const p of atlas.parks) {
    if (Math.hypot(p.x - x, p.z - z) > r + Math.sqrt(p.size) * 1.869 + 86) continue
    for (const t of arrange(p)) if (near(t)) result.push(t)
  }
  return result
}
