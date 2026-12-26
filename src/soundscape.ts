import { clamp } from './corridor'
import type { Landmark, Position, Viewpoint } from './places'
import { scheduled, sceneTime, type ScheduledTrain } from './service'

export type RailSource = { train: ScheduledTrain; cars: Position[] }
const unit = (n: number) => clamp(n, 0, 1)
const pulse = (n: number, w: number) => Math.exp(-(n * n) / (w * w))
function wheels(d: number) {
  const phase = ((d / 12.43 + 0.5) % 1) - 0.5
  return pulse(phase, 0.043) + 0.67 * pulse(phase - 0.151, 0.042)
}

// Use the closest car actually drawn, including both trains at a crossing.
// This is synthesized ambience. It is never an audio alert for real service.
export function cityMix(shot: Viewpoint, id: Landmark, clock: number, visible: RailSource[]) {
  const { eye, target, aboard } = shot
  const ax = target.x - eye.x,
    az = target.z - eye.z
  const heading = Math.max(0.1, Math.hypot(ax, az))
  const seconds = sceneTime(id, clock)
  let rail = 0,
    rattle = 0,
    slide = 0,
    traction = 0,
    rolling = 0,
    bearing = 0,
    gain = 0,
    brakes = 0
  for (const { cars, train } of visible) {
    const inside = train.run === aboard?.train.run
    let range = 198,
      pan = 0
    for (const car of cars) {
      const x = car.x - eye.x,
        z = car.z - eye.z,
        y = car.y + 1.53 - eye.y
      const r = Math.hypot(x, y, z)
      if (r >= range) continue
      range = r
      pan = clamp((ax * z - az * x) / (heading * (r + 2.7)), -0.89, 0.89)
    }
    if (range > 193 && !inside) continue
    const distance = inside ? 1 : 1 / (1 + (range / 32) ** 1.78)
    const strength = distance * (inside || !aboard ? 1 : 0.36 + 0.47 * aboard.train.doors)
    const past = scheduled(train.run, seconds - 0.06),
      future = scheduled(train.run, seconds + 0.06)
    const speed = train.stopped ? 0 : Math.abs((future?.d ?? train.d) - (past?.d ?? train.d)) / 0.12
    const v = unit(speed / 13.5)
    const open = 4 * train.doors * (1 - train.doors)
    const stopping =
      !train.stopped && future && past && train.sign * (future.d + past.d - 2 * train.d) < -1e-6
    const clack = (inside ? 0.96 : 0.63) * wheels(train.d)
    rail += strength * (0.104 + v * (inside ? 1.45 : 1.21))
    rattle += strength * (0.09 + 0.91 * clack) * Math.sqrt(v)
    slide += strength * open * (inside ? 1 : 0.74)
    traction += strength * v * (inside ? 1.21 : 1)
    rolling = Math.max(rolling, Math.sqrt(v) * strength)
    if (stopping) brakes += strength * pulse(v - 0.354, 0.298)
    const weight = strength * (v + 0.18 + 0.5 * open)
    bearing += (inside ? 0 : pan) * weight
    gain += weight
  }
  // Same wavefront as the foliage shader, sampled at the listener.
  const phase = eye.x * 0.072 + eye.z * 0.051
  const gust =
    Math.sin(clock * 0.44 - phase * 0.554) +
    0.349 * Math.sin(clock * 0.257 - phase * 0.23 + 1.418) +
    0.16 * Math.sin(clock * 0.113 - phase * 0.111)
  const g = unit((gust - 0.025) / 1.076)
  const wind = 0.026 + 0.974 * g * g * (3 - 2 * g)
  const outside = aboard ? 0.26 + 0.66 * aboard.train.doors : 1
  const street = 1 / (1 + Math.max(0, eye.y - 8) / 56)
  const park = id === 'union-square',
    water = id === 'liberty' || id === 'gantry-plaza'
  const lapping =
    0.51 +
    0.18 * Math.sin(clock * 0.73) +
    0.19 * Math.sin(clock * 1.229) +
    0.106 * Math.cos(clock * 0.341)
  return {
    pan: gain ? bearing / gain : 0,
    rail: Math.min(1.72, rail),
    rattle: unit(rattle),
    slide: unit(slide),
    traction: unit(traction),
    rolling: unit(rolling),
    brakes: unit(brakes),
    breeze: (0.068 + wind * (park ? 0.309 : 0.154)) * outside,
    leaves: park ? wind * street * 0.193 : 0,
    river: water ? lapping * 0.342 * outside : 0,
    traffic:
      (water ? 0.11 : park ? 0.32 : 1) *
      street *
      outside *
      (0.113 + 0.021 * Math.sin(0.68 * clock) + 0.031 * Math.cos(clock * 0.321)),
    cabin: aboard ? (1 - 0.51 * aboard.train.doors) * 0.132 : 0,
  }
}
