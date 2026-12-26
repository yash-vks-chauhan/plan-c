import * as T from 'three'
import { timetable, type ScheduledTrain } from '../../src/service'
import { carCenter, carWidth, carsIn, doorCenters, shellLength, truckSpacing } from '../../src/railcars'
import { Model, iron, coal, steel, rail, light, rightAngle, sides, type Rig } from './model'

// Exterior train set used only in the geographic scene. Each car is a
// separate rigid body, including its own yaw, grade, trucks and door pairs.
const livery: Record<string, string> = {
  L: '#818d95',
  J: '#946337',
  Z: '#95602a',
  M: '#f4732c',
  '3': '#e53649',
  '7': '#a544ae',
  N: '#ffcf31',
  Q: '#feca29',
  B: '#ff772b',
  D: '#ff7528',
}
const headsigns = new Map<string, Set<string>>()
for (const { runs } of Object.values(timetable))
  for (const { route, headsign } of runs) {
    if (!headsigns.has(route)) headsigns.set(route, new Set())
    headsigns.get(route)!.add(headsign)
  }
export type RailPose = { x: number; y: number; z: number; yaw: number; roll: number; hidden?: boolean }
function car(root: Rig, route: string, i: number, opening: boolean) {
  const color = livery[route]
  const labels: { headsign: string; panel: ReturnType<Rig['sign']> }[] = []
  const g = root.at(0, 0, 0, 0, true)
  g.rotation.order = 'YXZ'
  const length = shellLength(route)
  const half = length / 2
  const width = carWidth(route),
    z = width * 0.5
  const first = i === 0,
    last = i === carsIn(route) - 1
  const doors: { leaf: Rig; x: number; side: number; sign: number }[] = []
  g.box(0, 0.763, 0, length, 0.668, width * 0.937, iron)
  g.box(0, 1.434, 0, length, 0.882, width, '#a3b8c2', 'litMetal')
  g.box(0, 2.46, 0, length, 1.25, width * 0.993, '#1b3041')
  g.box(0, 3.176, 0, length, 0.412, width, '#b1c1cd', 'litMetal')
  g.box(0, 3.432, 0, length, 0.148, width * 0.945, rail)
  g.box(0, 3.528, 0, length - 0.121, 0.13, width * 0.827, '#b7c4ce')
  g.box(0, 3.62, 0, length - 0.18, 0.111, width * 0.701, rail)
  for (const s of sides) {
    g.box(s * truckSpacing(route) * 0.5, 0.419, 0, 3.165, 0.457, width * 0.906, coal)
    g.box(s * (half - 2.76), 3.762, 0, 3.872, 0.256, 1.734, steel)
    for (let j = 0; j < 3; j++)
      g.box(s * (half - 1.61 - j * 1.103), 3.926, 0, 0.881, 0.071, 1.423, '#496177')
    if (opening) {
      for (const w of sides) {
        const x = s * truckSpacing(route) * 0.5 + w * 0.925
        g.pole(x, 0.393, 0, 0.762, width * 0.773, coal, 'lit', rightAngle)
        g.pole(x, 0.393, 0, 0.564, width * 0.799, steel, 'litMetal', rightAngle)
      }
      g.box(0, 3.691, s * 0.761, length - 0.63, 0.052, 0.048, '#829cae')
      g.box(0, 3.691, s * 0.496, length - 0.63, 0.052, 0.031, '#829cae')
    }
    g.box(0, 1.226, s * z, length, 0.083, 0.042, '#c4d1da')
    g.box(0, 1.376, s * z, length, 0.053, 0.042, '#778f9f')
    g.box(0, 1.542, s * z, length, 0.075, 0.04, '#c4d1da')
    g.box(0, 3.066, s * z, length, 0.104, 0.044, '#254976')
    g.box(0, 1.807, s * z, length, 0.075, 0.037, '#d5d8ce', 'litMetal')
    g.box(0, 3.365, s * z, length, 0.047, 0.054, '#657888')
    g.box(0, 3.31, s * z, length, 0.049, 0.038, '#e6e4dc', 'litMetal')
    const xs = doorCenters(route),
      n = xs.length,
      step = xs[1] - xs[0]
    for (let j = 0; j < n; j++) {
      const x = xs[j]
      const face = s * (z + 0.036)
      g.box(x, 2.176, face, 1.616, 2.128, 0.071, coal)
      if (opening) {
        // Recessed vestibule, handrail and interior light visible through
        // the gap. Its threshold is level with the platform edge.
        g.box(x, 2.201, face + s * 0.04, 1.398, 1.881, 0.014, '#675948', 'flat')
        g.box(x, 2.464, face + s * 0.051, 1.366, 1.112, 0.012, '#d79d69', 'flat')
        g.box(x, 3.036, face + s * 0.052, 1.314, 0.074, 0.013, light, 'flat')
        g.box(x - 0.451, 2.176, face + s * 0.059, 0.038, 1.769, 0.013, rail)
        g.box(x, 1.263, face + s * 0.075, 1.607, 0.059, 0.246, '#eeeecc')
      }
      for (const sign of sides) {
        const leaf = g.at(x + sign * 0.369, 2.196, face + s * 0.114)
        leaf.box(0, 0, 0, 0.716, 1.986, 0.061, '#b2c4d0', 'litMetal')
        leaf.box(0, 0.354, s * 0.04, 0.471, 0.876, 0.038, steel)
        leaf.box(0, 0.344, s * 0.066, 0.389, 0.763, 0.029, '#f9d598', 'flat')
        if (opening) {
          leaf.box(0, -0.211, s * 0.046, 0.628, 0.029, 0.017, '#586f81')
          leaf.box(-sign * 0.342, 0, s * 0.046, 0.034, 1.946, 0.031, iron)
        }
        if (opening) doors.push({ leaf, x: x + sign * 0.369, side: s, sign })
      }
      if (j < n - 1) {
        const w = (step - 1.992) * 0.45
        for (const k of sides) {
          const at = x + step * 0.5 + k * w * 0.586
          const shade = (i + j * 5 + k) % 4 === 1
          g.box(at, 2.429, face, w, 0.818, 0.043, shade ? '#a1bccc' : '#ffe2ab', 'flat')
          if (opening) {
            g.box(at, 2.082, face + s * 0.018, w, 0.13, 0.034, '#987d60')
            if ((i * 7 + j + k) % 4 !== 0) {
              g.bean(at + 0.223, 2.445, face + s * 0.031, 0.219, 0.246, 0.063, '#745445', 'flat')
              g.bean(at + 0.223, 2.202, face + s * 0.033, 0.362, 0.325, 0.044, '#505061', 'flat')
            }
          }
        }
      }
    }
    for (const end of sides) g.box(end * (half - 0.598), 2.443, s * z, 0.728, 0.712, 0.065, '#576e84')
    g.box(0, 3.184, s * (z + 0.032), 3.642, 0.332, 0.064, coal)
    // The same car can be reused by a later trip, including a short turn.
    for (const headsign of headsigns.get(route) ?? []) {
      const text = route + '  ' + headsign.toUpperCase()
      const panel = g.sign(
        0,
        3.184,
        s * (z + 0.074),
        Math.min(3.584, 0.49 + text.length * 0.174),
        0.303,
        text,
        coal,
        '#ffb04c',
        s === 1 ? 0 : Math.PI
      )
      labels.push({ headsign, panel })
    }
    if (first || last) {
      g.sign(
        half - 1.047,
        3.243,
        s * (z + 0.11),
        0.776,
        0.293,
        String(7218 + 11 * route.charCodeAt(0) + i),
        coal,
        light,
        s === 1 ? 0 : Math.PI
      )
    }
  }
  g.box(0, 0.466, 0, length + 0.548, 0.136, 0.527, iron)
  if (first || last) {
    const end = g.at(first ? half : -half, 0, 0, first ? 0 : Math.PI)
    // A broad dark cab mask, sloped wraparound glazing and a stainless
    // storm door. Both ends share the same mold and opposing marker lamps.
    end.box(0.057, 2.234, 0, 0.193, 2.338, width * 0.953, '#0b1521')
    end.box(0.11, 1.392, 0, 0.21, 0.68, width * 0.924, '#a6b4b9', 'litMetal')
    end.box(0.116, 0.948, 0, 0.228, 0.227, width * 0.898, iron)
    end.box(0.153, 3.389, 0, 0.149, 0.125, width * 0.822, steel)
    end.box(0.181, 3.428, 0, 0.128, 0.056, width * 0.812, rail)
    end.box(0.22, 1.657, 0, 0.065, 0.216, width * 0.918, '#244776')
    end.box(0.22, 1.851, 0, 0.049, 0.08, width * 0.918, rail)
    end.box(0.22, 2.193, 0, 0.122, 2.191, 0.79, chrome, 'litMetal')
    end.box(0.279, 2.193, 0, 0.065, 2.117, 0.713, iron)
    end.box(0.316, 2.199, 0, 0.031, 2.057, 0.649, '#a7b6bd', 'litMetal')
    end.box(0.341, 2.475, 0, 0.051, 0.916, 0.58, coal)
    end.box(0.369, 2.482, 0, 0.028, 0.79, 0.482, '#24394a')
    end.box(0.367, 1.991, 0, 0.03, 0.052, 0.584, '#d1cfbf')
    end.box(0.357, 1.651, 0.226, 0.048, 0.324, 0.04, rail)
    end.box(0.348, 1.123, 0, 0.057, 0.086, 0.682, iron)
    end.box(0.274, 0.728, 0, 0.407, 0.253, 0.458, coal)
    end.box(0.499, 0.695, 0, 0.177, 0.195, 0.296, steel)
    end.pole(0.226, 3.116, 0.784, 0.515, 0.101, coal, 'lit', 0, rightAngle)
    end.pole(0.296, 3.116, 0.784, 0.464, 0.068, color, 'flat', 0, rightAngle)
    end.sign(
      0.333,
      3.11,
      0.784,
      0.444,
      0.449,
      route,
      color,
      route === 'Q' || route === 'N' ? coal : light,
      rightAngle
    )
    for (const s of sides) {
      const windshield = end.at(0.161, 2.431, s * width * 0.281, s * 0.025)
      const glassWidth = width * 0.281
      windshield.box(0, 0, 0, 0.061, 0.969, glassWidth, '#426680', 'litMetal')
      windshield.box(0.041, 0.297, 0, 0.023, 0.287, glassWidth * 0.981, '#30465d', 'litMetal')
      windshield.box(0.051, 0.477, 0, 0.029, 0.066, glassWidth * 1.026, steel)
      windshield.box(0.051, -0.396, 0, 0.029, 0.149, glassWidth, '#152631')
      windshield.box(0.058, -0.043, 0, 0.019, 0.773, 0.032, coal, 'lit', 0.633 * s)
      windshield.box(0.069, -0.21, -0.091 * s, 0.016, 0.529, 0.026, iron, 'lit', 0.274 * s)
      if (first && s === 1) {
        windshield.bean(0.046, 0.039, 0.066, 0.043, 0.226, 0.159, '#202836')
        windshield.bean(0.046, -0.211, 0.066, 0.051, 0.343, 0.349, '#1b2536')
      }
      const rim = end.at(0.064, 2.472, s * (z - 0.068), s * 0.596)
      rim.box(0, 0, 0, 0.076, 1.793, 0.212, '#3b5872', 'litMetal')
      rim.box(0, 0.053, 0, 0.099, 0.866, 0.186, '#152937')
      const bulb = first ? '#fffaca' : '#ff3114'
      end.pole(0.215, 1.331, s * 0.96, 0.497, 0.115, iron, 'lit', 0, rightAngle)
      end.pole(0.286, 1.331, s * 0.96, 0.393, 0.07, rail, 'litMetal', 0, rightAngle)
      end.pole(0.332, 1.331, s * 0.96, 0.306, 0.061, coal, 'lit', 0, rightAngle)
      end.pole(0.368, 1.331, s * 0.96, 0.234, 0.026, bulb, 'flat', 0, rightAngle)
      end.pole(
        0.268,
        1.332,
        s * 0.599,
        0.148,
        0.089,
        first ? '#532a2c' : '#fc4a36',
        'flat',
        0,
        rightAngle
      )
      end.flare(0.395, 1.331, s * 0.96, 2.544, 1.731, bulb, rightAngle)
      if (first) end.pool(3.776, 0.204, s * 0.941, 8.606, 2.717, '#f8d7a2')
      end.box(0.164, 0.863, s * 0.723, 0.163, 0.114, 0.632, steel)
      end.box(0.022, 0.711, s * 0.824, 0.12, 0.267, 0.069, iron)
    }
  }
  return { g, doors, labels }
}
const chrome = '#8192a1'
export function convoy(route: string, opening = true) {
  const model = new Model(Math.ceil(((headsigns.get(route)?.size ?? 0) + 3) / 4)),
    group = new T.Group()
  const cars = Array.from({ length: carsIn(route) }, (_, i) => car(model.root, route, i, opening))
  model.mount(group)
  let current = ''
  const centers: T.Vector3[] = []
  return {
    group,
    route,
    centers,
    update(train: ScheduledTrain, where: (d: number) => RailPose, inner = false, inside = -1) {
      if (train.run.headsign !== current) {
        current = train.run.headsign
        for (const car of cars) for (const v of car.labels) v.panel.on = v.headsign === current
      }
      centers.length = 0
      for (let i = 0; i < cars.length; i++) {
        const { g, doors } = cars[i]
        const pose = where(train.d + carCenter(route, i) * train.sign)
        g.visible = !pose.hidden && i !== inside
        if (!g.visible) continue
        g.position.set(pose.x, pose.y, pose.z)
        centers.push(g.position)
        g.rotation.y = pose.yaw
        g.rotation.z = pose.roll
        for (const door of doors)
          door.leaf.position.x =
            door.x + (door.side === (inner ? -1 : 1) ? train.doors * door.sign * 0.683 : 0)
      }
      model.write()
    },
    dispose() {
      model.dispose()
      group.clear()
    },
  }
}
