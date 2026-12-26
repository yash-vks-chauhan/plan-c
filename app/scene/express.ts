import * as T from 'three'
import { line } from '../../src/corridor'
import { carriage, mileage, onLine, platforms, type TravelFrame } from '../../src/journey'
import { Model, sides, type Rig } from './model'

// An exploded railway on a second depth layer so the schematic tunnel
// stays legible against the 3D map. Scale is deliberately exaggerated.
const trainSize = 0.222
function car(p: Rig, i: number) {
  const g = p.at(0, 0, 0, 0, true)
  const gold = '#ffbb2d',
    pale = '#e4f0f4',
    trim = '#1d394e',
    black = '#081828'
  g.shadow(0, 0.025, 0, 0.355, 0.213)
  g.box(0, 0.042, 0, 0.215, 0.035, 0.081, black, 'flat')
  g.box(0, 0.074, 0, 0.207, 0.066, 0.082, pale)
  g.box(0, 0.111, 0, 0.203, 0.01, 0.078, i === 0 ? gold : '#bbd2de', 'flat')
  g.box(0, 0.116, 0, 0.134, 0.006, 0.05, '#556d7b')
  for (const j of [-1, 0, 1]) g.box(j * 0.045, 0.12, 0, 0.038, 0.005, 0.045, '#97adbd')
  for (const side of sides) {
    g.box(0, 0.069, side * 0.042, 0.207, 0.012, 0.004, gold, 'flat')
    g.box(0, 0.087, side * 0.042, 0.207, 0.027, 0.004, trim, 'flat')
    for (let j = -3; j <= 3; j++) {
      g.box(
        j * 0.0287,
        0.087,
        side * 0.044,
        0.017,
        0.018,
        0.003,
        Math.abs(j) === 2 ? '#a2f6ff' : '#ffe5a6',
        'flat'
      )
    }
    for (const x of sides) {
      g.box(0.067 * x, 0.048, side * 0.033, 0.042, 0.025, 0.012, '#163043')
      g.box(x * 0.102, 0.084, 0, 0.006, 0.036, 0.075, black, 'flat')
    }
  }
  if (i === 0 || i === 4) {
    const s = i === 0 ? 1 : -1
    g.box(s * 0.107, 0.087, 0, 0.004, 0.016, 0.043, '#6fdef9', 'flat')
    g.box(s * 0.107, 0.071, 0, 0.004, 0.006, 0.074, gold, 'flat')
    for (const t of sides) {
      const light = s === 1 ? '#fff5ce' : '#ff553f'
      g.box(s * 0.107, 0.059, 0.026 * t, 0.008, 0.013, 0.013, light, 'flat')
      g.pool(s * 0.149, 0.038, 0.022 * t, 0.18, 0.07, light)
    }
    if (i === 0) g.pool(0.24, 0.032, 0, 0.42, 0.157, '#ffecaf')
  }
  return g
}
function rails(root: Rig) {
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i]
    const len = mileage[i] - mileage[i - 1]
    if (!len) continue
    const g = root.at((a.x + b.x) / 2, 0, (a.z + b.z) / 2, -Math.atan2(b.z - a.z, b.x - a.x))
    g.box(0, -0.021, 0, len + 0.008, 0.044, 0.123, '#041526', 'flat')
    g.box(0, 0.005, 0, len + 0.006, 0.008, 0.09, '#284456', 'flat')
    for (const side of sides) {
      g.box(0, 0.012, 0.03 * side, len + 0.006, 0.007, 0.007, '#a9d8df', 'flat')
      g.box(0, 0.009, 0.059 * side, len + 0.012, 0.012, 0.009, '#3af0c3', 'flat')
    }
    const n = Math.ceil(len / 0.05)
    for (let k = 0; k < n; k++)
      g.box(((k + 0.5) / n - 0.5) * len, 0.008, 0, 0.013, 0.005, 0.101, '#0e283c', 'flat')
  }
  for (const [i, d] of platforms.entries()) {
    const p = onLine(d),
      a = onLine(d - 0.16),
      b = onLine(d + 0.16)
    const g = root.at(p.x, 0, p.z, -Math.atan2(b.z - a.z, b.x - a.x))
    const marker = i === 1 ? '#ffce55' : '#7ae7d9'
    for (const s of sides) {
      g.box(0, 0.008, s * 0.105, 0.53, 0.043, 0.075, '#608196')
      g.box(0, 0.031, s * 0.078, 0.529, 0.006, 0.012, '#ffcc59', 'flat')
      g.box(0, 0.031, s * 0.14, 0.53, 0.009, 0.012, marker, 'flat')
      for (const x of [-0.21, -0.07, 0.07, 0.21]) {
        g.box(x, 0.058, s * 0.137, 0.012, 0.08, 0.012, '#314d64')
        g.box(x, 0.103, s * 0.137, 0.023, 0.015, 0.023, '#fff4d7', 'flat')
        g.pool(x, 0.039, s * 0.11, 0.19, 0.1, '#ffe7a7')
      }
    }
    g.pool(0, -0.013, 0, 1.52, 0.989, marker)
  }
}

export function express() {
  const kit = new Model()
  const scene = new T.Scene()
  const sun = new T.DirectionalLight(0xffedd9, 2.6)
  sun.position.set(10, 12, 6)
  scene.add(sun, new T.HemisphereLight(0xe2f4ff, 0x61789c, 1.61))
  rails(kit.root)
  const cars = Array.from({ length: 5 }, (_, i) => car(kit.root, i))
  kit.mount(scene)
  return {
    scene,
    update(frame: TravelFrame) {
      for (const [i, c] of cars.entries()) {
        const pose = carriage(frame, i, trainSize)
        c.position.set(pose.x, 0, pose.z)
        c.rotation.y = pose.heading
        c.scale.x = pose.span / trainSize
      }
      kit.write()
    },
    dispose() {
      kit.dispose()
      scene.clear()
    },
  }
}
