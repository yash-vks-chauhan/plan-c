import type { Arrival, Vehicle } from './arrivals'
import { clamp, line, stopIndex, stops } from './corridor'
import { ramp } from './ride'
import { ageStatus } from './ticker'

// Arc length along the pinned regular line. A GTFS stop report remains
// a report at a stop. These fractional positions only exist in playback.
export const mileage: number[] = [0]
for (let i = 1; i < line.length; i++) {
  mileage.push(mileage[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z))
}
export const platforms = stops.map((s) => mileage[line.findIndex((p) => p.x === s.x && p.z === s.z)])
export function onLine(distance: number) {
  let lo = 0,
    hi = mileage.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (mileage[mid] <= distance) lo = mid
    else hi = mid
  }
  const d = (distance - mileage[lo]) / (mileage[hi] - mileage[lo])
  // The first and last car can extend a little beyond the terminal.
  return { x: line[lo].x + (line[hi].x - line[lo].x) * d, z: line[lo].z + (line[hi].z - line[lo].z) * d }
}
export type Leg = { index: number; at: number; leave: number }
export type Itinerary = {
  path: Leg[]
  report: number
  eta: Arrival
  sign: 1 | -1
  seconds: number
  factor: number
}
export function itinerary(v: Vehicle | null | undefined, now: number): Itinerary | null {
  const eta = v?.prediction
  if (
    !v?.calls ||
    !eta ||
    eta.type !== 'arrival' ||
    eta.at <= now ||
    !Number.isFinite(eta.at) ||
    v.calls.length > stops.length
  )
    return null
  const fresh = ageStatus(v.reportedAt, now)
  if (fresh !== 'recent' && fresh !== 'delayed') return null
  const sign = eta.stop.endsWith('N') ? -1 : 1
  const origin = stopIndex(v.stop)
  if (origin < 0 || eta.stop.at(-1) !== v.stop.at(-1)) return null
  const path: Leg[] = []
  for (const call of v.calls) {
    const index = stopIndex(call.stop)
    const prev = path.at(-1)
    if (
      index < 0 ||
      call.stop !== stops[index].id + eta.stop.slice(-1) ||
      (index - origin) * sign < 0 ||
      !Number.isSafeInteger(call.at) ||
      !Number.isSafeInteger(call.leave) ||
      call.leave < call.at ||
      call.leave - call.at > 900000 ||
      (prev && ((index - prev.index) * sign <= 0 || call.at <= prev.leave))
    )
      return null
    path.push({ index, at: call.at, leave: call.leave })
  }
  // A prediction can be revised or truncated upstream. Do not infer an
  // extra leg from the train icon when the first call is already 6 Av.
  const end = path.at(-1)
  if (path.length < 2 || end?.index !== 1 || end.at !== eta.at || path[0].at < v.reportedAt - 150000)
    return null
  const real = (end.at - path[0].at) / 1000
  if (real < 10 || real > 7500) return null
  const seconds = Math.min(34, Math.max(8.5, 4 + path.length * 2.35))
  return { path, report: v.reportedAt, eta, sign, seconds, factor: real / seconds }
}
export type TravelFrame = ReturnType<typeof previewRun>
export function previewRun(plan: Itinerary, progress: number) {
  const { path, sign } = plan
  const fraction = clamp(progress, 0, 1)
  const at = path[0].at + fraction * (plan.eta.at - path[0].at)
  let i = 0
  while (i < path.length - 1 && at >= path[i + 1].at) i++
  const a = path[i],
    b = path[Math.min(path.length - 1, i + 1)]
  const stopped = at <= a.leave || a === b
  const segment = stopped ? 0 : ramp(at, a.leave, b.at)
  const from = platforms[a.index],
    to = platforms[b.index]
  const distance = from + (to - from) * segment
  const anchor = onLine(distance)
  // Keep some track in front of the leading car. The camera eases in
  // on approach and stays still at stations during the predicted dwell.
  const look = onLine(distance + 0.38 * sign)
  const lead = 0.52 * (1 - ramp(fraction, 0.86, 1))
  const focus = { x: anchor.x + (look.x - anchor.x) * lead, z: anchor.z + (look.z - anchor.z) * lead }
  return {
    at: Math.round(at),
    shown: stopped ? a.index : b.index,
    position: i + 1,
    stopped,
    sign,
    distance,
    from: platforms[path[0].index],
    target: platforms[1],
    anchor,
    focus,
    fraction,
  }
}
export function carriage(frame: TravelFrame, i: number, size: number) {
  const d = frame.distance + (2 - i) * frame.sign * size
  const a = onLine(d - 0.5 * frame.sign * size),
    b = onLine(d + 0.5 * frame.sign * size)
  return {
    a,
    b,
    x: (a.x + b.x) / 2,
    z: (a.z + b.z) / 2,
    heading: -Math.atan2(b.z - a.z, b.x - a.x),
    span: Math.hypot(b.x - a.x, b.z - a.z),
  }
}
