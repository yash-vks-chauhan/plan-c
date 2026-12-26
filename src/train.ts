import { ease, ramp } from './ride'

export type Estimate = { at: number; west: boolean }
export function trainMotion(
  clock: number,
  rideTime: number | null,
  eta: Estimate | null | undefined,
  wallTime: number
) {
  let k = clock % 24,
    west = true
  if (rideTime != null) {
    k = rideTime
  } else if (eta !== undefined) {
    if (!eta) return null
    k = (wallTime - eta.at) / 1000
    west = eta.west
  } else if (k > 14) k -= 24
  if (k < -6.5 || k > 11.5) return null
  // Dwell, movement and direction are illustrative. The stop time of
  // a live arrival is the only part supplied by a prediction.
  const v = k < 0 ? -39 * Math.min(1, -k / 6) ** 2 : 39 * Math.min(1, Math.max(0, k - 6.4) / 5) ** 2
  const opened = (rideTime == null ? ease(k, 0.13, 0.93) : 1) - ramp(k, 5.2, 6.1)
  return { x: west ? v : -v, west, opened, k }
}
