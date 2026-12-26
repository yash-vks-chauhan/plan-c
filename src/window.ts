import { clamp } from './corridor'
import { bridgePose } from './crossings'
import type { Viewpoint } from './places'
import { coachFrame } from './rail-geometry'
import { carCenter, carWidth, doorCenters, truckSpacing, windowCar, windowDoor } from './railcars'
import { departure, timetable, type ScheduledTrain } from './service'

const ease = (a: number, b: number, n: number) => {
  const t = clamp((n - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

// Ride in a specific coach, including its grade and yaw. Its exterior
// shell alone is swapped for the interior. The other cars stay put.
export function passengerView(
  train: ScheduledTrain,
  seconds: number,
  aspect: number,
  pan = 0,
  tilt = 0,
  zoom = 1
) {
  const { section, route, sign, run } = train
  if (section === 'broadway' || section === 'heights' || section === 'livonia' || section === 'north')
    return null
  const car = windowCar(route)
  const d = train.d + carCenter(route, car) * sign
  const bridge = section === 'south' || section === 'williamsburg'
  const pose = bridge ? bridgePose(section, train, d) : coachFrame(section, sign, d, truckSpacing(route))
  if (pose.hidden) return null
  const indices = doorCenters(route),
    j = windowDoor(route)
  const width = carWidth(route) * 0.5,
    door = indices[j],
    pane = (indices[j - 1] + door) * 0.5
  const upright = clamp((1.24 - aspect) * 1.49, 0, 1)
  let look = 0,
    roll = 1,
    approach = 0
  if (!bridge) {
    const stop = section === 'canarsie' ? 20 : 2
    const index = run.calls.findIndex((c) => c[0] === stop)
    const relative = (train.d - timetable[section].metres[stop]) * sign
    if (index >= 0) {
      const elapsed = seconds - run.calls[index][1]
      const fromStop = seconds - departure(run.calls, index)
      look = ease(-2.01, 2.817, elapsed) * (1 - ease(-2.415, 0.13, fromStop))
      if (section === 'canarsie') approach = ease(-11.1, -3, elapsed) * (1 - ease(-2.442, 2.78, elapsed))
      roll = train.stopped ? 0 : ease(0, 39, Math.abs(relative))
    }
  }
  // Subtle suspension travel dies away as the car slows. Look from
  // the window toward the open pair of doors and back at departure.
  const bounce = roll * (0.009 * Math.cos(seconds * 5.771) + 0.003 * Math.sin(seconds * 14.77))
  const sway = 0.013 * roll * Math.sin(seconds * 3.227)
  const angle = -pose.yaw,
    c = Math.cos(angle),
    s = Math.sin(angle)
  const a = Math.cos(pose.roll),
    b = Math.sin(pose.roll)
  const world = (x: number, y: number, z: number) => {
    const u = x * a - y * b
    return { x: pose.x + c * u - s * z, z: pose.z + s * u + c * z, y: pose.y + x * b + y * a }
  }
  const x =
    pane - 0.309 + 0.219 * upright + 0.419 * approach + look * (door - pane - 0.174 + 0.115 * upright)
  const y = 2.482 + 0.156 * look + bounce
  const z = width - 0.998 - 0.287 * look - 0.08 * upright + sway
  const heading = pan + (0.286 - 0.176 * upright) + 0.042 * look + (0.35 + 0.243 * upright) * approach
  const pitch = tilt - 0.019 - 0.044 * look
  const eye = world(x, y, z)
  const target = world(x + 11 * Math.sin(heading), y + 11 * Math.tan(pitch), z + 11 * Math.cos(heading))
  const fov = clamp((65 + look * 3 + upright * 16) * zoom, 37, 86)
  const shot: Viewpoint = { eye, target, fov }
  shot.aboard = { pose, train, car }
  return shot
}
export type Aboard = { train: ScheduledTrain; car: number; pose: ReturnType<typeof coachFrame> }
