import { clamp, extent, initialView, type Point, type View } from './corridor'
import {
  angleDelta,
  broadside,
  districts,
  distance,
  nearestRoad,
  nearestStop,
  stationFromLink,
  type Atlas,
  type Cell,
  type Entrance,
} from './district'
import { columns, landingLevel, pedestrianBridge, visibleLot } from './rail-geometry'
import { ease } from './ride'
import { onLine, platforms, type TravelFrame } from './journey'

export type Space = 'district' | 'street' | 'platform'
export type Site = { index: number; space: Space; gate: number }
export type Scene = Site | null
export type Visit = (scene: Scene) => void
export function readScene(hash: string): Scene {
  const [page, id, mode, n] = hash.replace(/^#/, '').split('/')
  const index = stationFromLink(id)
  if (page !== 'now' || index == null) return null
  const space = mode === 'street' || mode === 'platform' ? mode : 'district'
  return {
    index,
    space,
    gate: clamp(Number.isSafeInteger(+n) ? Number(n) - 1 : 0, 0, districts[index].gates.length - 1),
  }
}
export const linkTo = (site: Scene) =>
  site
    ? '#now/' +
      districts[site.index].id +
      (site.space === 'district'
        ? ''
        : '/' + site.space + (site.space === 'street' ? '/' + (site.gate + 1) : ''))
    : '#now'
export type Lens = Point & View & { scale: number }
export type Eye = Point & { yaw: number; pitch: number; height: number }
export function overview(width: number, height: number): Lens {
  const v =
    width < 560
      ? { ...initialView, yaw: initialView.yaw + 0.179, pitch: initialView.pitch + 0.071 }
      : initialView
  const { x, z, scale } = extent(width, height, v, 1)
  return { ...v, x, z, scale }
}
export function districtLens(index: number, w: number, h: number): Lens {
  const q = districts[index]
  const center = { x: q.x, z: q.z }
  const span = Math.max(320, ...q.gates.map((g) => distance(g, q) * 2.72))
  const scale = clamp(Math.min((w * 480) / span, (h * 560) / span), 380, 1580)
  return { ...center, scale, pitch: 0.824, yaw: broadside(index) - 0.275, zoom: 1 }
}
export const clampMap = (v: Lens): Lens => ({
  ...v,
  x: clamp(v.x, -12.8, 13.4),
  z: clamp(v.z, -15.7, 16),
  pitch: clamp(v.pitch, 0.3, Math.PI * 0.5 - 0.001),
})
export function arc(a: Lens, b: Lens, t: number): Lens {
  const u = ease(t),
    move = (x: number, y: number) => x + (y - x) * u
  const d = distance(a, b)
  const height = (Math.min(a.scale, b.scale) * d) / 500
  const lift = Math.min(2.4, Math.max(0, Math.log(Math.max(1, height / 1120))))
  return {
    x: move(a.x, b.x),
    z: move(a.z, b.z),
    yaw: a.yaw + angleDelta(b.yaw, a.yaw) * u,
    pitch: Math.min(1.5, move(a.pitch, b.pitch) + 0.137 * Math.sin(u * Math.PI)),
    scale: Math.exp(move(Math.log(a.scale), Math.log(b.scale)) - lift * Math.sin(u * Math.PI)),
    zoom: 1,
  }
}
// Frame the actual entrance from its nearest street segment. Collision checks
// use extruded exteriors only. This is a virtual camera, never a walking route.
export function roofAt(cells: Cell[], x: number, z: number) {
  let height = 0
  for (const c of cells)
    for (const b of c.buildings) {
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue
      const p = visibleLot(b)?.points
      if (!p) continue
      let inside = false
      for (let j = 0, k = p.length - 2; j < p.length; k = j, j += 2) {
        const a = p[j] / 2,
          y = p[j + 1] / 2,
          v = p[k + 1] / 2
        if (y > z !== v > z && x < ((p[k] / 2 - a) * (z - y)) / (v - y) + a) inside = !inside
      }
      if (inside) height = Math.max(height, b.height || 8.2)
    }
  return height
}
// The MTA coordinate stays fixed for pins, labels and measurements.
// A full-size rendering of a stair or elevator can overlap a curb, a
// footprint or a viaduct column at that coordinate. Fit only the model
// to the available frontage, in the local tangent frame.
type Door = { x: number; z: number }
const entrances = new WeakMap<Atlas, Map<Entrance, Door>>()
export function doorway(gate: Entrance, atlas: Atlas): Door {
  let cache = entrances.get(atlas)
  if (!cache) {
    cache = new Map()
    entrances.set(atlas, cache)
  }
  const saved = cache.get(gate)
  if (saved) return saved
  const x = gate.x * 500,
    z = gate.z * 500,
    c = Math.cos(gate.heading),
    s = Math.sin(gate.heading)
  if (gate.street === pedestrianBridge) return { x, z }
  const house = gate.type === 'Station House',
    lift = gate.type === 'Elevator'
  const w = house ? 3.155 : lift ? 1.315 : 2.775,
    h = house ? 2.71 : lift ? 1.415 : 1.135
  const cells = atlas.around(x, z, 255)
  const buildings = cells
    .map((cell) => ({
      ...cell,
      buildings: cell.buildings.filter(
        (b) => b.minX <= x + 12 && b.maxX >= x - 12 && b.minZ <= z + 12 && b.maxZ >= z - 12
      ),
    }))
    .filter((a) => a.buildings.length)
  const nearby = cells
    .flatMap((cell) => cell.roads)
    .filter((r) => r.name !== pedestrianBridge)
    .flatMap(({ points: p, width }) => {
      const list = []
      for (let i = 2; i < p.length; i += 2) {
        const u = p[i - 2] * 0.5 - x,
          v = p[i - 1] * 0.5 - z,
          dx = p[i] * 0.5 - x - u,
          dz = p[i + 1] * 0.5 - z - v
        const length = dx * dx + dz * dz
        if (!length) continue
        const t = clamp(-(u * dx + v * dz) / length, 0, 1)
        if (Math.hypot(u + dx * t, v + dz * t) <= width * 0.5 + 13)
          list.push({ u, v, dx, dz, length, r: width * 0.5 })
      }
      return list
    })
  const obstacles = [
    ...cells.flatMap((a) => a.trees).map((t) => ({ x: t.x, z: t.z, r: 0.57 })),
    ...columns
      .filter((a) => Math.abs(a.x - x) < 15 && Math.abs(a.z - z) < 15)
      .map((t) => ({ ...t, r: 0.81 })),
    ...districts
      .flatMap((d) => d.gates)
      .filter((t) => t !== gate && Math.abs(t.x * 500 - x) < 15 && Math.abs(t.z * 500 - z) < 15)
      .map((t) => ({ x: t.x * 500, z: t.z * 500, r: t.type === 'Station House' ? 2.47 : 1.33 })),
  ].filter((a) => Math.abs(a.x - x) < 15 && Math.abs(a.z - z) < 15)
  let result = { x, z },
    best = Infinity
  function candidate(along: number, across: number) {
    const dx = c * along - s * across,
      dz = s * along + c * across
    const d2 = along * along + across * across
    let score = d2
    if (score >= best || d2 > 6.5 ** 2) return
    const a = x + dx,
      b = z + dz
    let edge = 0
    for (const q of nearby) {
      const t = clamp(((dx - q.u) * q.dx + (dz - q.v) * q.dz) / q.length, 0, 1)
      const u = dx - q.u - q.dx * t,
        v = dz - q.v - q.dz * t
      const d = Math.hypot(u, v)
      const extent = (Math.abs(c * u + s * v) * w + Math.abs(c * v - s * u) * h) / Math.max(0.001, d)
      edge = Math.max(edge, q.r + 0.36 + extent - d)
    }
    score += edge * (22 + edge * 17)
    if (score >= best) return
    for (const o of obstacles) {
      const u = a - o.x,
        v = b - o.z
      const gap = Math.max(Math.abs(c * u + s * v) - w, Math.abs(c * v - s * u) - h)
      score += Math.max(0, o.r - gap) * 39
    }
    if (score >= best) return
    if (roofAt(buildings, a, b)) score += 360
    // A booth can sit flush against a façade, but the front must stay clear.
    for (const side of [-1, 1]) {
      const offset = h * side
      let covered = 0
      for (const u of [-w * 0.94, 0, w * 0.94])
        if (roofAt(buildings, a + c * u - s * offset, b + s * u + c * offset)) covered++
      score += covered * (house ? 3.1 : 8.5)
    }
    if (score < best) {
      best = score
      result = { x: a, z: b }
    }
  }
  candidate(0, 0)
  if (best > 0) {
    for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) candidate(i * 0.75, j * 0.75)
    const u = result.x - x,
      v = result.z - z
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) candidate(c * u + s * v + i * 0.16, c * v - s * u + j * 0.16)
  }
  cache.set(gate, result)
  return result
}
const streetViews = new WeakMap<Atlas, Map<Entrance, Eye>>()
export function streetStart(gate: Entrance, atlas: Atlas): Eye {
  let views = streetViews.get(atlas)
  if (!views) {
    views = new Map()
    streetViews.set(atlas, views)
  }
  const saved = views.get(gate)
  if (saved) return { ...saved }
  const { x, z } = doorway(gate, atlas)
  const tiles = atlas.around(x, z, 246).map((c) => ({
    ...c,
    buildings: c.buildings.filter(
      (b) => b.minX < x + 19 && b.maxX > x - 19 && b.minZ < z + 19 && b.maxZ > z - 19
    ),
  }))
  const road = nearestRoad(
    tiles.flatMap((c) => c.roads),
    x,
    z
  )?.snap
  const heading = gate.heading
  const house = gate.type === 'Station House'
  const height = (house ? 2.68 : 2.37) + landingLevel(gate.street)
  const obstacles = [
    ...tiles.flatMap((c) => c.trees).map((t) => ({ ...t, r: 0.63 })),
    ...columns
      .filter((p) => Math.abs(p.x - x) < 25 && Math.abs(p.z - z) < 25)
      .map((p) => ({ ...p, r: 1.19 })),
    ...districts
      .flatMap((s) => s.gates)
      .filter((g) => g !== gate && Math.hypot(g.x * 500 - x, g.z * 500 - z) < 32)
      .map((g) => ({ ...doorway(g, atlas), r: g.type === 'Station House' ? 3.8 : 2.4 })),
  ].filter((p) => Math.hypot(p.x - x, p.z - z) < 25)
  const options = []
  for (const range of house ? [14, 11, 17] : [11, 8.8, 14]) {
    for (let k = 0; k < 32; k++) {
      const a = heading + (k * Math.PI) / 16
      const dx = Math.cos(a),
        dz = Math.sin(a)
      const u = x + dx * range,
        v = z + dz * range
      // Favor oblique views that show both the nameplate and its street.
      let score = Math.abs(Math.abs(Math.sin(a - heading)) - 0.75) * 4
      if (road)
        score += 0.24 * Math.abs((u - road.x) * Math.sin(heading) - (v - road.z) * Math.cos(heading))
      score += Math.abs(range - (house ? 14 : 11)) * 0.28
      const h = roofAt(tiles, u, v)
      if (h) score += 250 + h
      for (let d = range; d > 1.36; d -= 1.29) {
        const m = x + dx * d,
          n = z + dz * d
        if (roofAt(tiles, m, n)) score += d * 2.3
        for (const p of obstacles) {
          const r = Math.hypot(p.x - m, p.z - n)
          if (r < p.r + 1.36) score += Math.max(0, p.r + 1.36 - r) * 8.4
        }
      }
      options.push({
        score,
        eye: {
          x: u / 500,
          z: v / 500,
          height: Math.max(height, h + 1.95),
          yaw: Math.atan2(-dz, -dx),
          pitch: house ? -0.025 : -0.085,
        },
      })
    }
  }
  const eye = options.sort((a, b) => a.score - b.score)[0].eye
  views.set(gate, eye)
  return { ...eye }
}
export function moveEye(eye: Eye, atlas: Atlas, forward: number, right: number, lift = 0): Eye {
  const x = eye.x * 500,
    z = eye.z * 500
  const { yaw } = eye
  const cells = atlas.around(x, z, 170)
  const height = clamp(eye.height + lift, Math.max(2.2, roofAt(cells, x, z) + 1.5), 148)
  // Substeps prevent walking through thin buildings even at high speed.
  const steps = Math.max(1, Math.ceil(Math.hypot(forward, right) / 0.72))
  const dx = (forward * Math.cos(yaw) - right * Math.sin(yaw)) / steps,
    dz = (forward * Math.sin(yaw) + right * Math.cos(yaw)) / steps
  let u = x,
    v = z
  function allowed(a: number, b: number) {
    const p = { x: a / 500, z: b / 500 }
    return (
      distance(p, districts[nearestStop(p)]) < 790 &&
      roofAt(cells, a, b) + 1.25 < height &&
      !columns.some((c) => c.y > height && Math.abs(c.x - a) < 1 && Math.abs(c.z - b) < 1)
    )
  }
  for (let k = 0; k < steps; k++) {
    if (allowed(u + dx, v + dz)) {
      u += dx
      v += dz
    } else if (allowed(u + dx, v)) u += dx
    else if (allowed(u, v + dz)) v += dz
    else break
  }
  return { ...eye, x: u / 500, z: v / 500, height }
}

// A geographic flyover has its own dimensionless playhead. It never
// synthesizes a GTFS call or posts a train position into the live layer.
export function flyover(fraction: number): TravelFrame {
  const total = platforms.at(-1)!
  const d = clamp(fraction, 0, 1) * total
  const index = platforms.findIndex((k) => k >= d)
  const anchor = onLine(d)
  const look = onLine(Math.min(total, d + 0.56))
  const focus = { x: anchor.x * 0.74 + look.x * 0.26, z: anchor.z * 0.74 + look.z * 0.26 }
  return {
    sign: 1,
    stopped: d === 0 || d === total,
    shown: index,
    position: index + 1,
    from: 0,
    target: total,
    anchor,
    focus,
    fraction: clamp(fraction, 0, 1),
    at: 0,
    distance: d,
  }
}
