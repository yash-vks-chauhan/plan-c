import { passengerView } from './window'
import { clamp } from './corridor'
import { angleDelta, type Atlas } from './district'
import { roofAt } from './explore'
import type { Trial } from './livonia'
import {
  places,
  shoot,
  angles,
  adaptShot,
  compose,
  point,
  livoniaYaw,
  type Place,
  type Landmark,
  type Position,
  type Viewpoint,
} from './places'
import { railwaySpans, railOffset } from './crossings'
import {
  scheduledFleet,
  atTrack,
  sceneTime,
  timetable,
  type Section,
  sample,
  timeAt,
  type ScheduledRun,
} from './service'

const route: Landmark[] = [
  'livonia',
  'union-square',
  'empire-state',
  'times-square',
  'brooklyn-bridge',
  'williamsburg',
  'queens',
  'gantry-plaza',
  'chrysler',
  'flatiron',
  'one-world',
  'liberty',
]
export const chapters = route.map((id) => places.find((p) => p.id === id)!)
export const tourSeconds = 18
export const viewpoints = (place: Place) => [
  ...angles,
  ...(trainSection(place.id) ? ['Train'] : []),
  ...(place.id === 'livonia' ? ['Access'] : place.id === 'queens' ? ['Street'] : []),
]
const shotSlugs = (place: Place) => [
  '',
  'aerial',
  'close',
  'train',
  place.id === 'queens' ? 'street' : 'access',
]
export const trainSection = (id: Landmark) =>
  (
    ({
      livonia: 'canarsie',
      queens: 'queens',
      williamsburg: 'williamsburg',
      'brooklyn-bridge': 'south',
    }) as Partial<Record<Landmark, Section>>
  )[id]
export const angleCount = (p: Place) => viewpoints(p).length
export type TourShot = { index: number; angle: number; aboard?: boolean }
export function locate(path: string): TourShot {
  const [, id, slug, camera] = path.split('/')
  const index = Math.max(
    0,
    chapters.findIndex((p) => p.id === id)
  )
  const i = Math.max(0, shotSlugs(chapters[index]).indexOf(slug))
  const angle = i < angleCount(chapters[index]) ? i : 0
  return angle === 3 && camera === 'window' ? { index, angle, aboard: true } : { index, angle }
}
export function tourLink(index: number, angle = 0, aboard = false) {
  return (
    '#city/' +
    chapters[index].id +
    (angle ? '/' + shotSlugs(chapters[index])[angle] : '') +
    (aboard && angle === 3 ? '/window' : '')
  )
}
export const framePath = (place: Place, angle = 0, test?: Trial, aboard = false) =>
  '/shots/' +
  place.id +
  '-' +
  angle +
  (aboard && angle === 3
    ? '-window'
    : angle === 4 && place.id === 'livonia' && test && test !== 'Open'
      ? '-' + test
      : '') +
  '.webp'

