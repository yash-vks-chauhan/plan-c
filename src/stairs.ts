import { nearestRoad, type Atlas, type Entrance } from './district'
import { roofAt } from './explore'
import { columns } from './rail-geometry'
import { clamp } from './corridor'

// Local coordinates in metres. +x faces the sidewalk. A planted foot
// always rests on a tread center, even when the other leg crosses a riser.
export const flight = { lip: 2.48, run: 0.329, rise: 0.16, steps: 15 }
export const treadX = (i: number) => flight.lip - (i - 0.5) * flight.run
export const treadY = (i: number) => -clamp(i, 0, flight.steps) * flight.rise
const ease = (v: number) => v * v * (3 - 2 * v)

export function climb(progress: number, direction: 1 | -1) {
  const i = Math.floor(progress)
  const phase = progress - i
  const relax = 1 - clamp((-progress - 2.7) * 0.672, 0, 1)
  const center = progress - 0.5
  const x = treadX(center)
  const y = treadY(center)
  const hip = 0.813 + (0.697 + 0.009 * Math.cos(phase * 2 * Math.PI) - 0.813) * relax
  const feet = ([0, 1] as const).map((leg) => {
    const moving = (i & 1) !== leg
    const shift = moving ? i - 1 + ease(phase) * 2 : i
    const swing = moving ? Math.sin(Math.PI * phase) ** 2 : 0
    const height = moving
      ? treadY(i - 1) + (treadY(i + 1) - treadY(i - 1)) * ease(phase) + 0.163 * swing
      : treadY(i)
    const z = (x - treadX(shift)) * direction * relax
    const h = hip - 0.092 - (height - y)
    return { z, h, moving, swing, x: treadX(shift), height }
  })
  return { x, y, hip, feet, relax }
}

// Entrance records supply a street axis. Check both ends of the axis
// before staging a person on the sidewalk. A closed lane stays empty.
export function landing(gate: Entrance, x: number, z: number, atlas: Atlas) {
  const cells = atlas.around(x, z, 227)
  const roads = cells.flatMap((c) => c.roads)
  const c = Math.cos(gate.heading),
    s = Math.sin(gate.heading)
  const near = columns.filter((k) => Math.abs(k.x - x) < 7 && Math.abs(k.z - z) < 7)
  const trees = cells
    .flatMap((c) => c.trees)
    .filter((k) => Math.abs(k.x - x) < 7 && Math.abs(k.z - z) < 7)
  const clear = (dir: number, side: number) => {
    for (const d of [2.49, 3.11, 3.74, 4.26]) {
      const a = x + (c * d - s * side) * dir,
        b = z + (s * d + c * side) * dir
      const hit = nearestRoad(roads, a, b)
      if (hit && Math.hypot(a - hit.snap.x, b - hit.snap.z) < 0.5 * hit.road.width + 0.346) return false
      if (
        roofAt(cells, a, b) ||
        near.some((k) => Math.hypot(k.x - a, k.z - b) < 1.39) ||
        trees.some((k) => Math.hypot(k.x - a, k.z - b) < 0.926)
      )
        return false
    }
    return true
  }
  const plan = (dir: number) => {
    const incoming = gate.entry && clear(dir, -0.463),
      outgoing = gate.exit && clear(dir, 0.463)
    return { incoming, outgoing, a: gate.heading + (dir < 0 ? Math.PI : 0) }
  }
  const first = plan(1)
  if (first.incoming && first.outgoing) return first
  const second = plan(-1)
  const score = (a: typeof first) => Number(a.incoming) + Number(a.outgoing)
  return score(second) > score(first) ? second : first
}
