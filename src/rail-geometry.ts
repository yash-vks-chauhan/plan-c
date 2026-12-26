import type { Roof } from './district'
import { type Elevated, along, atTrack, offsetAt, timetable } from './service'

const ls = timetable.canarsie.metres
export const elevated: Record<
  Elevated,
  { from: number; to: number; stops: number[]; badge: string; color: string }
> = {
  canarsie: {
    from: ls[17] - 141,
    to: ls[23] + 84,
    stops: [17, 18, 19, 20, 21, 22, 23],
    badge: 'L',
    color: '#8c979f',
  },
  queens: { from: -112, to: 2181, stops: [0, 1, 2], badge: '7', color: '#a242b2' },
  livonia: {
    from: -112,
    to: timetable.livonia.metres[2] + 112,
    stops: [0, 1, 2],
    badge: '3',
    color: '#e23c42',
  },
}
export const nearest = (key: Elevated, d: number) =>
  elevated[key].stops.reduce((a, i) => {
    const ds = timetable[key].metres
    return Math.abs(ds[i] - d) < Math.abs(ds[a] - d) ? i : a
  })
export function gauge(key: Elevated, d: number) {
  return offsetAt(key, d, nearest(key, d))
}

// Metres, in the local city projection. Both the rendered steel and street
// collision checks must follow the same bends, ramps and missing piers.
const crossing = along('livonia', atTrack('canarsie', ls[20]))
export function trackSegments(key: Elevated) {
  const line = elevated[key]
  const steps = Math.ceil((line.to - line.from) / 12.43),
    len = (line.to - line.from) / steps
  return Array.from({ length: steps }, (_, k) => {
    const d = line.from + len * (k + 0.5),
      q = atTrack(key, d, 0, len / 2)
    const w = gauge(key, d),
      width = w + 2.229
    const support = k % 2 === 0 && !(key === 'livonia' && Math.abs(d - crossing) < 18)
    return { k, d, len, q, w, width, support }
  })
}
// Align both trucks with their own offset rail at the front and back.
export function coachFrame(key: Elevated, sign: number, at: number, truckSpacing: number) {
  const bogie = (d: number) => atTrack(key, d, sign * gauge(key, d))
  const a = bogie(at - truckSpacing * 0.5 * sign)
  const b = bogie(at + truckSpacing * 0.5 * sign)
  return {
    x: (a.x + b.x) * 0.5,
    y: (a.y + b.y) * 0.5,
    z: (a.z + b.z) * 0.5,
    yaw: -Math.atan2(b.z - a.z, b.x - a.x),
    roll: Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)),
    hidden: at < elevated[key].from || at > elevated[key].to,
  }
}
export const pierOffset = (width: number) => width - 0.558
export const columns = (Object.keys(elevated) as Elevated[]).flatMap((key) =>
  trackSegments(key).flatMap(({ support, q, width }) => {
    if (!support || q.y < 3.06) return []
    return [-1, 1].map((s) => ({
      x: q.x - s * pierOffset(width) * Math.sin(q.heading),
      z: q.z + s * pierOffset(width) * Math.cos(q.heading),
      y: q.y,
    }))
  })
)

// The city rail dataset is a plan view containing both freight tracks and
// elevated subway alignments. Exclude a ground decal only when the heading
// and position agree with an actual rendered elevated span.
const overhead = (Object.keys(elevated) as Elevated[]).flatMap((key) =>
  trackSegments(key)
    .filter((a) => a.q.y > 2.95)
    .map(({ q, w }) => ({
      x: q.x,
      z: q.z,
      dx: Math.cos(q.heading),
      dz: Math.sin(q.heading),
      extent: key === 'livonia' ? 4.433 : w + 1.117,
    }))
)
export function onViaduct(x: number, z: number, u: number, v: number) {
  const a = (x + u) * 0.5,
    b = (z + v) * 0.5,
    len = Math.hypot(u - x, v - z)
  return overhead.some((p) => {
    const l = a - p.x,
      r = b - p.z
    return (
      Math.abs(l) < 10 &&
      Math.abs(r) < 10 &&
      Math.abs(p.dx * (u - x) + p.dz * (v - z)) > len * 0.946 &&
      Math.abs(l * p.dx + r * p.dz) < 6.338 &&
      Math.abs(l * p.dz - r * p.dx) < p.extent
    )
  })
}

export const pedestrianBridge = 'Livonia Ave Footbridge'
export const bridgeLevel = 7.01
export const landingLevel = (street: string) => (street === pedestrianBridge ? bridgeLevel : 0)

// The footprint data is top-down. Where it overlaps a viaduct it can
// include a station roof, or a corner poking through a passing coach.
// Adjust just those rendered solids in the local frame of the track.
// The input polygons, mapped entrances and the GTFS shapes stay intact.
const adjustments = [
  { x: 3453.5, z: 2125.875, h: 13, track: atTrack('canarsie', ls[17]), limit: -8.97 },
  { x: 3672.25, z: 3856.625, h: 16, track: atTrack('canarsie', ls[20] + 84), limit: 5.18 },
  { x: 190, z: -5917.67, h: 23, track: atTrack('queens', 1205), limit: 6.96 },
]
const resolved = new WeakMap<Roof, Roof | null>()
export function visibleLot(lot: Roof) {
  if (lot.height === 9 && Math.abs(lot.x - 3578.75) < 0.51 && Math.abs(lot.z - 5651.91) < 0.51)
    return null // the open-sided terminal roof is built on the platform
  const match = adjustments.find(
    (a) => a.h === lot.height && Math.abs(lot.x - a.x) < 0.51 && Math.abs(lot.z - a.z) < 0.51
  )
  if (!match) return lot
  if (resolved.has(lot)) return resolved.get(lot)!
  const { limit, track } = match
  const c = Math.cos(track.heading),
    s = Math.sin(track.heading)
  const p = lot.points
  const dist = (i: number) =>
    ((p[i + 1] * 0.5 - track.z) * c - (p[i] * 0.5 - track.x) * s - limit) * Math.sign(limit)
  const points: number[] = []
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const a = dist(j),
      b = dist(i)
    if (a < 0 !== b < 0) {
      const t = a / (a - b)
      points.push(Math.round(p[j] + (p[i] - p[j]) * t), Math.round(p[j + 1] + (p[i + 1] - p[j + 1]) * t))
    }
    if (b >= 0) points.push(p[i], p[i + 1])
  }
  const result = points.length < 6 ? null : { ...lot, points: new Int16Array(points) }
  resolved.set(lot, result)
  return result
}