const position = (a: number, b: number, t: number) => a + t * (b - a)
const coord = (a: Position, b: Position, t: number) => ({
  x: position(a.x, b.x, t),
  y: position(a.y, b.y, t),
  z: position(a.z, b.z, t),
})
export function dolly(from: Viewpoint, to: Viewpoint, s: number): Viewpoint {
  if (s <= 0) return from
  if (s >= 1) return to
  // Ease the velocity and acceleration at both endpoints. Move around
  // the subject in polar space to avoid cutting through the tower itself.
  const u = s * s * s * (s * (s * 6 - 15) + 10)
  const relative = (a: Viewpoint) => {
    const x = a.eye.x - a.target.x,
      z = a.eye.z - a.target.z
    return { bearing: Math.atan2(z, x), range: Math.hypot(x, z) }
  }
  const a = relative(from),
    b = relative(to)
  const path = angleDelta(b.bearing, a.bearing)
  const blend = coord(from.target, to.target, u)
  const rise = Math.sin(u * Math.PI)
  const length = position(a.range, b.range, u)
  const direction = a.bearing + path * u
  const span = Math.hypot(to.eye.x - from.eye.x, to.eye.z - from.eye.z)
  const d = length + Math.min(32, span * 0.043) * rise
  return compose(
    {
      x: blend.x + d * Math.cos(direction),
      y: position(from.eye.y, to.eye.y, u) + Math.min(145, span * 0.16) * rise,
      z: blend.z + d * Math.sin(direction),
    },
    blend,
    position(from.fov, to.fov, u) + 2.4 * rise
  )
}
export type Flight = { eye: Position; heading: number; pitch: number; fov: number }
export function look(shot: Viewpoint): Flight {
  const { eye, target, fov } = shot
  const x = target.x - eye.x,
    z = target.z - eye.z
  return {
    eye: { ...eye },
    heading: Math.atan2(z, x),
    pitch: Math.atan2(target.y - eye.y, Math.hypot(x, z)),
    fov,
  }
}
export function flying(shot: Flight): Viewpoint {
  const { eye, heading, pitch, fov } = shot
  const range = clamp(eye.y * 1.342, 42, 594)
  return compose(
    eye,
    point(eye, Math.cos(pitch) * range, eye.y + Math.sin(pitch) * range, 0, heading),
    fov
  )
}
export function turn(shot: Flight, yaw: number, pitch: number) {
  return { ...shot, heading: shot.heading + yaw, pitch: clamp(shot.pitch + pitch, -1.53, 1.49) }
}
export function fly(atlas: Atlas, view: Flight, forward: number, side: number, up: number, dt: number) {
  const { heading, eye } = view
  const scale = clamp(4.25 + eye.y * 0.392, 5.56, 181) * dt
  const rise = up * (11.31 + Math.min(178, eye.y * 0.72)) * dt
  const dx = (forward * Math.cos(heading) - side * Math.sin(heading)) * scale
  const dz = (forward * Math.sin(heading) + side * Math.cos(heading)) * scale
  const cells = atlas.around(eye.x, eye.z, 151)
  const min = roofAt(cells, eye.x, eye.z)
  const y = clamp(eye.y + rise, Math.min(eye.y, Math.max(1.72, min + 1.11)), 1060)
  const x = clamp(eye.x + dx, -9280, 7500)
  const z = clamp(eye.z + dz, -9290, 8830)
  const clear = (x: number, z: number) => roofAt(cells, x, z) + 1.11 < y
  const a = clear(x, eye.z) ? x : eye.x
  return { ...view, eye: { x: a, y, z: clear(a, z) ? z : eye.z } }
}
const midpoint = {
  williamsburg: railwaySpans.williamsburg.offset,
  south: railwaySpans.south.offset,
}
// Eases in while the selected service approaches the camera and releases
// onto the same tracks when it leaves. An empty track is a valid frame.
const ramp = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
function cameraRoute(place: Place) {
  const section = trainSection(place.id)
  if (!section) return null
  const bridge = section === 'williamsburg' || section === 'south'
  const anchor = bridge ? midpoint[section] : timetable[section].metres[section === 'canarsie' ? 20 : 2]
  const sign = section === 'williamsburg' || section === 'canarsie' ? -1 : 1
  return { section, anchor, sign, bridge }
}
// One bookmark per matching GTFS trip. Cut to the approach, never
// fabricate a vehicle or accelerate the simulated time between stops.
const approaches = new Map<Landmark, { run: ScheduledRun; time: number }[]>()
export function nextTrain(place: Place, elapsed: number) {
  const view = cameraRoute(place)
  if (!view) return null
  const { section, anchor, sign } = view
  const now = sceneTime(place.id, elapsed)
  if (!approaches.has(place.id)) {
    const entry = anchor - sign * (section === 'canarsie' ? 42 : section === 'queens' ? 112 : 99)
    const queue = timetable[section].runs.flatMap((run) => {
      if (run.sign !== sign) return []
      const time = timeAt(run, entry)
      return time !== null && time >= sample.start && time < sample.end - 13 ? [{ run, time }] : []
    })
    approaches.set(
      place.id,
      queue.sort((a, b) => a.time - b.time)
    )
  }
  const queue = approaches.get(place.id)!
  const current = subject(place, elapsed)?.train
  const target = queue.find((t) => t.time > now + 1.25 && t.run !== current?.run) ?? queue[0]
  if (!target) return null
  const wrap = target.time <= now + 1.25
  const clock = elapsed + target.time - now + (wrap ? sample.end - sample.start : 0)
  return { ...target, clock, wrap }
}
export function subject(place: Place, seconds: number) {
  const view = cameraRoute(place)
  if (!view) return null
  const { section, anchor, sign, bridge } = view
  const transit = scheduledFleet(section, sceneTime(place.id, seconds))
  // Keep the shot on the train we started with through its departure.
  // In particular, don't cut to the opposite train while both are stopped.
  const train = transit
    .filter((t) => t.sign === sign)
    .sort((a, b) => Math.abs(a.d - anchor) - Math.abs(b.d - anchor))[0]
  const rel = train ? (train.d - anchor) * sign : 1e6
  const weight = bridge
    ? ramp(-299, -126, rel) * (1 - ramp(118, 286, rel))
    : section === 'canarsie'
      ? ramp(-179, -55, rel) * (1 - ramp(46, 167, rel))
      : ramp(-279, -181, rel) * (1 - ramp(21, 114, rel))
  return { section, anchor, sign, rel, train: weight > 0 ? train : null, weight }
}
export function windowShot(place: Place, clock: number, aspect: number, pan = 0, tilt = 0, zoom = 1) {
  const train = subject(place, clock)?.train
  return train ? passengerView(train, sceneTime(place.id, clock), aspect, pan, tilt, zoom) : null
}
export function tracking(place: Place, seconds: number): Viewpoint | null {
  const focus = subject(place, seconds)
  if (!focus) return null
  const { section, anchor, sign, weight, train, rel } = focus
  if (section === 'williamsburg' || section === 'south') {
    // The Manhattan Bridge has subway tracks on both edges. The
    // Williamsburg tracks run down the center between roadways.
    const center = section === 'williamsburg'
    const { deck, rail, lateral } = railwaySpans[section],
      z = lateral + railOffset
    const p = (d: number, y: number, w: number) => point(deck.center, d, rail + y, w, deck.angle)
    const waiting = compose(p(165, 42, 76), p(-32, 6, z), 52)
    if (!train) return waiting
    const nose = center ? 73.4 : 91.8
    const ride = center
      ? compose(p(rel + nose + 25, 7.23, z - 0.58), p(rel + nose - 12, 2.04, z), 51)
      : compose(p(rel + nose + 29, 11.61, z + 17.75), p(rel + nose - 13, 2.43, z), 51)
    return blendShot(waiting, ride, weight)
  }
  const l = section === 'canarsie'
  const side = sign * (l ? 10.57 : 11.42)
  const camera = (d: number, y: number, lateral: number) => {
    const q = atTrack(section, d, lateral, 11)
    return { x: q.x, y: q.y + y, z: q.z }
  }
  const stand = compose(
    camera(anchor + sign * 108, 13.4, side * 1.18),
    camera(anchor + sign * 21, 2.74, 0),
    51
  )
  if (!train) return stand
  const lead = l ? 64.24 : 78.3
  const at = train.d + sign * lead
  // Track the leading car through the bend. Using its actual bogie
  // position avoids looking across a chord of the Queensboro curve.
  // Stay between the Court Square canopies while the nose is under
  // the roof. Fan back out as it clears the last canopy column.
  const inStation = l ? 0 : ramp(-176, -113, rel) * (1 - ramp(-39, -5, rel))
  const eye = camera(
    at + 31 * sign,
    l ? 6.82 : 6.92 - 1.09 * inStation,
    position(side, 0.949, inStation)
  )
  const target = camera(at, 2.08, sign * 1.957)
  return blendShot(stand, compose(eye, target, 52), weight)
}
function blendShot(a: Viewpoint, b: Viewpoint, t: number) {
  return compose(coord(a.eye, b.eye, t), coord(a.target, b.target, t), position(a.fov, b.fov, t))
}
export const midpointTime = 26 * (0.5 - 0.63 / Math.PI)
export function direct(
  place: Place,
  angle: number,
  cameraTime: number,
  clock: number,
  aspect: number,
  still = false
) {
  const t = still ? 0.5 : 0.5 - 0.5 * Math.cos(0.63 + (cameraTime * Math.PI) / 26)
  if (angle === 4 && place.id === 'queens') {
    // At the curb, looking up to the Flushing Line. Let a tree enter the
    // edge of frame as the dolly approaches the viaduct.
    const p = (x: number, y: number, z: number) => point(place.at, x, y, z, 1.817)
    return adaptShot(
      compose(p(-161.637 - 1.363 * t, 2.05 + 0.123 * t, -40.8 + 8.29 * t), p(-157, 9.1, 0), 58),
      aspect
    )
  }
  if (angle === 4 && place.id === 'livonia') {
    const p = (x: number, y: number, z: number) => point(place.at, x, y, z, livoniaYaw)
    const upright = clamp((1 - aspect) * 2, 0, 1)
    return adaptShot(
      compose(
        p(-13.521 - 4.213 * t, 16.037 + t * 2.417, 24.28 - 5.213 * t),
        p(10.485, 15.115 - upright * 3.7, 1.396),
        44
      ),
      aspect
    )
  }
  if (place.id === 'livonia' && angle === 0 && aspect < 1.22) {
    // Preserve both the lead car and the overhead crossing in portrait.
    const k = clamp((1.22 - aspect) * 1.46, 0, 1)
    const p = (x: number, y: number, z: number) => point(place.at, x, y, z, livoniaYaw)
    const portrait = compose(
      p(-121 + 10 * t, 23.31 - 3.45 * t, 11 - 4 * t),
      p(-55 - 6 * t, 13.027, -5),
      46
    )
    return adaptShot(blendShot(shoot(place, angles[0], t), portrait, k), aspect)
  }
  const fixed = shoot(place, angles[angle === 3 ? 2 : angle], t)
  const result = angle === 3 ? (tracking(place, clock) ?? fixed) : fixed
  return adaptShot(result, aspect)
}
