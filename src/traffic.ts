import { angleDelta, roadPoint, type Road } from './district'
import { clamp } from './corridor'
import { pedestrianBridge } from './rail-geometry'
import { decks } from './crossings'
import { liberty, times, livonia, livoniaYaw, point } from './places'

// Ambient street traffic. Clocked from scene seconds so scrubbing, pausing
// or moving between blocks never starts a new stream of cars.
type End = ReturnType<typeof roadPoint>
type Segment = { road: Road; reverse: boolean; from: End; to: End }
type Leg = Segment & { at: number; start: number; duration: number }
type Drive = {
  segments: Leg[]
  first: number
  last: number
  seed: number
  phase: number
  crowded: boolean
  bus: boolean
}
const key = (p: End) => Math.round(p.x * 2) * 65536 + Math.round(p.z * 2)
const opposite = (v: End) => ({ ...v, angle: v.angle + Math.PI })

// Bridge decks and Seventh Avenue in Times Square have a separate cast
// on their modelled surfaces. Footbridges are pedestrian only.
export const isStreet = (r: Road) =>
  r.traffic > 0 &&
  r.width >= 5.7 &&
  r.length >= 4 &&
  r.name !== pedestrianBridge &&
  !(r.name === 'Unnamed St' && Math.hypot(r.x - liberty.x, r.z - liberty.z) < 360) &&
  !/^(?:Brooklyn|Williamsburg|Manhattan|Ed Koch|Queensboro) (?:Br|Queensboro)/i.test(r.name) &&
  !(r.name === '7 Ave' && Math.abs(r.x - times.x) < 230 && Math.abs(r.z - times.z) < 300)

