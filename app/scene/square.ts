import * as T from 'three'
import { grid, union } from '../../src/places'
import { Model, coal, iron, light, random, sides, full, type Rig } from './model'
import { walker } from './people'
import type { CityUniforms } from './blocks'

function bench(g: Rig) {
  const cast = '#173332'
  for (const s of sides) {
    for (const x of [-0.166, 0.167])
      g.between([s * 0.819, 0, x * 1.19], [s * 0.817, 0.419, x], 0.059, cast)
    g.box(s * 0.819, 0.428, 0, 0.087, 0.069, 0.525, cast)
    g.between([s * 0.819, 0.358, -0.181], [s * 0.818, 0.929, -0.28], 0.064, cast)
    g.between([s * 0.921, 0.683, -0.22], [s * 0.921, 0.683, 0.207], 0.048, cast)
    g.between([s * 0.92, 0.683, 0.205], [s * 0.82, 0.401, 0.205], 0.052, cast)
  }
  for (let i = 0; i < 5; i++) {
    const color = ['#b57a4f', '#946341', '#b4875c'][i % 3]
    g.box(0, 0.486, 0.224 - 0.102 * i, 1.967, 0.053, 0.085, color)
    g.box(0, 0.55 + i * 0.097, -0.197 - i * 0.017, 1.967, 0.086, 0.046, color, 'lit', -0.164)
  }
  g.shadow(0, 0.013, 0, 3.332, 1.457)
}
function lamp(g: Rig) {
  g.pole(0, 0.292, 0, 0.31, 0.527, iron)
  g.pole(0, 1.869, 0, 0.117, 3.633, coal)
  g.piece('wedge', 0, 0.593, 0, 0.326, 0.352, 0.326, coal)
  for (const y of [0.65, 1.15, 3.37, 3.65]) g.pole(0, y, 0, 0.187, 0.063, iron)
  g.pole(0, 3.815, 0, 0.347, 0.133, coal)
  g.bean(0, 4.105, 0, 0.433, 0.638, 0.433, light, 'flat')
  g.piece('cap', 0, 4.279, 0, 0.589, 0.337, 0.589, coal)
  g.bean(0, 4.456, 0, 0.107, 0.134, 0.107, iron)
  for (const s of sides) g.between([s * 0.127, 3.814, 0], [s * 0.244, 4.313, 0], 0.024, coal)
  g.flare(0, 4.118, 0, 1.937, 1.851, '#ffbe65')
  g.flare(0, 4.118, 0, 1.937, 1.851, '#ffbe65', Math.PI / 2)
  g.pool(0, 0.029, 0, 7.665, 7.448, '#f4c172')
  g.shadow(0, 0.017, 0, 0.997, 0.924)
}
function path(g: Rig, extent: number) {
  for (const s of sides) {
    const border = g.at(3.342 * s, 0, 0)
    border.box(0, 0.129, 0, 0.19, 0.138, extent * 2, '#b2aea1')
    for (const k of sides) {
      const start = 3.671
      const length = extent - start
      const section = border.at(0.223 * s, 0, k * (start + length * 0.5))
      section.box(0, 0.73, 0, 0.043, 0.054, length, '#243831')
      section.box(0, 0.264, 0, 0.053, 0.055, length, iron)
      for (let j = 0; j < length * 3.923; j++) {
        const post = j % 8 === 0
        const z = j / 3.923 - length * 0.5
        section.box(
          0,
          0.486,
          z,
          post ? 0.066 : 0.024,
          post ? 0.886 : 0.619,
          post ? 0.067 : 0.026,
          '#274240'
        )
        if (post) section.bean(0, 0.947, z, 0.101, 0.117, 0.103, iron)
      }
      for (let j = 5.3; j < extent - 1; j += 15.558) lamp(g.at(3.047 * s, 0.13, k * j))
      for (let j = 1; j < extent / 8.926; j++) {
        if (s === 1 && j % 4 === 0) continue
        bench(g.at(2.988 * s, 0.123, j * k * 8.791, (-s * Math.PI) / 2))
      }
    }
  }
}
function map(g: Rig) {
  const board = g.at(3, 0.149, 49.262, -1.875)
  for (const s of sides) board.pole(s * 0.775, 1.332, 0, 0.068, 2.664, iron)
  board.box(0, 1.833, 0, 1.621, 1.492, 0.081, '#0c4e40')
  board.box(0, 1.641, 0, 1.461, 0.944, 0.092, '#c8d6b5')
  board.box(0.211, 1.636, 0.048, 0.889, 0.796, 0.019, '#649756')
  board.box(0.221, 1.636, 0.066, 0.838, 0.056, 0.018, light)
  board.box(0.178, 1.636, 0.068, 0.053, 0.761, 0.018, light)
  for (let j = 0; j < 5; j++) board.box(-0.475, 1.926 - j * 0.119, 0.072, 0.388, 0.043, 0.014, '#4f7471')
  board.sign(0, 2.331, 0.055, 1.426, 0.265, 'Union Square Park', '#0c4e40', light)
  board.sign(0, 2.331, -0.055, 1.426, 0.265, 'Union Square Park', '#0c4e40', light, Math.PI)
  board.sign(0, 1.641, -0.058, 1.421, 0.952, 'NYC', '#0c4e40', light, Math.PI)
}
function life(g: Rig) {
  const rand = random(3481)
  const motion: ((t: number) => void)[] = []
  for (let i = 0; i < 21; i++) {
    const dx = rand() * 4.3 - 2.15,
      offset = (i * 59.1 + 144) % 354
    const speed = 1.132 + rand() * 0.314
    const w = walker(g, 18 + i, dx, 0.136, 0, 0, true)
    motion.push((t) => {
      const at = (offset + t * speed) % 354
      w.p.rotation.y = at < 177 ? 0 : Math.PI
      w.p.position.z = at < 177 ? at - 88.5 : 265.5 - at
      w.step(t * speed)
    })
  }
  for (let i = 0; i < 14; i++) {
    const p = g.at(0, 0.124, 0, 0, true)
    const x = rand() * 3.49 - 1.745,
      z = i < 4 ? 30 + rand() * 4 : 58.57 + rand() * 4
    const a = rand() * full
    const color = i % 3 ? '#516071' : '#738188'
    p.bean(0, 0.163, 0, 0.136, 0.159, 0.264, color)
    p.bean(0, 0.225, 0.094, 0.096, 0.141, 0.103, '#315455')
    p.bean(0, 0.29, 0.112, 0.087, 0.085, 0.091, '#444c5b')
    p.box(0, 0.284, 0.167, 0.026, 0.022, 0.053, '#9a6847')
    p.box(0, 0.142, -0.146, 0.089, 0.027, 0.171, '#2c3541', 'lit', -0.27)
    for (const s of sides) {
      p.pole(s * 0.036, 0.066, 0.032, 0.009, 0.119, '#9f562c')
      p.bean(s * 0.055, 0.161, -0.032, 0.066, 0.116, 0.203, i % 2 ? '#929aaa' : '#626d75')
    }
    p.shadow(0, 0.029, 0, 0.483, 0.612)
    motion.push((t) => {
      const phi = t * 0.42 + a
      p.rotation.y = phi + Math.PI / 2
      p.position.x = x + 0.395 * Math.sin(phi)
      p.position.y = 0.131 + 0.013 * Math.abs(Math.sin(t * 7 + i))
      p.position.z = z + 0.399 * Math.cos(phi)
    })
  }
  return (t: number) => {
    for (const go of motion) go(t)
  }
}
export function unionSquare(u: CityUniforms) {
  const model = new Model(2),
    group = new T.Group()
  group.position.set(union.x, 0, union.z)
  group.rotation.y = -grid
  const g = model.root
  path(g, 91.3)
  path(g.at(0, 0, 0, Math.PI / 2), 46.5)
  map(g)
  const walk = life(g)
  const rand = random(7482)
  for (let j = 0; j < 981; j++) {
    const x = (rand() > 0.5 ? 1 : -1) * (2.187 + rand() * 5.356)
    const z = rand() * 178 - 89
    if (Math.abs(z) < 3.61) continue
    const blade = g.at(x, Math.abs(x) > 3.41 ? 0.098 : 0.128, z, rand() * full)
    const size = 0.1 + rand() * 0.239
    blade.piece(
      'leaf',
      0,
      0,
      0,
      size * 0.51,
      0.016,
      size,
      ['#7c6d34', '#a57338', '#79712a', '#aa5433'][j % 4]
    )
  }
  model.mount(group)
  return {
    group,
    update(t: number) {
      const { x, y: z } = u.focus.value
      group.visible = Math.hypot(x - union.x, z - union.z) < 684
      if (!group.visible) return
      model.materials.glow.opacity = 0.668 - 0.627 * u.sun.value
      walk(t)
      model.write()
    },
    dispose() {
      model.dispose()
      group.clear()
    },
  }
}
