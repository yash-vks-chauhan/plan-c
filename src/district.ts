import records from '../data/districts.json'
import { clamp, stops } from './corridor'
import { onLine, platforms } from './journey'

// Direction and shape follow the regular route. Colors and station art are
// original illustrative treatments, independent of any operator branding.
const colorways = [
  '#3ca1e9',
  '#58d5c2',
  '#4add9b',
  '#e56a50',
  '#75b5fa',
  '#ff9943',
  '#6ec679',
  '#f6758d',
  '#ca8bf2',
  '#f1c161',
  '#6cd8e3',
  '#fa647a',
  '#e9a1d8',
  '#f89a56',
  '#88cefa',
  '#92cf6a',
  '#ead781',
  '#ee804d',
  '#72c4dc',
  '#f2b865',
  '#77dcae',
  '#cca2fc',
  '#85ce70',
  '#62c4f4',
]
const islands = new Set(['L01', 'L02', 'L03', 'L08', 'L17', 'L24', 'L28', 'L29'])
export const districts = stops.map((stop, i) => {
  const q = records[i]
  if (stop.id !== q.id || !q.gates.length) throw Error('Station index mismatch')
  const a = onLine(platforms[i] - 0.047),
    b = onLine(platforms[i] + 0.047)
  return {
    ...q,
    ...stop,
    index: i,
    accent: colorways[i],
    axis: Math.atan2(b.z - a.z, b.x - a.x),
    platform: islands.has(q.id) ? 'Island' : q.id === 'L20' ? 'Side' : 'Side platforms',
    gates: q.gates.map((g, n) => ({ ...g, x: g.x / 1000, z: g.z / 1000, number: n + 1 })),
  }
})
export type District = (typeof districts)[number]
export type Entrance = District['gates'][number]
export type XY = { x: number; z: number }
export type Light = 'night' | 'day'
export const distance = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.z - b.z) * 500
// Start at a mapped entrance. Exit-only stairs and the nearest stop
// coordinate can be on different streets, especially at transfer hubs.
export function primaryEntrance(s: District) {
  const priority = (g: Entrance) =>
    Number(!g.entry) * 8000 +
    (g.type === 'Elevator' ? 0 : g.type === 'Station House' ? 1000 : 2000) +
    distance(g, s)
  return s.gates.reduce((best, g, i) => (priority(g) < priority(s.gates[best]) ? i : best), 0)
}
export function stationFromLink(id: string | undefined) {
  const index = districts.findIndex((s) => s.id === id)
  return index < 0 ? null : index
}
export function nearestStop(p: XY) {
  let best = 0
  for (const s of districts) if (distance(s, p) < distance(districts[best], p)) best = s.index
  return best
}
export function nextAccessible(i: number) {
  return districts
    .filter((s) => s.ada === 1 && s.index !== i)
    .sort(
      (a, b) =>
        Math.abs(a.index - i) - Math.abs(b.index - i) ||
        Math.abs(platforms[i] - platforms[a.index]) - Math.abs(platforms[i] - platforms[b.index])
    )[0]
}
export const angleDelta = (target: number, from: number) =>
  Math.atan2(Math.sin(target - from), Math.cos(target - from))