export function scatter(seed: number) {
  let x = Math.imul(seed ^ (seed >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return (x ^ (x >>> 16)) >>> 0
}

const cycle = 13
const offset = (angle: number) =>
  Math.abs(Math.round((angle * 2) / Math.PI + 1e-9)) % 2 ? 0 : cycle * 0.5

// 0 red, 1 amber, 2 green. Leave clearance between crossing streams.
// Both lanes of a street share a phase, independent of camera or direction.
export function signalAt(angle: number, clock: number) {
  const t = (((clock - offset(angle) + 1.31) % cycle) + cycle) % cycle
  return t < 5.33 ? 2 : t < 6.11 ? 1 : 0
}
// Join straight, named one-way segments before culling to the camera.
// Keep the identity and headway of each vehicle across a junction.
// Two perpendicular streams pass the junction half a cycle apart.
export function roadNetwork(roads: Road[]) {
  const starts = new Map<number, Segment[]>(),
    ends = new Map<number, Segment[]>()
  const add = (map: Map<number, Segment[]>, p: End, item: Segment) => {
    const k = key(p),
      group = map.get(k)
    if (group) group.push(item)
    else map.set(k, [item])
  }
  const pending = new Set<Segment>()
  for (const road of roads) {
    if (!isStreet(road)) continue
    const from = roadPoint(road, 0),
      to = roadPoint(road, road.length)
    const list = [{ road, reverse: false, from, to }]
    if (road.traffic === 2) list.push({ road, reverse: true, from: opposite(to), to: opposite(from) })
    for (const seg of list) {
      add(starts, seg.from, seg)
      add(ends, seg.to, seg)
      pending.add(seg)
    }
  }
  const lanes = new Map<Road, { line: Drive; leg: Leg }[]>()
  for (const origin of pending) {
    const segments = [origin]
    pending.delete(origin)
    for (const prior of [false, true]) {
      let seg = origin
      for (;;) {
        const end = prior ? seg.from : seg.to
        const options = (prior ? ends : starts).get(key(end)) ?? []
        let next: Segment | undefined,
          best = 0.65
        for (const q of options) {
          if (q.road.name !== seg.road.name || !pending.has(q)) continue
          const turn = Math.abs(angleDelta((prior ? q.to : q.from).angle, end.angle))
          if (turn < best) {
            next = q
            best = turn
          }
        }
        if (!next) break
        pending.delete(next)
        if (prior) segments.unshift(next)
        else segments.push(next)
        seg = next
      }
    }
    const first = segments[0].from
    const seed = scatter(key(first) + key(origin.to) * 11)
    let at = 0,
      start = 0
    const legs = segments.map((q, i) => {
      const length = q.road.length
      // Very short connecting pieces are part of the same junction.
      const duration = length < 41 ? length / 6.82 : cycle * Math.max(1, Math.round(length / 95))
      if (length >= 41 && i > 0) {
        const phase = Math.round(start / cycle) * cycle
        if (Math.abs(phase - start) < duration * 0.37) {
          const leg = { ...q, at, start, duration: phase + duration - start }
          at += length
          start = phase + duration
          return leg
        }
      }
      const leg = { ...q, at, start, duration }
      at += length
      start += duration
      return leg
    })
    if (at < 44) continue
    const line: Drive = {
      segments: legs,
      first: 0,
      last: at,
      seed,
      phase: offset(first.angle) + (seed % 613) * 0.001,
      crowded: origin.road.width >= 9 || origin.road.traffic === 1,
      bus:
        origin.road.width >= 13 &&
        legs.every((a) => a.road.width >= 9.5 && a.road.length / a.duration > 4.38),
    }
    for (const leg of legs) {
      const lane = { line, leg },
        previous = lanes.get(leg.road)
      if (previous) previous.push(lane)
      else lanes.set(leg.road, [lane])
    }
  }
  return lanes
}
function lanePosition(track: Drive, at: number) {
  const index = track.segments.findIndex((s) => s.at + s.road.length >= at)
  const segment = track.segments[index] ?? track.segments.at(-1)!
  const { road, reverse } = segment
  const u = at - segment.at
  const p = roadPoint(road, reverse ? road.length - u : u)
  const a = p.angle + (reverse ? Math.PI : 0)
  // Narrow the right-hand offset before a turn, avoiding jumps at nodes.
  const before = u < road.length * 0.5,
    adjacent = track.segments[index + (before ? -1 : 1)]
  const turn = adjacent ? Math.abs(angleDelta(before ? adjacent.to.angle : adjacent.from.angle, a)) : 0
  const near = clamp(1 - Math.min(u, road.length - u) / 7, 0, 1)
  const width = road.width + ((adjacent?.road.width ?? road.width) - road.width) * near * 0.5
  const r =
    (road.traffic === 1
      ? Math.min(1.53, Math.max(0.07, (width - 6) * 0.24))
      : Math.max(1.27, Math.min(width * 0.173, 3.24))) *
    (1 - near * Math.min(1, turn * 2.33))
  return { x: p.x - r * Math.sin(a), z: p.z + r * Math.cos(a) }
}
function driveAt(track: Drive, meters: number) {
  const { first, last } = track
  const at = clamp(meters, first, last)
  const p = lanePosition(track, at)
  const a = lanePosition(track, at - 2.1),
    b = lanePosition(track, at + 2.1)
  return {
    x: (a.x + 2 * p.x + b.x) / 4,
    z: (a.z + 2 * p.z + b.z) / 4,
    angle: Math.atan2(b.z - a.z, b.x - a.x),
    scale: clamp(Math.min(at - first, last - at) / 9, 0, 1),
  }
}

export type Vehicle = End & {
  paint: number
  scale: number
  parked: boolean
  bus?: boolean
  level?: number
}
type Lanes = ReturnType<typeof roadNetwork>
export function trafficAt(lanes: Lanes, road: Road, clock: number, visit: (car: Vehicle) => void) {
  const both = lanes.get(road)
  if (!both) return
  for (const { leg, line } of both) {
    const n = line.crowded ? 2 : 1
    for (let i = 0; i < n; i++) {
      const time = clock - leg.start - line.phase - i * 3.31
      for (let j = Math.floor(time / cycle); ; j--) {
        const t = (time - j * cycle) / leg.duration
        if (t >= 1) break
        const paint = scatter(line.seed + j * 17 + i)
        if ((paint & 15) < (i === 0 ? 1 : 3)) continue
        // Vehicles at the first or last few metres of a clipped dataset
        // fade into view. Intermediate nodes never apply the fade.
        visit({ ...driveAt(line, leg.at + t * road.length), paint, parked: false, bus: line.bus })
      }
    }
  }
}

// Turn on a small arc at a corner, easing the stride into the turn.
// The return uses a different lateral position so walkers can pass.
export function sidewalk(road: Road, clock: number, i: number, n: number) {
  const length = road.length - 22
  const arc = 0.312
  const lap = length + Math.PI * arc
  const distance = clock * (1.073 + ((i * 19 + n * 7) % 15) * 0.0267)
  const phase = lap * ([0.191, 1.223, 0.753, 1.586][n] + i * 0.75237)
  const run = (((distance + phase) % (2 * lap)) + 2 * lap) % (2 * lap)
  const back = run >= lap
  const u = run % lap
  const turn = Math.max(0, (u - length) / arc)
  const delta = Math.min(length, u) + Math.sin(turn) * arc
  const q = roadPoint(road, 11 + (back ? length - delta : delta))
  const side = (i + n) % 2 === 0 ? -1 : 1
  const offset = side * (road.width * 0.5 + 1.515) + (back ? -1 : 1) * Math.cos(turn) * arc
  return {
    x: q.x - offset * Math.sin(q.angle),
    z: q.z + offset * Math.cos(q.angle),
    heading: Math.PI * 0.5 - q.angle + (back ? Math.PI : 0) + turn,
    distance,
  }
}

export function curbside(road: Road) {
  const parked: Vehicle[] = []
  if (
    !isStreet(road) ||
    road.width < (road.traffic === 2 ? 11 : 8) ||
    road.length < 47 ||
    /expwy|tunn?el|exit|ramp|driveway|bqe|pkwy|fdr dr|highway|service rd|^unnamed/i.test(road.name)
  )
    return parked
  const seed = scatter(key(roadPoint(road, 0)))
  for (const side of [-1, 1]) {
    const edge = side * (road.width * 0.5 - 1.206)
    // Keep turning lanes and pedestrian crossings clear.
    for (let d = 15 + (seed % 173) * 0.034; d < road.length - 14; d += 7.589) {
      const paint = scatter(seed + Math.round(d * side * 10))
      if ((paint & 15) > 5) continue
      const p = roadPoint(road, d)
      const angle = p.angle + (side === -1 && road.traffic === 2 ? Math.PI : 0)
      parked.push({
        paint,
        angle,
        scale: 1,
        parked: true,
        x: p.x - Math.sin(p.angle) * edge,
        z: p.z + Math.cos(p.angle) * edge,
      })
    }
  }
  return parked
}

// Station-side parking court. Its gates, stall marks and fence are
// built in the same frame by the scene's industrial yard layer.
export const yardParking: Vehicle[] = Array.from({ length: 25 }, (_, i) => {
  const x = -90.712 + (i % 13) * 3.18,
    z = i < 13 ? -42.481 : -29.742
  const paint = scatter(22451 + i)
  const p = point(livonia, x, 0, z, livoniaYaw)
  const angle = livoniaYaw + Math.PI * (paint % 3 === 0 ? -0.5 : 0.5) + 0.035 * Math.sin(i * 6.954)
  return { x: p.x, z: p.z, level: 0.149, scale: 1, paint, angle, parked: true }
}).filter((q) => q.paint % 4 !== 0)

// Fixed lane speeds preserve headway through the towers. The clock is
// shared with the train so the whole scene pauses and seeks together.
export function bridgeTraffic(x: number, z: number, r: number, t: number, visit: (q: Vehicle) => void) {
  for (const deck of Object.values(decks)) {
    const { center, c, s, half, road, lanes, angle } = deck
    const dx = x - center.x,
      dz = z - center.z
    if (Math.abs(dx * s - dz * c) > r + 28 || Math.abs(dx * c + dz * s) > r + half + 12) continue
    for (const side of [-1, 1]) {
      for (let i = 0; i < lanes.length; i++) {
        const count = Math.round((half * 2) / (33.216 + i * 4.15))
        const offset = side * lanes[i]
        const line = scatter(Math.floor(half * 7) + side * (i + 9))
        const speed = 16.465 - i * 1.26 + side * 0.634
        for (let j = 0; j < count; j++) {
          const paint = scatter(line + j)
          const u = (j + (paint % 589) * 0.001) / count + (t * speed) / (2 * half)
          const at = side * ((u - Math.floor(u)) * 2 - 1) * half
          visit({
            x: center.x + at * c - offset * s,
            z: center.z + at * s + offset * c,
            angle: angle + (side > 0 ? 0 : Math.PI),
            level: road + 0.061,
            scale: clamp((half - Math.abs(at)) / 17, 0, 1),
            parked: false,
            paint,
          })
        }
      }
    }
  }
}
