import data from '../data/service.json'
import { clamp, line } from './corridor'
import { onLine, platforms as lStops } from './journey'

export type Section = keyof typeof data.sections
type Call = [index: number, at: number, leave: number]
export type ScheduledRun = {
  route: string
  calls: Call[]
  sign: number
  section: Section
  headsign: string
}
type Track = { x: number; z: number }
export const sample = { ...data, sections: undefined }
export const timetable = Object.fromEntries(
  Object.entries(data.sections).map(([id, service]) => {
    const runs = service.runs.map((row) => {
      const [route, calls, headsign] = row as [string, Call[], string]
      return { route, calls, headsign, sign: calls[0][0] < calls[1][0] ? 1 : -1, section: id as Section }
    })
    const points =
      id === 'canarsie'
        ? line.map((p) => ({ x: p.x * 500, z: p.z * 500 }))
        : service.points.map(([x, z]) => ({ x, z }))
    const s = [0]
    for (let i = 1; i < points.length; i++)
      s.push(s[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z))
    return [
      id,
      {
        ...service,
        metres: id === 'canarsie' ? lStops.map((x) => x * 500) : service.metres,
        points,
        s,
        runs,
      },
    ]
  })
) as Record<
  Section,
  {
    shape: string
    stops: string[]
    names: string[]
    metres: number[]
    points: Track[]
    s: number[]
    runs: ScheduledRun[]
  }
>

// The static GTFS field may give an identical arrival and departure. A
// short visual dwell is taken out of the following leg in that case.
// The next published arrival always stays pinned to the timetable.
export function departure(calls: Call[], index: number) {
  const [, at, leave] = calls[index],
    next = calls[index + 1]?.[1] ?? at + 60
  if (leave > at) return leave
  if (index === 0) return at
  return at + Math.min(14, (next - at) * 0.234)
}
export function progress(t: number, duration: number) {
  const k = clamp(t, 0, 1)
  const a = Math.min(0.298, 14 / Math.max(1, duration))
  if (k < a) return (k * k) / (2 * a * (1 - a))
  if (k > 1 - a) return 1 - (1 - k) ** 2 / (2 * a * (1 - a))
  return (k - 0.5 * a) / (1 - a)
}
export function scheduled(run: ScheduledRun, seconds: number) {
  const { calls, sign, section } = run
  if (seconds < calls[0][1] || seconds > departure(calls, calls.length - 1)) return null
  const lengths = timetable[section].metres
  let i = 0
  while (i + 1 < calls.length && calls[i + 1][1] <= seconds) i++
  const [from, at] = calls[i],
    leave = departure(calls, i),
    next = calls[i + 1]
  const to = next?.[0] ?? from
  const stopped = !next || seconds <= leave
  const span = next ? next[1] - leave : 0
  const t = stopped ? 0 : progress((seconds - leave) / span, span)
  const d = lengths[from] + t * (lengths[to] - lengths[from])
  const doors = clamp(Math.min(seconds - at - 0.71, leave - seconds - 1.17) / 1.37, 0, 1)
  return { run, section, route: run.route, at, leave, from, to, d, stopped, doors, sign }
}
export type ScheduledTrain = NonNullable<ReturnType<typeof scheduled>>
export function scheduledFleet(section: Section, seconds: number) {
  const rows: ScheduledTrain[] = []
  for (const r of timetable[section].runs) {
    const v = scheduled(r, seconds)
    if (v) rows.push(v)
  }
  return rows
}
export function trackPoint(section: Section, d: number): Track {
  if (section === 'canarsie') {
    const p = onLine(d / 500)
    return { x: p.x * 500, z: p.z * 500 }
  }
  const { s, points } = timetable[section]
  let a = 0,
    b = s.length - 1
  while (b - a > 1) {
    const i = (b + a) >> 1
    if (s[i] <= d) a = i
    else b = i
  }
  const t = (d - s[a]) / (s[b] - s[a])
  return {
    x: points[a].x + t * (points[b].x - points[a].x),
    z: points[a].z + t * (points[b].z - points[a].z),
  }
}
export const deckHeight = (d: number) => 1.15 + 8.7 * clamp((lStops[22] - 0.19 - d) / 0.8, 0, 1)
export const heightAt = (key: Section, s: number) =>
  key === 'canarsie'
    ? deckHeight(s / 500)
    : key === 'livonia'
      ? 19.746
      : key === 'queens'
        ? 10.416 + 3.365 * clamp((1491 - s) / 329, 0, 1)
        : -13
// Platform layout controls lateral track separation and the opening side,
// both on the train mesh and on the train-follow camera.
export type Elevated = 'canarsie' | 'livonia' | 'queens'
export const islandAt = (section: Elevated, index: number) =>
  section === 'queens' ? index === 1 : section === 'canarsie' && [18, 22, 23].includes(index)