export function broadside(i: number) {
  let yaw = -districts[i].axis
  while (yaw < -Math.PI / 2) yaw += Math.PI
  while (yaw > Math.PI / 2) yaw -= Math.PI
  return yaw
}
type Feature = XY & { points: Int16Array }
export type Road = Feature & { name: string; width: number; traffic: number; length: number }
export type Park = Feature & { name: string; size: number }
export type Roof = Feature & { height: number; minX: number; minZ: number; maxX: number; maxZ: number }
type Surface = Feature & { kind: number; angle: number }
type Tree = XY & { girth: number }
export type Cell = XY & { key: number; roads: Road[]; parks: Park[]; buildings: Roof[]; trees: Tree[] }
export const gridSize = 300
// Points are stored in half metres in the binary. All decoded geometry uses
// metres here, and city / GTFS camera coordinates use 500 m per scene unit.
export function decodeDistricts(buffer: ArrayBuffer) {
  const view = new DataView(buffer)
  if (buffer.byteLength < 32 || view.getUint32(0) !== 0x50434433)
    throw Error('Invalid district geometry')
  const counts = [4, 8, 12, 16, 20, 24].map((k) => view.getUint32(k, true))
  if (counts.some((n) => n === 0 || n > 180000)) throw Error('Invalid district size')
  const [bytes, nRoads, nParks, nBuildings, nTrees, nSurfaces] = counts
  const words = view.getUint32(28, true)
  const encoded = buffer.byteLength - 32 - bytes
  if (words < 1 || words > 4000000 || encoded < words || encoded > words * 3)
    throw Error('Invalid district payload')
  const labels: string[] = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 32, bytes)))
  if (!Array.isArray(labels) || labels.some((n) => typeof n !== 'string' || n.length > 160))
    throw Error('Invalid street labels')
  // Inverse of scripts/districts.py. Expand signed values once. Path
  // points remain views of a single Int16Array for the life of the map.
  const pack = new Int16Array(words)
  const source = new Uint8Array(buffer, 32 + bytes)
  let pos = 0
  for (let word = 0; word < words; word++) {
    let a = source[pos++]
    if (a >= 128) {
      const b = source[pos++]
      a = (a & 127) | ((b & 127) << 7)
      if (b >= 128) {
        const c = source[pos++]
        if (c > 7) throw Error('Invalid coordinate delta')
        a |= c << 14
      }
    }
    pack[word] = (a >>> 1) ^ -(a & 1)
  }
  if (pos !== source.length) throw Error('Incomplete district payload')
  let previousX = 0,
    previousZ = 0
  function path(start: number, n: number) {
    let x = previousX,
      z = previousZ
    for (let j = start; j < start + 2 * n; j += 2) {
      x += pack[j]
      z += pack[j + 1]
      pack[j] = x
      pack[j + 1] = z
    }
    previousX = pack[start]
    previousZ = pack[start + 1]
  }
  let i = 0
  const cells = new Map<number, Cell>()
  const tileKey = (x: number, z: number) => Math.floor(z / gridSize) * 1024 + Math.floor(x / gridSize)
  const cellFor = (x: number, z: number) => {
    const key = tileKey(x, z)
    let v = cells.get(key)
    if (!v) {
      v = {
        key,
        x: (Math.floor(x / gridSize) + 0.5) * gridSize,
        z: (Math.floor(z / gridSize) + 0.5) * gridSize,
        buildings: [],
        trees: [],
        roads: [],
        parks: [],
      }
      cells.set(key, v)
    }
    return v
  }
  function loop(min = 3) {
    const n = pack[i++]
    if (!n || n < min || i + n * 2 > pack.length) throw Error('Invalid path size')
    path(i, n)
    const points = pack.subarray(i, i + n * 2)
    i += n * 2
    let x = 0,
      z = 0
    for (let j = 0; j < points.length; j += 2) {
      x += points[j]
      z += points[j + 1]
    }
    return { x: x / n / 2, z: z / n / 2, points }
  }
  function name() {
    const label = labels[pack[i++]]
    if (!label) throw Error('Missing map label')
    return label
  }
  const roads: Road[] = [],
    parks: Park[] = []
  for (let n = 0; n < nRoads; n++) {
    const title = name(),
      width = pack[i++] / 2,
      traffic = pack[i++]
    if (width <= 0 || width > 34 || traffic < 0 || traffic > 2) throw Error('Invalid road')
    const v = loop(2),
      p = v.points
    let length = 0
    for (let j = 2; j < p.length; j += 2) length += Math.hypot(p[j] - p[j - 2], p[j + 1] - p[j - 1]) / 2
    const road = { ...v, name: title, width, traffic, length }
    roads.push(road)
    cellFor(v.x, v.z).roads.push(road)
  }
  for (let n = 0; n < nParks; n++) {
    const title = name(),
      v = loop(),
      p = v.points
    let size = 0
    for (let j = 0; j < p.length; j += 2)
      size += p[j] * p[(j + 3) % p.length] - p[j + 1] * p[(j + 2) % p.length]
    const park = { ...v, name: title, size: Math.abs(size) / 8 }
    parks.push(park)
    cellFor(v.x, v.z).parks.push(park)
  }
  for (let n = 0; n < nBuildings; n++) {
    const height = pack[i++],
      b = loop()
    if (height < 0 || height > 600) throw Error('Invalid building')
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity
    for (let k = 0; k < b.points.length; k += 2) {
      const x = b.points[k] * 0.5,
        z = b.points[k + 1] * 0.5
      minX = Math.min(minX, x)
      minZ = Math.min(minZ, z)
      maxX = Math.max(maxX, x)
      maxZ = Math.max(maxZ, z)
    }
    cellFor(b.x, b.z).buildings.push({ ...b, height, minX, maxX, minZ, maxZ })
  }
  for (let n = 0; n < nTrees; n++) {
    path(i, 1)
    const x = pack[i++] / 2,
      z = pack[i++] / 2,
      girth = pack[i++]
    if (!(girth > 0 && girth <= 50)) throw Error('Invalid tree')
    cellFor(x, z).trees.push({ x, z, girth })
  }
  const surfaces: Surface[] = []
  for (let n = 0; n < nSurfaces; n++) {
    const kind = pack[i++],
      angle = pack[i++] / 1000
    if (kind < 1 || kind > 4 || Math.abs(angle) > 3.143) throw Error('Invalid land layer')
    surfaces.push({ kind, angle, ...loop(kind >= 3 ? 2 : 3) })
  }
  if (i !== pack.length) throw Error('Incomplete districts')
  const around = (x: number, z: number, radius: number) => {
    const out: Cell[] = []
    const lim = radius + gridSize * 0.708
    const d = (p: Cell) => (x - p.x) ** 2 + (z - p.z) ** 2
    for (const c of cells.values()) if (d(c) <= lim ** 2) out.push(c)
    return out.sort((a, b) => d(a) - d(b))
  }
  return {
    cells,
    roads,
    parks,
    surfaces,
    around,
    counts: { roads: nRoads, parks: nParks, buildings: nBuildings, trees: nTrees },
  }
}
export type Atlas = ReturnType<typeof decodeDistricts>
export function roadPoint(road: Road, s: number) {
  const p = road.points
  s = clamp(s, 0, road.length)
  for (let j = 2; j < p.length; j += 2) {
    const x = p[j - 2] * 0.5,
      z = p[j - 1] * 0.5,
      dx = p[j] * 0.5 - x,
      dz = p[j + 1] * 0.5 - z
    const seg = Math.hypot(dx, dz)
    if (s <= seg || j === p.length - 2)
      return { x: x + (dx * s) / seg, z: z + (dz * s) / seg, angle: Math.atan2(dz, dx) }
    s -= seg
  }
  throw Error('Empty street')
}
export function nearestRoad(roads: Road[], x: number, z: number) {
  let best = Infinity,
    pick: { road: Road; at: number; snap: ReturnType<typeof roadPoint> } | undefined
  for (const road of roads) {
    const p = road.points
    let length = 0
    for (let j = 2; j < p.length; j += 2) {
      const ax = p[j - 2] / 2,
        az = p[j - 1] / 2,
        dx = p[j] / 2 - ax,
        dz = p[j + 1] / 2 - az
      const len = Math.hypot(dx, dz)
      const dot = clamp(((x - ax) * dx + (z - az) * dz) / (len * len), 0, 1)
      const dist = (ax + dot * dx - x) ** 2 + (az + dot * dz - z) ** 2
      if (dist < best) {
        const at = length + dot * len
        best = dist
        pick = { road, at, snap: roadPoint(road, at) }
      }
      length += len
    }
  }
  return pick
}
