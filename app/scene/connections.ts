import { type Atlas, districts } from '../../src/district'
import { doorway } from '../../src/explore'
import { atTrack, timetable } from '../../src/service'
import { type Rig, iron, steel, brass, coal, light, rail, sides } from './model'

type End = { x: number; z: number; y: number }
const beam = '#22584f'
const wall = '#19524a'

// Mezzanines and access stairs use the mapped entrances and the same
// track frame as the rolling stock. All landings and sizes are illustrative.
function span(root: Rig, a: End, b: End, w: number, covered = true, name?: string) {
  const len = Math.hypot(b.x - a.x, b.z - a.z),
    angle = Math.atan2(b.z - a.z, b.x - a.x)
  const g = root.at(a.x, a.y, a.z, -angle)
  const rise = b.y - a.y,
    at = (x: number) => (rise * x) / len
  const steps = Math.ceil(Math.abs(rise) / 0.177)
  if (steps) {
    for (let i = 0; i < steps; i++) {
      const x = ((i + 0.5) * len) / steps,
        y = at(((i + 1) * len) / steps)
      g.box(x, y - 0.098, 0, len / steps + 0.003, 0.196, 2 * w, '#68747b')
      g.box(
        x - (0.5 * len) / steps + 0.033,
        y + 0.004,
        0,
        0.053,
        0.019,
        w * 2 - 0.042,
        i === 0 ? brass : '#dbddd2'
      )
    }
  } else {
    g.box(len * 0.5, -0.114, 0, len + 0.07, 0.265, 2 * w, steel)
  }
  g.between([0, -0.23, 0], [len, rise - 0.23, 0], 0.376, iron, 'lit', 'box')
  const roofY = 2.702
  if (name) {
    const front = g.at(-0.491, 2.267, 0, -Math.PI / 2)
    front.box(0, 0, 0, w * 2 + 0.811, 0.667, 0.129, iron)
    front.sign(0, 0, 0.07, w * 2 + 0.751, 0.614, name, coal, light)
    for (const s of sides) {
      front.pole(s * (w + 0.225), -0.987, 0, 0.161, 2.848, beam)
      front.bean(s * (w + 0.225), 0.634, 0, 0.441, 0.477, 0.441, '#51e896', 'flat')
      front.flare(s * (w + 0.225), 0.66, 0.218, 1.34, 1.34, '#36b99b')
      const side = g.at(1.489, 1.142, s * (w + 0.13), s > 0 ? 0 : Math.PI)
      side.box(0, 0, 0, 3.08, 0.671, 0.154, iron)
      side.sign(0, 0, 0.081, 3.037, 0.606, name, coal, light)
    }
    g.pool(0, 0.126, 0, 6.542, 5.87, '#8a9562')
  }
  const n = Math.ceil(len / 2.316)
  for (const s of sides) {
    const z = w * s
    for (const [y, size, color] of [
      [-0.15, 0.302, beam],
      [0.181, 0.249, wall],
      [1.169, 0.105, beam],
      [0.984, 0.055, rail],
    ] as const)
      g.between([0, y, z], [len, rise + y, z], size, color, 'lit', 'box')
    if (covered)
      g.between(
        [-0.24, roofY + 0.096, z],
        [len + 0.243, rise + roofY + 0.096, z],
        0.225,
        beam,
        'lit',
        'box'
      )
    for (let j = 0; j <= n; j++) {
      const x = (j * len) / n
      g.box(x, at(x) + (covered ? 1.35 : 0.63), z, 0.109, covered ? 2.938 : 1.23, 0.129, beam)
      if (j === n) continue
      for (let k = 1; k < 9; k++) {
        const u = x + (k * len) / (9 * n)
        g.box(u, at(u) + 0.673, z, 0.028, 1.05, 0.037, '#5c7772')
      }
    }
    g.between([0, 0.942, z - 0.132 * s], [len, rise + 0.942, z - 0.132 * s], 0.058, steel)
  }
  if (!covered) return
  const roof = g.at(len * 0.5, rise * 0.5 + roofY, 0)
  roof.rotation.z = Math.atan2(rise, len)
  const l = Math.hypot(len, rise)
  roof.box(0, 0.16, 0, l + 0.7, 0.192, 2 * w + 0.78, '#345257')
  roof.box(0, 0.024, 0, l + 0.91, 0.103, 2 * w + 0.96, beam)
  for (let j = 0; j < n; j++) {
    const x = ((j + 0.5) * l) / n - l * 0.5
    roof.box(x, -0.122, 0, 0.14, 0.09, 2 * w + 0.173, iron)
    if (j % 2 === 0) roof.box(x, -0.204, 0, 0.095, 0.046, 1.774, '#f4e3b9', 'flat')
  }
}

