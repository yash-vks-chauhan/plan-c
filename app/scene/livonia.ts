import * as T from 'three'
import { accessTest, linkDeck, liftRide, type Trial } from '../../src/livonia'
import { atTrack, timetable } from '../../src/service'
import {
  Model,
  iron,
  light,
  rail,
  coal,
  steel,
  sides,
  brass,
  mint,
  red,
  rightAngle,
  type Rig,
} from './model'

const teal = '#106463',
  trim = '#648a94',
  shade = '#315664',
  pane = '#72bac2'
const { x, z, platform, walk, street } = linkDeck

function shaft(root: Rig, base: number, id: string) {
  const top = walk + 3.656,
    h = top - base
  const mid = (base + top) / 2
  root.box(0, mid, 0, 3.395, h, 3.23, pane, 'glass')
  root.box(1.646, mid, 0, 0.176, h, 3.25, shade)
  for (const side of sides) {
    const edge = root.at(0, 0, side * 1.617)
    for (const d of sides) {
      edge.box(d * 1.633, mid, 0, 0.201, h, 0.219, teal)
      edge.box(d * 1.647, mid, 0, 0.224, h, 0.102, trim)
      edge.box(d * 1.076, mid, 0, 0.052, h, 0.086, steel)
    }
    edge.box(0, mid, 0, 0.12, h, 0.134, trim)
    // Car guide rails and glazing clips sit behind the face mullions.
    edge.box(0.351, mid, -side * 0.19, 0.124, h, 0.117, rail)
    for (let y = base + 0.156; y < top; y += 1.349) {
      edge.box(0, y, 0, 3.32, 0.061, 0.133, iron)
      edge.box(0, y + 0.037, 0, 3.36, 0.068, 0.061, steel)
      root.box(-1.662, y, 0, 0.095, 0.064, 3.223, steel)
    }
    root.box(-1.674, mid, side * 1.072, 0.097, h, 0.085, rail)
    root.box(1.39, mid, side * 0.76, 0.153, h, 0.174, iron)
  }
  // Street lift has three landings. The second tower ends at platform
  // level. There is no street shaft beneath that side of the overpass.
  for (const y of base === street ? [street, platform, walk] : [platform, walk]) {
    root.box(0, y - 0.114, 0, 3.714, 0.241, 3.652, iron)
    root.box(0, y - 0.021, 0, 3.679, 0.119, 3.59, teal)
    const door = root.at(1.757, y, 0, rightAngle)
    door.box(0, 1.302, 0, 2.217, 2.604, 0.27, iron)
    for (const side of sides) {
      door.box(side * 0.463, 1.213, 0.156, 0.913, 2.389, 0.077, steel)
      door.box(side * 0.479, 1.666, 0.214, 0.526, 0.906, 0.052, pane)
    }
    door.box(0, 2.678, 0.179, 2.364, 0.085, 0.188, light, 'flat')
    door.sign(0, 2.987, 0.078, 2.383, 0.557, id)
    root.box(-1.713, y + 2.923, 0, 0.167, 0.673, 3.656, teal)
    root.box(-1.811, y + 2.661, 0, 0.03, 0.084, 3.648, light, 'flat')
  }
  root.box(0, top, 0, 3.916, 0.435, 3.956, steel)
  root.box(0, top + 0.248, 0, 4.04, 0.129, 4.063, iron)
  for (let i = 0; i < 9; i++) root.box((i - 4) * 0.423, top + 0.332, 0, 0.058, 0.058, 4.04, rail)
  root.sign(-1.802, walk + 2.991, 0, 3.196, 0.791, id, coal, light, -rightAngle)
  root.sign(-1.802, platform + 2.991, 0, 3.196, 0.791, 'Elevator', coal, light, -rightAngle)
  if (base === street) {
    root.sign(-1.802, street + 2.991, 0, 3.196, 0.791, 'Elevator', coal, light, -rightAngle)
    root.shadow(0, street + 0.023, 0, 6.3, 5.98)
  }
}

function passage(root: Rig) {
  const hub = root.at(x, 0, 0)
  shaft(hub.at(0, 0, z), street, 'EL771')
  shaft(hub.at(0, 0, -z), platform, 'EL772')
  const span = z * 2 - 3.404
  hub.box(0, walk - 0.279, 0, 3.991, 0.53, span, iron)
  hub.box(0, walk + 0.019, 0, 3.83, 0.105, span, '#acb6b8')
  hub.box(0, walk + 3.104, 0, 4.171, 0.142, span, shade)
  for (let i = 0; i < 11; i++) hub.box((i - 5) * 0.384, walk + 3.204, 0, 0.061, 0.082, span, trim)
  for (const side of sides) {
    const g = hub.at(side * 1.905, walk, 0)
    g.box(0, 1.556, 0, 0.059, 2.991, span, pane, 'glass')
    for (const v of [-0.291, 0.072, 1.113, 2.926, 3.189]) {
      g.box(0, v, 0, 0.157, v < 0.01 ? 0.392 : 0.127, span, teal)
      g.box(side * 0.081, v + 0.038, 0, 0.064, 0.05, span, rail)
    }
    for (let i = 0; i <= 8; i++) {
      const p = span * (i / 8 - 0.5)
      g.box(0, 1.52, p, 0.154, 3.041, 0.115, teal)
      if (i === 8) continue
      if (i % 2 === 0) g.box(0, 2.756, p + 0.626, 0.171, 0.062, 0.977, light, 'flat')
      g.box(0.02, 0.538, p + 0.613, 0.14, 0.831, 1.193, shade)
      if (i % 2 === 0) {
        const h = 2.411
        g.between([0, 0.027, p], [0, 3.002, p + h], 0.131, trim, 'lit', 'box')
      }
    }
  }
  for (const s of sides)
    hub.sign(s * 2.033, walk + 0.597, 0, 4.416, 0.784, 'Livonia Av', coal, light, rightAngle * s)
}

