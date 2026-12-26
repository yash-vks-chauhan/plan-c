import { clamp } from './corridor'
import { departure, timetable, type Elevated } from './service'

// Illustrative B-division and narrower A-division shells. All dimensions
// use the same local metres as the platforms, rails and the viewer.
export const narrowCar = (route: string) => route === '7' || route === '3'
export const carsIn = (route: string) =>
  route === '7' ? 11 : route === '3' ? 10 : 'JMZL'.includes(route) ? 8 : 10
export const carLength = (route: string) => (narrowCar(route) ? 15.66 : 18.353)
export const carWidth = (route: string) => (narrowCar(route) ? 2.621 : 2.932)
export const shellLength = (route: string) => carLength(route) - 0.461
export const truckSpacing = (route: string) => shellLength(route) - 2 * 2.57
export const carCenter = (route: string, i: number) => ((carsIn(route) - 1) / 2 - i) * carLength(route)
export function doorCenters(route: string) {
  const count = narrowCar(route) ? 3 : 4,
    step = (shellLength(route) - 3.814) / (count - 1)
  return Array.from({ length: count }, (_, j) => (j - (count - 1) / 2) * step)
}

export const windowCar = (route: string) => Math.floor(carsIn(route) / 2)
export const windowDoor = (route: string) => (narrowCar(route) ? 1 : 2)

export function boardingCalls(key: Elevated, stop: number, sign: number) {
  return timetable[key].runs
    .flatMap((run) => {
      if (run.sign !== sign) return []
      const i = run.calls.findIndex((s) => s[0] === stop)
      if (i < 0) return []
      const at = run.calls[i][1],
        leave = departure(run.calls, i)
      return leave - at >= 10 ? [{ at, leave, run }] : []
    })
    .sort((a, b) => a.at - b.at)
}

export type Exchange = ReturnType<typeof boardingCalls>
export function boardingClock(calls: Exchange, seconds: number) {
  let i = calls.length - 1
  while (i >= 0 && seconds < calls[i].at) i--
  return { age: i < 0 ? Infinity : seconds - calls[i].at, side: i < 0 ? -1 : i % 2 ? -1 : 1 }
}

// A passenger alights before the waiting passenger boards. Alternate
// their roles at the next call to keep the same people on the platform
// between trains, even if the viewer rewinds or skips to another run.
export function exchange(age: number, slot: number, unloading: boolean) {
  const offset = (slot % 3) * 0.235
  const elapsed = age - (unloading ? 2.139 : 5.114) - offset
  const t = clamp(elapsed / 2.418, 0, 1)
  // Continue down the aisle, behind the viewer. At the instant the
  // threshold clears, a full body is already inside the car.
  const turn = clamp((unloading ? -elapsed : elapsed - 2.418) / 1.455, 0, 1)
  if (turn > 0 || t === (unloading ? 0 : 1)) {
    const x = 1.047 * turn * turn,
      z = -1.509 * turn
    return { x, z, active: turn < 1, travel: -Math.hypot(x, z), pace: 1, aisle: true }
  }
  const k = 0.201
  const phase = unloading ? t : 1 - t
  const s = (phase > 1 - k ? 1 - k / 2 - (1 - phase) ** 2 / (2 * k) : phase) / (1 - k / 2)
  const out = clamp((s - 0.32) / 0.68, 0, 1)
  const x = 1.274 * out * out * (2 - out)
  const z = 1.941 * s
  return {
    x,
    z,
    active: s > 0,
    travel: Math.hypot(x, z),
    pace: Math.min(1, (unloading ? 1 - t : t) / k),
    aisle: false,
  }
}