function landing(g: Rig, at: End, length: number, width: number, label: string, accent: string) {
  const room = g.at(at.x, at.y, at.z)
  room.box(0, -0.212, 0, length + 0.36, 0.472, width + 0.29, beam)
  room.box(0, 1.456, 0, length, 2.817, width, wall)
  room.box(0, 2.981, 0, length + 0.718, 0.173, width + 0.719, '#43565b')
  room.box(0, 2.851, 0, length + 0.918, 0.145, width + 0.911, steel)
  room.box(0, 2.737, 0, length + 0.44, 0.096, width + 0.42, accent, 'flat')
  for (const s of sides) {
    const face = room.at(0, 0, s * width * 0.5, s > 0 ? 0 : Math.PI)
    const n = Math.max(2, Math.floor(length / 1.357))
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.5) * length) / n - length * 0.5
      face.box(x, 1.365, 0.037, length / n - 0.157, 1.412, 0.075, iron)
      face.box(x, 1.339, 0.085, length / n - 0.247, 1.228, 0.041, j % 3 ? '#f5dbaf' : '#abcfcc', 'flat')
      face.box(x, 1.58, 0.111, length / n - 0.183, 0.046, 0.037, beam)
      face.box(x, 1.317, 0.111, 0.036, 1.271, 0.046, beam)
    }
    face.sign(0, 2.351, 0.088, Math.min(length - 0.3, 4.377), 0.491, label, coal, light)
    for (const t of sides) {
      const x = t * (length * 0.5 - 0.13)
      face.box(x, 1.16, 0.097, 0.271, 3.244, 0.22, beam)
      if (Math.abs(at.z + s * width * 0.5) > 7.63 && at.y > 6.2)
        face.box(x, -at.y * 0.5, 0, 0.38, at.y, 0.418, iron)
      else if (at.y < 6.2) {
        face.box(x, 1.718, 0.179, 0.189, 4.206, 0.266, steel)
        face.between([x, 1.928, 0.197], [x, 3.946, -1.854], 0.288, beam, 'lit', 'box')
      }
    }
  }
}