function car(g: Rig) {
  const cabin = g.at(0, 0, 0, 0, true)
  cabin.box(0, 1.139, 0, 2.707, 2.267, 2.624, shade)
  cabin.box(0, 1.457, 0, 2.762, 1.332, 2.681, '#d7aa79', 'flat')
  for (const s of sides) {
    cabin.box(-1.412, 1.323, s * 0.738, 0.061, 2.36, 0.102, steel)
    cabin.box(-1.405, 1.219, 0, 0.091, 0.086, 2.692, iron)
    cabin.box(s * 1.232, 1.193, 0, 0.163, 2.394, 2.809, teal)
  }
  cabin.box(0, 2.342, 0, 2.94, 0.159, 2.909, iron)
  cabin.box(0, 0.043, 0, 2.94, 0.158, 2.909, iron)
  return cabin
}

// The three path colours are reserved for the hypothetical view. Signals
// travel across the physical bridge. A failed segment cannot light the next.
function trace(g: Rig) {
  const a = car(g.at(0, 0, z)),
    b = car(g.at(0, 0, -z))
  const overlay = g.at(-2.174, 0, 0, 0, true)
  const bar = (side: number, lo: number) => {
    const span = walk - lo + 1.372
    const beam = overlay.box(0.04, lo + span * 0.5, side * z, 0.145, span, 0.193, mint, 'flat')
    const badge = overlay.at(-0.027, walk + 3.177, side * z, -rightAngle)
    badge.box(0, 0, 0, 4.332, 1.543, 0.193, coal)
    const stripe = badge.box(0, -0.741, 0.136, 4.307, 0.097, 0.057, mint, 'flat')
    badge.sign(0, 0.035, 0.111, 4.29, 1.27, side === 1 ? 'EL771' : 'EL772')
    const marker = badge.at(0, -1.655, 0.126)
    const icon = marker.piece('ring', 0, 0, 0, 1.021, 1.021, 1.021, mint, 'flat')
    const cross = sides.map((s) =>
      marker.box(0, 0, 0.07, 1.131, 0.174, 0.173, red, 'flat', 0, 0, s * 0.769)
    )
    return (open: boolean, reachable: boolean) => {
      const color = open ? (reachable ? mint : '#88989d') : red
      for (const p of [beam, stripe, icon]) p.c.set(color)
      for (const line of cross) line.on = !open
      icon.on = open
    }
  }
  const left = bar(1, street),
    right = bar(-1, platform)
  const corridor = overlay.box(0, walk + 1.312, 0, 0.191, 0.147, 2 * z, mint, 'flat')
  const pulse = overlay.at(-0.165, walk + 1.309, 0)
  pulse.bean(0, 0, 0, 0.499, 0.499, 0.499, light, 'flat')
  pulse.piece('ring', 0, 0, 0, 0.769, 0.769, 0.769, brass, 'flat', 0, -rightAngle)
  pulse.flare(0, 0, 0, 2.43, 2.43, brass, -rightAngle)
  return (clock: number, trial: Trial | undefined) => {
    overlay.visible = !!trial
    const { a: lower, b: upper, crossing } = liftRide(clock, trial ?? 'Open')
    a.position.y = lower
    b.position.y = upper
    if (!trial) return
    const { street, other } = accessTest(trial)
    left(street, street)
    right(trial !== 'EL772', other)
    corridor.c.set(street ? mint : steel)
    pulse.visible = street
    pulse.position.z = crossing !== null ? z - 2 * z * crossing : clock % 22 <= 6.49 ? z : -z
    pulse.position.y = crossing !== null ? walk + 1.31 : 1.31 + (clock % 22 <= 6.49 ? lower : upper)
    if (clock % 22 > 15.09) pulse.visible = false
  }
}

export function livoniaAccess() {
  const kit = new Model(3),
    prop = new Model(1)
  const group = new T.Group()
  const q = atTrack('canarsie', timetable.canarsie.metres[20], 0, 47)
  group.position.set(q.x, q.y, q.z)
  group.rotation.y = -q.heading
  passage(kit.root)
  const set = trace(prop.root.at(x, 0, 0))
  kit.mount(group, true)
  prop.mount(group)
  return {
    group,
    update(t: number, trial?: Trial) {
      set(t, trial)
      prop.write()
    },
    dispose() {
      kit.dispose()
      prop.dispose()
      group.clear()
    },
  }
}
