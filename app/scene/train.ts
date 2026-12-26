import type { trainMotion } from '../../src/train'
import { coal, iron, light, rail, rightAngle, sides, steel, type Rig } from './model'

const alloy = '#a8bcc8',
  blue = '#234976',
  charcoal = '#1a283b',
  trim = '#587084'
const half = 7.27
export const subwayCars = {
  L: ['8 AV', 'BROOKLYN'],
  '7': ['34 ST', 'FLUSHING'],
  A: ['207 ST', 'DOWNTOWN'],
} as const
type Service = keyof typeof subwayCars
function carriage(
  car: Rig,
  no: number,
  service: Service,
  destination: string | undefined,
  last: boolean,
  doors: { p: Rig; x: number; sign: number; side: number }[]
) {
  car.shadow(0, -0.44, 0, 18, 3.6)
  car.box(0, -0.16, 0, 14.5, 0.26, 2.6, iron)
  car.box(0, -0.37, 0, 9.15, 0.35, 1.84, charcoal)
  car.box(0, 1.22, 0, 14.5, 2.4, 2.51, alloy, 'litMetal')
  car.box(0, 2.43, 0, 14.47, 0.14, 2.48, rail, 'litMetal')
  car.box(0, 2.537, 0, 14.23, 0.113, 2.17, steel, 'litMetal')
  car.box(0, 2.63, 0, 14.12, 0.12, 1.79, rail, 'litMetal')
  car.box(0, 2.702, 0, 13.99, 0.044, 1.51, '#d2e2e8')
  for (let s = -2; s <= 2; s++) car.box(0, 2.729, s * 0.264, 13.72, 0.027, 0.032, alloy)
  for (const s of sides) {
    for (let q = 0; q < 2; q++) {
      const x = s * (4.34 + q * 1.34)
      car.pole(x, -0.362, 0, 0.657, 2.09, coal, 'lit', rightAngle)
      car.pole(x, -0.362, 0, 0.464, 2.13, trim, 'lit', rightAngle)
      car.pole(x, -0.362, 0, 0.19, 2.186, coal, 'lit', rightAngle)
    }
    car.box(s * 5, -0.256, 1, 2.58, 0.183, 0.26, iron)
    car.box(s * 5, -0.256, -1, 2.58, 0.183, 0.26, iron)
    car.box(s * 4.24, 2.79, 0, 2.89, 0.135, 1.47, steel)
    for (let j = -4; j <= 4; j++) car.box(s * 4.24 + j * 0.288, 2.869, 0, 0.16, 0.029, 1.28, iron)
    car.box(0, 1.49, s * 1.26, 14.49, 1.071, 0.053, charcoal)
    car.box(0, 0.14, s * 1.275, 14.45, 0.084, 0.06, blue)
    car.box(0, 2.273, s * 1.275, 14.42, 0.173, 0.047, '#d6e8ed', 'litMetal')
    for (let r = 0; r < 4; r++) car.box(0, 0.315 + r * 0.13, s * 1.262, 14.51, 0.025, 0.034, steel)
    car.box(0, 2.115, s * 1.278, 14.43, 0.055, 0.031, blue)
    for (const [i, x] of [-6.305, -3.112, -1.642, 1.642, 3.112, 6.305].entries()) {
      const w = Math.abs(x) > 5 ? 1.1 : 1.35
      car.box(x, 1.489, s * 1.292, w, 0.954, 0.035, '#0a1624')
      car.box(x, 1.488, s * 1.314, w - 0.118, 0.825, 0.024, i % 4 === 2 ? '#91c7dc' : '#ffe1a9', 'flat')
      car.box(x, 1.145, s * 1.333, w - 0.117, 0.142, 0.015, i % 4 === 2 ? '#698595' : '#ad9875', 'flat')
      car.box(x + 0.195, 1.48, s * 1.33, 0.034, 0.844, 0.023, steel)
      if ((i + no) % 3 !== 1) {
        const bx = x + (i % 2 ? 0.281 : -0.298)
        car.bean(bx, 1.471, s * 1.352, 0.193, 0.238, 0.032, '#594944', 'flat')
        car.bean(bx, 1.21, s * 1.354, 0.37, 0.391, 0.025, i % 4 ? '#4a5860' : '#74524c', 'flat')
      }
      car.box(x, 1.842, s * 1.345, w - 0.114, 0.048, 0.016, light, 'flat')
    }
    for (const x of [-4.8, 0, 4.8]) {
      car.box(x, 1.08, s * 1.343, 1.592, 2.13, 0.049, coal)
      car.box(x, 1.082, s * 1.374, 1.437, 2.052, 0.015, '#826d50', 'flat')
      car.box(x, 1.14, s * 1.395, 1.414, 1.94, 0.012, '#cfb993', 'flat')
      car.box(x, 1.715, s * 1.413, 1.31, 0.574, 0.014, '#eee9d8', 'flat')
      car.box(x, 1.138, s * 1.425, 0.054, 1.92, 0.014, '#73644e')
      car.box(x, 0.592, s * 1.422, 1.39, 0.185, 0.014, '#3e88ac')
      car.box(x, 2.107, s * 1.417, 1.45, 0.084, 0.041, light, 'flat')
      car.box(x, 0.04, s * 1.42, 1.497, 0.07, 0.085, steel)
      for (const k of sides) {
        const door = car.at(x + k * 0.365, 0, s * 1.451)
        doors.push({ p: door, x: x + k * 0.365, sign: k, side: s })
        door.box(0, 1.061, 0, 0.721, 2.057, 0.049, alloy, 'litMetal')
        door.box(0, 1.501, s * 0.032, 0.491, 0.807, 0.037, iron)
        door.box(0, 1.498, s * 0.056, 0.374, 0.695, 0.018, '#9ab8bc', 'flat')
        door.box(0, 1.76, s * 0.072, 0.379, 0.048, 0.012, '#cadfe2', 'flat')
        door.box(-k * 0.344, 1.087, s * 0.035, 0.043, 2.019, 0.029, coal)
        door.box(0, 0.194, s * 0.033, 0.66, 0.062, 0.017, steel)
      }
      car.pool(x, 0.012, 1.79 * s, 2.27, 1.052, '#cc9543')
    }
  }
  if (no === 0) {
    // A second side display is visible from the wheelchair boarding area.
    for (const s of sides) {
      car.box(-2.446, 2.271, s * 1.314, 1.611, 0.238, 0.066, coal)
      car.sign(
        -2.446,
        2.27,
        s * 1.356,
        1.522,
        0.228,
        service + '   ' + (destination ?? subwayCars[service][s === 1 ? 0 : 1]),
        coal,
        '#ffd57d',
        s === 1 ? 0 : Math.PI
      )
    }
  }
  car.sign(-5.84, 2.265, 1.314, 0.739, 0.17, '' + (8360 + no), coal)
  car.sign(
    2.414,
    2.242,
    1.316,
    2.09,
    0.289,
    service + '    ' + (destination ?? subwayCars[service][0]),
    coal,
    '#ffc045'
  )
  car.sign(-5.84, 2.265, -1.314, 0.739, 0.17, '' + (8360 + no), coal, light, Math.PI)
  car.sign(
    2.414,
    2.242,
    -1.316,
    2.09,
    0.289,
    service + '  ' + (destination ?? subwayCars[service][1]),
    coal,
    '#ffc045',
    Math.PI
  )
  for (const s of sides) {
    const x = s * half
    car.box(x, 1.249, 0, 0.088, 2.493, 2.44, alloy, 'litMetal')
    car.box(x + s * 0.054, 1.648, 0, 0.074, 1.471, 2.386, coal)
    car.box(x + s * 0.1, 1.574, 0, 0.064, 0.98, 2.206, '#213749')
    car.box(x + s * 0.161, 1.2, 0, 0.063, 2.365, 0.759, steel)
    car.box(x + s * 0.202, 1.58, 0, 0.036, 0.94, 0.561, coal)
    car.box(x + s * 0.232, 1.577, 0, 0.028, 0.828, 0.48, '#294258')
    car.box(x + s * 0.1, 0.736, 0, 0.081, 0.38, 2.377, blue)
    car.box(x + s * 0.14, 0.26, 0, 0.106, 0.302, 2.257, '#304762')
    car.box(x + s * 0.14, 0.025, 0, 0.208, 0.14, 2.205, iron)
    car.box(x + s * 0.154, -0.222, 0, 0.38, 0.266, 0.442, coal)
    if (last && s === -1) {
      car.sign(x - 0.26, 2.265, 0, 0.589, 0.341, ' ' + service + ' ', coal, light, -rightAngle)
      for (const k of sides) {
        car.pole(x - 0.174, 0.703, k * 0.974, 0.335, 0.059, coal, 'lit', 0, rightAngle)
        car.pole(x - 0.241, 0.703, k * 0.974, 0.202, 0.072, '#ff4742', 'flat', 0, rightAngle)
        car.flare(x - 0.295, 0.703, k * 0.974, 1.068, 0.943, '#ff3319', -rightAngle)
      }
    }
    if (no === 0 && s === 1) {
      car.sign(x + 0.26, 2.265, 0, 0.589, 0.341, ' ' + service + ' ', coal, light, rightAngle)
      for (const k of sides) {
        car.pole(x + 0.174, 0.703, k * 0.974, 0.335, 0.059, coal, 'lit', 0, rightAngle)
        car.pole(x + 0.24, 0.703, k * 0.974, 0.202, 0.072, '#fffeeb', 'flat', 0, rightAngle)
        car.flare(x + 0.295, 0.703, k * 0.974, 1.47, 1.13, '#ffda8b', rightAngle)
        car.pool(x + 1.79, -0.47, k * 0.957, 4, 1.36, '#e8c28a')
      }
    }
  }
}

export function train(level: Rig, service: Service = 'L', destination?: string, count = 2) {
  const body = level.at(0, 0, -2.94, 0, true)
  const doors: { p: Rig; x: number; sign: number; side: number }[] = []
  for (let i = 0; i < count; i++)
    carriage(body.at(4.8 - 15.06 * i, 0, 0), i, service, destination, i === count - 1, doors)
  // The car comes to a full stop before the doors move. It waits through
  // dwell, then doors close before acceleration. Position is illustrative.
  function place(x: number, opened: number, west = true) {
    body.position.x = x
    body.rotation.y = west ? 0 : Math.PI
    body.position.z = -2.94
    for (const door of doors)
      door.p.position.x = door.x + (door.side === (west ? 1 : -1) ? 0.638 * door.sign * opened : 0)
  }
  return function move(motion: ReturnType<typeof trainMotion>) {
    body.visible = !!motion
    if (motion) place(motion.x, motion.opened, motion.west)
  }
}