export function stationLinks(root: Rig, atlas: Atlas) {
  for (const i of [18, 19, 21, 22]) {
    const st = districts[i],
      station = atTrack('canarsie', timetable.canarsie.metres[i], 0, 47)
    const c = Math.cos(station.heading),
      s = Math.sin(station.heading)
    const g = root.at(station.x, 0, station.z, -station.heading)
    const entries = st.gates.map((gate) => {
      const pos = doorway(gate, atlas)
      return {
        x: (pos.x - station.x) * c + (pos.z - station.z) * s,
        z: (pos.z - station.z) * c - (pos.x - station.x) * s,
        y: 0.16,
      }
    })
    const at = (x: number, y: number, z: number) => ({ x, y, z })
    if (st.id === 'L28') {
      // The two dead ends of E 105 St meet above the tracks. Keep a clear
      // envelope over both running rails and take the stairs down on the island.
      const h = 7.683,
        center = at(-93, h, 1.976)
      landing(g, center, 9.617, 19.16, st.name, st.accent)
      for (const p of entries) {
        const sign = Math.sign(p.z)
        const start = at(p.x - 2.27, p.y, p.z)
        const turn = at(p.x + 4.946, 3.918, p.z)
        const top = at(turn.x, h, p.z - 6.14 * sign)
        span(g, start, turn, 1.21, true, st.name)
        span(g, turn, top, 1.21)
        span(g, top, at(top.x, h, 1.976), 1.175)
        g.box(turn.x, turn.y - 0.135, turn.z, 2.617, 0.312, 2.642, beam)
        g.box(turn.x, turn.y * 0.5, turn.z, 0.499, turn.y, 0.462, iron)
        g.box(top.x, h * 0.5, turn.z, h * 0.069, h, 0.428, iron)
      }
      span(g, at(-70, 2.435, 0), at(-81, h, 0), 1.236)
      span(g, at(-81, h, 0), at(-90, h, 0), 1.226)
      g.box(-82.61, 1.104, 0, 12.84, 2.548, 3.62, steel)
      continue
    }
    if (st.id === 'L24') {
      const hub = at(-27, 5.28, -3)
      landing(g, hub, 12.961, 9.259, st.name, st.accent)
      for (const [j, p] of entries.entries()) {
        const end =
          j === 2 ? at(p.x - 9.8, 5.28, p.z) : j === 1 ? at(-32, 5.28, -2) : at(-31.27, 5.28, -6.56)
        span(g, p, end, 1.135, true, st.name)
        if (j === 2) {
          span(g, end, at(end.x, 5.28, -5), 1.332)
          for (const z of [end.z, -25, -11]) {
            g.box(end.x, 2.539, z, 0.596, 5.074, 0.539, iron)
            g.box(end.x, 4.695, z, 3.017, 0.332, 0.509, beam)
          }
        }
      }
      span(g, at(-25, 5.28, 0), at(-13.772, 10.916, 0), 1.167, false)
      continue
    }
    const p = entries[0],
      sign = i === 19 ? -1 : 1
    const mid = at(p.x + sign * 11.43, 5.346, 0)
    landing(g, mid, 8.148, 8.667, st.name, st.accent)
    span(g, at(p.x + sign * 1.76, p.y, p.z), mid, 1.145)
    const shed = g.at(p.x + sign * 2.821, 0, p.z)
    for (const side of sides) {
      shed.box(0, 1.907, side * 1.348, 2.751, 3.65, 0.14, wall)
      for (let k = 0; k < 8; k++) {
        shed.box((k - 3.5) * 0.312, 1.837, side * 1.436, 0.087, 3.662, 0.077, beam)
      }
      shed.box(0, 3.561, side * 1.462, 2.757, 0.088, 0.051, light, 'flat')
    }
    shed.box(0, 3.777, 0, 2.819, 0.196, 3.254, beam)
    for (const k of sides) {
      const start = at(mid.x + sign * 2, 5.346, k * 6.203)
      span(g, mid, start, 1.221)
      span(g, start, at(start.x + sign * 11.538, 11.013, start.z), 1.171, false)
    }
  }
}

export function openEntrance(g: Rig, name: string, accent: string, walkway: boolean) {
  const length = walkway ? 4.643 : 2.799
  for (const side of sides) {
    const z = side * 1.331
    for (const x of [-length * 0.5, length * 0.5]) {
      g.pole(x, 1.477, z, 0.149, 2.904, beam)
      g.pole(x, 0.331, z, 0.266, 0.65, iron)
      if (x > 0) {
        g.bean(x, 3.056, z, 0.414, 0.449, 0.414, '#50eda4', 'flat')
        g.flare(x, 3.056, z, 1.19, 1.19, '#38b978')
      }
    }
    if (walkway) {
      g.box(0, 1.107, z, length, 0.086, 0.127, steel)
      for (let i = 1; i <= 16; i++) g.box(((i - 8.5) * length) / 17, 0.591, z, 0.037, 1.031, 0.052, beam)
    }
    const face = g.at(0, 2.392, z, side > 0 ? 0 : Math.PI)
    face.box(0, 0, 0, length, 0.682, 0.158, iron)
    face.sign(0, 0, 0.088, length - 0.109, 0.617, name, coal, light)
    face.box(0, 0.282, 0.1, length - 0.169, 0.025, 0.03, accent, 'flat')
    const end = g.at(length * 0.5 * side, 2.392, 0, (side * Math.PI) / 2)
    end.box(0, 0, 0, 2.789, 0.682, 0.14, iron)
    end.sign(0, 0, 0.079, 2.671, 0.604, 'L   Subway', coal, light)
  }
  g.shadow(0, 0.031, 0, 6.823, 3.99)
}
