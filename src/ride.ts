import { busy, cases, checkNight, label, type Fault, type Schedule } from './engine'

export const liftIds = [609, 610, 611, 612] as const
export type LiftId = (typeof liftIds)[number]
export type Side = -1 | 1
export type Projection = 'whole' | 'street' | 'concourse' | 'platform'
export const rise = 5.35
export const entranceZ = 1
export const aisle = 3.16
export const positions: Record<LiftId, { x: number; floor: number }> = {
  609: { x: -4.8, floor: 0 },
  610: { x: 4.8, floor: 0 },
  611: { x: -9.65, floor: 1 },
  612: { x: 9.65, floor: 1 },
}
export type StationView = {
  down: LiftId[]
  clear: number[][]
  unknown: boolean
}
export function viewAt(schedule: Schedule, night: number, faults: Fault[] = []): StationView {
  const check = checkNight(cases.challenge, schedule, night, faults)[0]
  return {
    down: liftIds.filter((id) => busy(schedule, id, night, faults)),
    clear: check.clear,
    unknown: false,
  }
}
export function fromListings(listed: string[] | null): StationView {
  if (!listed) return { down: [], clear: [], unknown: true }
  const faults = liftIds.filter((id) => listed.includes(label(id))).map((id) => ({ id, night: 5 }))
  return viewAt({}, 5, faults)
}
export type Ride = {
  side: Side
  lifts: [LiftId, LiftId]
  barrier: LiftId | null
  duration: number
  split: number
  bothDown: boolean
}
export function planRide(view: StationView, side?: Side): Ride | null {
  if (view.unknown) return null
  const d = view.down
  const auto = view.clear[0]?.[0] ?? (d.includes(609) && !d.includes(610) ? 610 : 609)
  const which = side ?? (auto === 609 ? -1 : 1)
  const lifts: [LiftId, LiftId] = which === -1 ? [609, 611] : [610, 612]
  const barrier = lifts.find((i) => d.includes(i)) ?? null
  const bothDown = d.includes(609) && d.includes(610)
  return {
    side: which,
    lifts,
    barrier,
    duration: barrier === lifts[0] ? 6 : barrier ? 14 : 21,
    split: 10,
    bothDown,
  }
}
export const unit = (t: number) => Math.max(0, Math.min(1, t))
export function ease(t: number, a = 0, b = 1) {
  const k = unit((t - a) / (b - a))
  return k * k * (3 - 2 * k)
}
export function ramp(t: number, a: number, b: number) {
  const k = unit((t - a) / (b - a))
  const f = 0.22
  return k < f
    ? (k * k) / (2 * f * (1 - f))
    : k > 1 - f
      ? 1 - (1 - k) ** 2 / (2 * f * (1 - f))
      : (k - f / 2) / (1 - f)
}
export type RidePoint = {
  x: number
  y: number
  z: number
  yaw: number
  travel: number
  floor: number
  phase: number
  label: string
  finished: boolean
  blocked: boolean
  cabin: LiftId | null
}
// Continuous position, orientation and rolling distance. Durations are illustrative.
// A wheelchair enters a car facing back and reverses out through the same doors.
export function sampleRide(ride: Ride, t: number): RidePoint {
  const {
    side,
    lifts: [low, high],
    barrier,
    duration,
  } = ride
  t = Math.min(duration, Math.max(0, t))
  const p1 = ramp(t, 0.28, 1.78),
    p2 = ramp(t, 1.82, 4.05),
    p3 = barrier === low ? 0 : ramp(t, 4.4, 5.45)
  const p4 = barrier === low ? 0 : ease(t, 6.05, 8.2),
    p5 = barrier === low ? 0 : ramp(t, 8.78, 9.9)
  const p6 = barrier === low ? 0 : ramp(t, 10.12, 12.47),
    p7 = barrier ? 0 : ramp(t, 12.78, 13.88)
  const p8 = barrier ? 0 : ease(t, 14.5, 16.8),
    p9 = barrier ? 0 : ramp(t, 17.36, 18.42)
  const p10 = barrier ? 0 : ramp(t, 18.64, 20.44)
  const lowX = positions[low].x,
    highX = positions[high].x
  const length = aisle - entranceZ
  const x = lowX * p2 + (highX - lowX) * p6 - side * 3.25 * p10
  const z = -0.38 + (aisle + 0.38) * p1 + length * (-p3 + p5 - p7 + p9)
  const yaw =
    side *
    Math.PI *
    (0.5 * ease(t, 1.48, 2.05) +
      (barrier === low ? 0 : 0.5 * ease(t, 3.82, 4.43)) -
      0.5 * ease(t, 9.62, 10.4) +
      (barrier ? 0 : 0.5 * ease(t, 12.2, 12.9)) +
      0.5 * ease(t, 18.12, 18.9))
  const y = (p4 + p8) * rise
  const travel =
    (aisle + 0.38) * p1 +
    Math.abs(lowX) * p2 +
    Math.abs(highX - lowX) * p6 +
    length * (p3 - p5 + p7 - p9) +
    3.25 * p10
  const phase =
    t < 4.05 || barrier === low
      ? 0
      : t < 8.46
        ? 1
        : t < 12.47 || barrier === high
          ? 2
          : t < 17.12
            ? 3
            : 4
  const blocked = (barrier === low && t >= 4.05) || (barrier === high && t >= 12.47)
  const action = blocked
    ? barrier === low && ride.bothDown
      ? 'Both platform lifts are blocked'
      : label(barrier!) + ' blocks this exit'
    : [
        'Leave the L platform',
        'Ride ' + label(low) + ' to the mezzanine',
        'Cross to ' + label(high),
        'Ride ' + label(high) + ' to street level',
        'Reach 14 St',
      ][phase]
  return {
    x,
    y,
    z,
    yaw,
    travel,
    floor: p4 + p8,
    phase,
    label: action,
    finished: t >= duration,
    blocked,
    cabin:
      t >= 5.45 && t <= 8.78 && barrier !== low
        ? low
        : t >= 13.88 && t <= 17.36 && !barrier
          ? high
          : null,
  }
}
export function carAt(id: LiftId, ride: Ride, t: number) {
  const high = id === ride.lifts[1]
  if ((!high && id !== ride.lifts[0]) || ride.barrier === id || (high && ride.barrier === ride.lifts[0]))
    return null
  const door = (a: number, b: number, c: number, d: number) => ease(t, a, b) - ease(t, c, d)
  return high
    ? {
        up: ease(t, 14.5, 16.8),
        bottom: door(12.02, 12.72, 13.96, 14.42),
        top: door(16.81, 17.35, 18.6, 19.16),
      }
    : { up: ease(t, 6.05, 8.2), bottom: door(3.68, 4.34, 5.53, 6), top: door(8.22, 8.75, 10.09, 10.65) }
}