export function offsetAt(section: Elevated, d: number, index: number) {
  const space = islandAt(section, index)
    ? 1 - clamp((Math.abs(d - timetable[section].metres[index]) - 90) / 78, 0, 1)
    : 0
  return 1.957 + space * 3.227
}
// Stop positions in a GTFS shape can be vertices with a small kink.
// Keep the station fixed, carry a straight tangent under the train and
// blend it back into the survey between platforms.
const platformsOnDeck = new Map<Section, { d: number; x: number; z: number; c: number; s: number }[]>()
for (const [key, indices] of [
  ['canarsie', [17, 18, 19, 20, 21, 22, 23]],
  ['livonia', [0, 1, 2]],
  ['queens', [0, 1, 2]],
] as const) {
  platformsOnDeck.set(
    key,
    indices.map((index) => {
      const d = timetable[key].metres[index]
      const a = trackPoint(key, d - 47),
        b = trackPoint(key, d + 47)
      const h = Math.atan2(b.z - a.z, b.x - a.x)
      return { ...trackPoint(key, d), d, c: Math.cos(h), s: Math.sin(h) }
    })
  )
}
function platformPoint(section: Section, d: number) {
  const near = platformsOnDeck.get(section)?.find((p) => Math.abs(p.d - d) < 132)
  if (!near) return trackPoint(section, d)
  const v = d - near.d
  const pos = { x: near.x + near.c * v, z: near.z + near.s * v }
  if (Math.abs(v) <= 91) return pos
  const t = clamp((Math.abs(v) - 91) / 41, 0, 1)
  const target = trackPoint(section, d),
    ease = t * t * (3 - 2 * t)
  return { x: pos.x + (target.x - pos.x) * ease, z: pos.z + (target.z - pos.z) * ease }
}
export function atTrack(section: Section, d: number, offset = 0, half = 5.18) {
  const p = platformPoint(section, d)
  const a = platformPoint(section, d - half),
    b = platformPoint(section, d + half)
  const heading = Math.atan2(b.z - a.z, b.x - a.x)
  return {
    x: p.x - Math.sin(heading) * offset,
    y: heightAt(section, d),
    z: p.z + Math.cos(heading) * offset,
    heading,
    pitch: Math.atan2(heightAt(section, d + half) - heightAt(section, d - half), 2 * half),
  }
}
export function along(section: Section, p: Track) {
  const { points, s } = timetable[section]
  let pos = 0,
    best = Infinity
  for (let j = 1; j < points.length; j++) {
    const v = points[j - 1],
      u = points[j],
      x = u.x - v.x,
      z = u.z - v.z
    const a = clamp(((p.x - v.x) * x + (p.z - v.z) * z) / (x * x + z * z), 0, 1)
    const d = (v.x + a * x - p.x) ** 2 + (v.z + a * z - p.z) ** 2
    if (d < best) {
      best = d
      pos = s[j - 1] + (s[j] - s[j - 1]) * a
    }
  }
  return pos
}
export function serviceTime(value: number) {
  const length = sample.end - sample.start
  return sample.start + ((((value - sample.start) % length) + length) % length)
}
export function clockLabel(seconds: number) {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return pad(seconds / 3600) + ':' + pad((seconds % 3600) / 60) + ':' + pad(seconds % 60)
}
// Pick an actual trip, then find the time at which its illustrative
// movement reaches a chosen point. No new arrival is added to the feed.
export function timeAt(run: ScheduledRun, d: number) {
  const { calls, sign } = run,
    metres = timetable[run.section].metres
  if ((metres[calls[0][0]] - d) * sign > 0 || (metres[calls[calls.length - 1][0]] - d) * sign < 0)
    return null
  let lo = calls[0][1],
    hi = calls[calls.length - 1][1]
  for (let j = 0; j < 27; j++) {
    const mid = 0.5 * (lo + hi)
    if ((scheduled(run, mid)!.d - d) * sign < 0) lo = mid
    else hi = mid
  }
  return hi
}
export function sceneRun(
  section: Section,
  d: number,
  direction = 1,
  after = sample.start + 28,
  route?: string
) {
  let result: { time: number; run: ScheduledRun } | null = null
  for (const run of timetable[section].runs) {
    if (run.sign !== direction || (route && route !== run.route)) continue
    const time = timeAt(run, d)
    if (time !== null && time >= after && time < sample.end - 90 && (!result || time < result.time))
      result = { time, run }
  }
  return result
}
const starts: Record<string, number> = Object.create(null)
export function serviceLabel(train: ScheduledTrain) {
  const stop = train.stopped ? train.from : train.to
  const name = timetable[train.section].names[stop]
  return train.route + ' · ' + (train.stopped ? 'At ' : 'Next stop ') + name
}
export function sampleStart(key: string) {
  if (key in starts) return starts[key]
  let selected: ReturnType<typeof sceneRun> = null
  if (key === 'livonia' || key === 'L26') {
    // In this part of the timetable a 3 crosses the L as it calls at Livonia.
    const center = along('livonia', trackPoint('canarsie', timetable.canarsie.metres[20]))
    selected = sceneRun('livonia', center, -1, 31300)
  } else if (key === 'williamsburg')
    selected = sceneRun('williamsburg', 1349.7, -1, sample.start + 25, 'J')
  else if (key === 'brooklyn-bridge') selected = sceneRun('south', 1542.2, 1)
  else if (key === 'queens' || key === 'gantry-plaza')
    selected = sceneRun('queens', timetable.queens.metres[2] - 102)
  else if (key === 'times-square') selected = sceneRun('broadway', timetable.broadway.metres[1] - 82)
  else {
    const stop = key === 'livonia' ? 20 : timetable.canarsie.stops.indexOf(key)
    const index = stop >= 0 ? stop : 20,
      sign = index === 0 ? -1 : 1
    selected = sceneRun('canarsie', timetable.canarsie.metres[index] - sign * 94, sign)
  }
  return (starts[key] = (selected?.time ?? sample.start + 37) - 6)
}
export function sceneTime(key: string, elapsed: number) {
  return serviceTime(sampleStart(key) + elapsed)
}
