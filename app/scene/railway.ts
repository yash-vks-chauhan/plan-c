import * as T from 'three'
import { clamp, stops } from '../../src/corridor'
import {
  islandAt as whole,
  type Elevated,
  atTrack,
  timetable,
  along,
  sceneTime,
  scheduledFleet,
  type ScheduledTrain,
} from '../../src/service'
import { bridgePose, railwaySpans } from '../../src/crossings'
import { convoy, type RailPose } from './convoy'
import { truckSpacing } from '../../src/railcars'
import { boarding } from './boarding'
import { cabin } from './cabin'
import type { RailSource } from '../../src/soundscape'
import type { Aboard } from '../../src/window'
import { Model, rail, iron, light, coal, brass, steel, sides, random, type Rig } from './model'
import type { CityUniforms } from './blocks'
import { walker } from './people'
import { districts } from '../../src/district'

import { coachFrame, elevated, nearest, gauge, pierOffset, trackSegments } from '../../src/rail-geometry'
function pier(g: Rig, h: number, w: number, color: string) {
  g.box(0, -1.28, 0, 1.154, 0.528, w * 2 + 0.396, color)
  if (h < 3.06) return
  for (const s of sides) {
    const z = s * pierOffset(w)
    g.box(0, -h * 0.5, z, 0.548, h - 1.12, 0.526, color)
    for (const u of sides) g.box(0, -h * 0.5, z + u * 0.258, 0.72, h - 1.088, 0.093, color)
    g.box(0, -h + 0.513, z, 0.981, 0.804, 1.12, '#707984')
    g.box(0, -h + 1.143, z, 0.804, 0.557, 0.788, iron)
    g.between([0, -3.756, z], [0, -1.439, z - s * 2.096], 0.422, color, 'lit', 'box')
    g.box(0, -1.647, z, 0.816, 0.331, 0.924, color)
  }
}
function track(root: Rig, key: Elevated) {
  const color = key === 'queens' ? '#39756a' : key === 'livonia' ? '#495e68' : '#506575'
  for (const { k, d, len, q, w, width, support } of trackSegments(key)) {
    const g = root.at(q.x, q.y, q.z, -q.heading)
    g.rotation.order = 'YXZ'
    g.rotation.z = q.pitch
    g.box(0, -0.678, 0, len + 0.197, 0.716, width * 2, '#333c46')
    for (const s of sides) {
      g.box(0, -0.476, s * width, len + 0.419, 1.315, 0.264, color)
      g.box(0, 0.18, s * width, len + 0.367, 0.136, 0.366, rail)
      g.box(0, -1.017, s * width, len + 0.44, 0.129, 0.451, color)
      // Concave rail gauge through the platform fan. Sample both ends
      // to keep the steel continuous on curves and along the ramp.
      for (const t of sides) {
        const off = s * w + 0.716 * t
        const a = atTrack(key, d - len / 2, gauge(key, d - len / 2) * s + 0.716 * t)
        const b = atTrack(key, d + len / 2, gauge(key, d + len / 2) * s + 0.716 * t)
        root.between([a.x, a.y + 0.007, a.z], [b.x, b.y + 0.007, b.z], 0.152, rail, 'lit', 'box')
        if (k % 2 === 0) g.box(0, -0.367, off, len, 0.122, 0.273, iron)
      }
      g.box(0, 0.04, s * (w + 1.452), len + 0.224, 0.186, 0.148, '#853f25')
      for (let i = 0; i < 10; i++)
        g.box((i / 10 - 0.464) * len, -0.198, s * w, 0.267, 0.27, 3.059, '#574638')
      if (k % 3 === 0 && k % 12 !== 0) {
        g.pole(0, 0.682, s * width, 0.089, 1.131, color)
        g.box(0, 1.331, s * width, 0.502, 0.291, 0.452, coal)
        g.box(0, 1.367, s * width, 0.528, 0.112, 0.471, k % 5 === 0 ? '#ff4934' : '#70f3ca', 'flat')
      }
      if (k % 2 === 0) {
        for (let a = 0; a < 5; a++) {
          const x = (a * 0.2 - 0.5) * len
          g.between(
            [x, -1.141, s * (width + 0.152)],
            [x + len * 0.2, -0.047, s * (width + 0.152)],
            0.109,
            '#809198',
            'lit',
            'box'
          )
          g.between(
            [x, -0.047, s * (width + 0.152)],
            [x + len * 0.2, -1.141, s * (width + 0.152)],
            0.091,
            '#77818a',
            'lit',
            'box'
          )
        }
      }
    }
    if (support) pier(g, q.y, width, color)
  }
}
function station(root: Rig, key: Elevated, i: number) {
  const { badge, color } = elevated[key],
    d = timetable[key].metres[i],
    q = atTrack(key, d, 0, 47)
  const hub = root.at(q.x, q.y, q.z, -q.heading)
  const title =
    key === 'canarsie'
      ? stops[i].name
      : key === 'livonia'
        ? ['Rockaway Av', 'Junius St', 'Pennsylvania Av'][i]
        : ['33 St', 'Queensboro Plaza', 'Court Sq'][i]
  const middle = whole(key, i),
    w = middle ? 6.634 : 4.59
  const rand = random(i * 4222 + 11),
    accent = key === 'canarsie' ? districts[i].accent : color
  const length = key === 'canarsie' ? 154 : key === 'queens' ? 178 : 171
  if (key === 'canarsie' && i === 23) {
    // Model open space below the terminal roof, over both tracks.
    const shed = hub.at(-61.58, 0, 0)
    shed.box(0, 7.632, 0, 30.843, 0.338, 17.581, '#465460')
    for (const side of sides) {
      shed.box(0, 7.481, side * 8.7, 31.01, 0.464, 0.196, steel)
      shed.box(0, 7.581, side * 8.801, 30.838, 0.087, 0.068, accent, 'flat')
      for (let j = 0; j <= 5; j++) {
        const x = (j - 2.5) * 5.781
        shed.box(x, 3.107, side * 8.374, 0.294, 8.109, 0.419, '#36615a')
        shed.box(x, 6.855, side * 4.217, 0.352, 0.409, 8.639, '#3d575d')
        shed.box(x, 6.599, side * 4.21, 0.131, 0.103, 4.958, light, 'flat')
        shed.between([x, 4.864, side * 8.36], [x, 6.752, side * 6.79], 0.126, rail)
      }
    }
    for (let j = -16; j <= 16; j++) shed.box(0, 7.835, j * 0.527, 30.72, 0.083, 0.094, rail)
  }
  for (const sign of middle ? [0] : sides) {
    const s = sign < 0 ? -1 : 1
    const platform = hub.at(0, 0.049, sign * 5.988, s === 1 ? 0 : Math.PI)
    platform.box(0, 0.612, 0, length, 1.074, w, steel)
    platform.box(0, 1.146, 0, length, 0.158, w, '#9da2a6')
    for (const u of middle ? sides : [-1]) {
      platform.box(0, 1.23, u * (w * 0.5 - 0.292), length, 0.042, 0.564, brass)
      platform.box(0, 0.961, u * (w * 0.5 + 0.026), length, 0.168, 0.066, coal)
    }
    const a = middle ? 0 : 1.124
    platform.box(0, 4.906, 0, 82.582, 0.281, w + 0.385, '#414f59')
    platform.box(0, 5.243, 0, 81.163, 0.424, w - 0.184, '#44696d')
    for (let j = 0; j < 15; j++) {
      platform.box(0, 5.494, ((j - 7) * w) / 15, 81.883, 0.093, 0.081, '#77949e')
    }
    for (const u of sides) {
      platform.box(0, 4.813, u * (w * 0.5 + 0.151), 82.659, 0.42, 0.168, '#364f59')
      platform.box(0, 4.916, u * (w * 0.5 + 0.257), 82.664, 0.087, 0.042, accent, 'flat')
    }
    for (let k = -9; k <= 9; k++) {
      const x = k * 7.854
      if (Math.abs(k) <= 5) {
        platform.box(x, 2.985, a, 0.228, 3.616, 0.296, '#1b454d')
        platform.box(x, 4.626, 0, 0.179, 0.328, w, '#214b53')
        if (k !== 5) platform.box(x + 3.886, 4.507, -1.341, 5.631, 0.085, 0.11, light, 'flat')
        for (const u of sides)
          platform.between(
            [x, 3.675, a],
            [x, 4.587, u * (w * 0.5 - 0.13)],
            0.159,
            '#17394c',
            'lit',
            'box'
          )
      } else {
        platform.pole(x, 3.51, a, 0.128, 4.722, steel)
        platform.box(x, 5.682, a - 0.59, 0.147, 0.101, 1.343, rail)
        platform.box(x, 5.59, a - 1.271, 0.537, 0.204, 1.217, light, 'flat')
        platform.flare(x, 5.526, a - 1.27, 3, 2, '#ffb56e')
      }
      if (!middle) {
        platform.box(x, 1.659, 2.225, 7.866, 0.831, 0.142, '#384754')
        for (let j = 0; j < 15; j++)
          platform.box(x + (j - 7) * 0.513, 2.455, 2.225, 0.064, 0.951, 0.051, steel)
        platform.box(x, 2.156, 2.225, 7.866, 0.121, 0.144, rail)
        platform.box(x, 2.929, 2.225, 7.866, 0.122, 0.17, '#91a5b0')
        platform.pole(x, 2.24, 2.225, 0.134, 2.024, iron)
      }
      if (!middle && Math.abs(k) % 3 === 1 && Math.abs(k) > 3) {
        for (const facing of sides) {
          const a = facing === 1 ? 0 : Math.PI
          platform.sign(
            x,
            2.384,
            2.225 + facing * 0.096,
            4.59,
            0.876,
            badge + '   ' + title,
            coal,
            light,
            a
          )
        }
      }
      if (Math.abs(k) % 3 === 1) {
        const screen = platform.at(x + 1.683, 3.592, a - 0.253)
        screen.box(0, 0, 0, 4.067, 0.817, 0.149, coal)
        for (const q of sides) {
          const angle = q === 1 ? 0 : Math.PI
          screen.sign(0, 0, 0.092 * q, 3.929, 0.713, badge + '   ' + title, coal, light, angle)
          screen.box(0, 0.359, 0.11 * q, 3.937, 0.034, 0.024, accent, 'flat')
        }
      }
    }
    // Chamfered platform ends, access ladders, striping and station benches.
    for (const end of sides) {
      const stop = platform.at(
        end * (length * 0.5 - 0.296),
        1.271,
        0,
        end > 0 ? -Math.PI / 2 : Math.PI / 2
      )
      for (const p of sides) {
        stop.pole(p * (w * 0.5 - 0.438), 0.577, 0, 0.089, 1.162, steel)
        stop.box(0, 0.806 + p * 0.29, 0, w - 0.86, 0.08, 0.118, '#dc9934')
      }
      stop.sign(0, 0.696, 0, w * 0.61, 0.475, 'NO EXIT', coal, light)
      for (let j = 0; j < 5; j++) stop.box(0, -0.271 - j * 0.227, -0.213, 1.112, 0.071, 0.442, rail)
    }
    for (let j = 0; j < length / 3.7; j++)
      platform.box((j + 0.47) * 3.7 - length * 0.5, 1.23, 0, 0.041, 0.016, w - 0.72, steel)
    for (const n of [-28, -13, 13, 28]) {
      if (key === 'canarsie' && i === 20 && n * s === 13) continue
      const bench = platform.at(n, 1.24, a + 0.138)
      for (const p of sides) bench.box(p * 0.848, 0.221, 0, 0.146, 0.429, 0.34, iron)
      for (let j = 0; j < 3; j++) bench.box(0, 0.465, j * 0.185 - 0.213, 2.913, 0.113, 0.166, '#b77a49')
      bench.box(0, 0.683, 0.143, 2.956, 0.52, 0.123, '#aa6739')
    }
    for (let n = 0; n < 16; n++) {
      // Keep the edge strip free for the articulated passengers.
      let x = (rand() - 0.5) * (length - 16)
      if (key === 'canarsie' && i === 20 && Math.abs(x * s - 11.78) < 2.23) x -= 5.716 * s
      if (Math.abs(x - 47.2) < 2.18) x -= 4.433
      const z = (rand() - 0.5) * (middle ? 1.933 : 0.968)
      const person = walker(platform, i * 18 + n, x, 1.258, z, Math.PI + rand() * 1.464 - 0.732)
      if (middle && n % 2 === 0) person.p.rotation.y += Math.PI
    }
    // Lift towers identify access at the station. The official access
    // records live in StopInfo. These shells are illustrative geometry.
    if (key === 'canarsie' && i !== 20 && districts[i].lifts.length) {
      const x = 47.2
      const z = middle ? 0 : 1.14
      platform.box(x, (4.34 - q.y) * 0.5, z, 3.299, q.y + 4.415, 2.697, '#42606d')
      for (const right of sides) {
        platform.box(x + right * 1.483, (4.36 - q.y) * 0.5, z + 1.368, 0.114, q.y + 4.31, 0.125, rail)
        for (let k = 0; k < 3; k++) {
          const y = 2.809 - 4.309 * k
          platform.box(x + right * 0.706, y, z + 1.384, 1.319, 3.667, 0.103, '#36586d')
          platform.box(x + right * 0.706, y + 0.097, z + 1.456, 1.214, 3.171, 0.039, '#79b5bf', 'glass')
          platform.box(x + right * 0.706, y + 1.831, z + 1.476, 1.451, 0.067, 0.031, rail)
        }
      }
      platform.sign(x, 3.915, z + 1.477, 2.866, 0.62, 'Elevator', coal, light)
      platform.box(x, 4.592, z, 3.798, 0.409, 3.191, iron)
      platform.box(x, 4.337, z, 3.781, 0.111, 3.194, accent, 'flat')
      platform.box(x, 2.476, z - 1.375, 1.916, 2.516, 0.109, steel)
      platform.box(x, 2.476, z - 1.451, 0.077, 2.528, 0.056, coal)
      platform.sign(x, 4.01, z - 1.406, 2.992, 0.484, 'Elevator', coal, light, Math.PI)
    }
  }
}
function elevatedRoute(key: Elevated) {
  const group = new T.Group()
  const kit = new Model(4)
  track(kit.root, key)
  for (const i of elevated[key].stops) station(kit.root, key, i)
  kit.mount(group, true)
  const actors = boarding(key)
  group.add(actors.group)
  return {
    group,
    update(t: number, d: number, simulate: boolean) {
      actors.group.visible = simulate
      if (simulate) actors.update(t, d)
    },
    dispose() {
      actors.dispose()
      kit.dispose()
      group.clear()
    },
  }
}
function trainOnDeck(key: Elevated, train: ScheduledTrain, d: number): RailPose {
  return coachFrame(key, train.sign, d, truckSpacing(train.route))
}
// Bound the active rolling stock by the visible stretch of track. Reuse
// a train when the next service of its type enters that section.
export function railway(u: CityUniforms) {
  const group = new T.Group()
  const tracks = new Map<Elevated, ReturnType<typeof elevatedRoute>>()
  const pool = new Map<string, ReturnType<typeof convoy>[]>()
  const tripCount = new Map<string, number>()
  const sources: RailSource[] = []
  let inside: Aboard | undefined
  let coach: ReturnType<typeof cabin> | undefined
  function place(v: ScheduledTrain, where: (d: number) => RailPose, open: boolean, island = false) {
    const key = v.route
    let cars = pool.get(key)
    if (!cars) {
      cars = []
      pool.set(key, cars)
    }
    const idx = tripCount.get(key) ?? 0
    if (!cars[idx]) {
      cars[idx] = convoy(key, open)
      group.add(cars[idx].group)
    }
    tripCount.set(key, idx + 1)
    cars[idx].group.visible = true
    const car = inside?.train.run === v.run ? inside.car : -1
    cars[idx].update(v, where, island, car)
    sources.push({ train: v, cars: cars[idx].centers })
  }
  function update(clock: number, placeID: string, aboard?: Aboard) {
    if (inside?.train.route !== aboard?.train.route) {
      if (coach) {
        group.remove(coach.group)
        coach.dispose()
        coach = undefined
      }
      if (aboard) {
        coach = cabin(aboard.train.route)
        group.add(coach.group)
      }
    }
    inside = aboard
    if (inside) coach?.update(inside)
    // Line-level stop reports and forecast journeys have their own
    // markers. A timetable train must never masquerade as a live report.
    const simulate = placeID.length > 0
    const seconds = simulate ? sceneTime(placeID, clock) : 0
    const { x, y: z } = u.focus.value,
      radius = clamp(u.radius.value + 311, 780, 1640)
    sources.length = 0
    tripCount.clear()
    for (const route of pool.values()) for (const set of route) set.group.visible = false
    for (const key of ['canarsie', 'livonia', 'queens'] as const) {
      const line = elevated[key]
      const d = along(key, { x, z }),
        near = atTrack(key, clamp(d, line.from, line.to))
      const close = Math.hypot(near.x - x, near.z - z) < radius
      let track = tracks.get(key)
      if (!track && close) {
        track = elevatedRoute(key)
        group.add(track.group)
        tracks.set(key, track)
      }
      if (track) track.group.visible = close
      if (!close) continue
      track?.update(seconds, d, simulate)
      if (!simulate) continue
      for (const v of scheduledFleet(key, seconds)) {
        if (v.d < line.from - 82 || v.d > line.to + 82 || Math.abs(v.d - d) > radius + 111) continue
        place(v, (s) => trainOnDeck(key, v, s), true, whole(key, nearest(key, v.d)))
      }
    }
    if (!simulate) return
    for (const key of ['williamsburg', 'north', 'south'] as const) {
      const {
        offset,
        deck: { center: p, half: leg },
      } = railwaySpans[key]
      if (Math.hypot(x - p.x, z - p.z) > radius + leg) continue
      for (const v of scheduledFleet(key, seconds)) {
        if (Math.abs(v.d - offset) > leg + 91) continue
        place(v, (s) => bridgePose(key, v, s), false)
      }
    }
  }
  return {
    group,
    sources,
    update,
    dispose() {
      for (const track of tracks.values()) track.dispose()
      for (const fleet of pool.values()) for (const set of fleet) set.dispose()
      coach?.dispose()
      pool.clear()
      tracks.clear()
      group.clear()
    },
  }
}
