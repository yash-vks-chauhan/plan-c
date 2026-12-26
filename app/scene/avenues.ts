import * as T from 'three'
import { type Atlas, districts, roadPoint, type Road } from '../../src/district'
import { doorway, roofAt, streetStart } from '../../src/explore'
import { columns, landingLevel } from '../../src/rail-geometry'
import { Model, coal, iron, mint, brass, rail, sides, steel, light, type Rig } from './model'
import { walker } from './people'
import { interiors } from './displays'
import { localFronts, corner, baysPerBlock } from './storefronts'
import { isStreet, sidewalk } from '../../src/traffic'
import { underground, type Passage } from './passage'
import { openEntrance, stationLinks } from './connections'
import { landing } from '../../src/stairs'

// Map props live at metre scale. A small number of articulated actors move
// along centerline geometry in the visible neighborhood, never in the feed.
function entranceLight(g: Rig, x: number, z: number, enter: boolean) {
  g.pole(x, 1.33, z, 0.104, 2.66, '#165142')
  g.pole(x, 2.558, z, 0.23, 0.18, iron)
  g.pole(x, 2.449, z, 0.145, 0.12, brass)
  g.bean(x, 2.8, z, 0.47, 0.5, 0.47, enter ? mint : '#ff765b', 'flat')
  g.flare(x, 2.8, z, 1.43, 1.43, enter ? '#1dcc99' : '#d34c36')
}
function headhouse(g: Rig, type: string, name: string, enter: boolean, accent: string) {
  const booth = type === 'Station House'
  if (type === 'Elevator' || booth) {
    const w = booth ? 6.31 : 2.63,
      d = booth ? 5.42 : 2.83
    g.box(0, 1.73, 0, w, 3.46, d, booth ? '#824439' : '#335c70')
    g.box(0, 0.243, 0, w + 0.15, 0.49, d + 0.15, iron)
    g.box(0, 3.99, 0, w + 0.86, 0.26, d + 0.86, iron)
    g.box(0, 3.78, 0, w + 0.76, 0.18, d + 0.76, accent, 'flat')
    g.box(0, 3.52, 0, w + 0.54, 0.48, d + 0.54, coal)
    g.box(0, 4.152, 0, w + 0.24, 0.109, d + 0.24, steel)
    for (const s of sides) {
      const face = g.at(0, 0, (s * d) / 2, s === 1 ? 0 : Math.PI)
      face.box(0, 1.378, 0.096, booth ? 4.31 : 2.03, 2.75, 0.18, coal)
      for (const k of sides) {
        const n = booth ? 1.031 : 0.458
        face.box(k * n, 1.32, 0.21, n * 1.9, 2.59, 0.09, steel)
        face.box(k * n, 1.45, 0.27, n * 1.715, 2.02, 0.04, booth ? '#ffe3b3' : '#9ee9ee', 'flat')
        face.box(k * n, 1.15, 0.299, n * 1.8, 0.125, 0.05, iron)
        face.box(k * n * 0.44, 1.26, 0.32, 0.056, 0.61, 0.078, iron)
        face.box(k * n, 2.372, 0.295, n * 1.8, 0.053, 0.056, light, 'flat')
        if (booth) {
          face.box(k * 2.38, 1.53, 0.13, 0.16, 3.02, 0.24, '#b88763')
          face.box(k * 2.93, 1.96, 0.14, 0.13, 0.67, 0.13, light, 'flat')
          face.flare(k * 2.93, 1.96, 0.248, 1.21, 1.66, '#ffba69')
        }
      }
      face.sign(0, 3.187, 0.291, w - 0.17, 0.832, booth ? name : 'Elevator')
      face.box(0, 2.735, 0.51, w - 0.44, 0.096, 1.05, iron)
      face.box(0, 2.66, 0.76, w - 0.77, 0.04, 0.09, light, 'flat')
      face.pool(0, 0.082, 0.89, w + 1.4, 5.1, '#de904d')
      const side = g.at((s * w) / 2, 0, 0, (s * Math.PI) / 2)
      side.sign(0, 3.187, 0.291, d - 0.22, 0.832, booth ? name : 'Elevator')
      side.box(0, 1.79, 0.087, d * 0.814, 1.44, 0.15, iron)
      for (let i = 0; i < 4; i++) {
        side.box(
          (i - 1.5) * d * 0.2,
          1.79,
          0.184,
          d * 0.173,
          1.23,
          0.063,
          booth ? '#b9d9e1' : '#587886',
          'flat'
        )
      }
      side.box(0, 1.86, 0.219, d * 0.78, 0.055, 0.088, iron)
      side.box(0, 0.92, 0.12, d * 0.85, 0.125, 0.4, steel)
      if (booth) entranceLight(face, 2.96, 0.84, enter)
    }
    g.shadow(0, 0.073, 0, w + 4, d + 4)
    return
  }
  g.box(2.608, 0.037, 0, 0.249, 0.084, 2.254, iron)
  g.box(2.639, 0.083, 0, 0.158, 0.024, 2.143, brass)
  for (const s of sides) {
    const edge = g.at(0, 0, s * 1.12, s > 0 ? 0 : Math.PI)
    edge.box(0, 0.21, 0, 5.49, 0.36, 0.14, '#0b4439')
    edge.box(0, 1.24, 0, 5.55, 0.1, 0.144, '#428064')
    edge.box(0, 0.45, 0, 5.42, 0.097, 0.092, '#296650')
    edge.box(0, 0.9, 0, 5.48, 0.49, 0.087, '#0b332f')
    for (let i = 0; i < 22; i++) {
      const k = i % 7 === 0
      edge.box(
        (i - 10.5) * 0.25,
        0.68,
        0,
        k ? 0.109 : 0.045,
        1.16,
        k ? 0.155 : 0.054,
        k ? '#26715a' : '#165142'
      )
    }
    edge.box(0, 0.821, 0.11, 4.82, 0.739, 0.132, iron)
    edge.sign(0, 0.82, 0.187, 4.79, 0.675, name, coal, light)
    edge.box(0, 1.118, 0.198, 4.77, 0.028, 0.018, accent, 'flat')
    entranceLight(g, 2.64, s * 1.14, enter)
  }
  g.box(-2.7, 0.63, 0, 0.145, 1.24, 2.35, '#195442')
  g.sign(-2.79, 0.813, 0, 2.22, 0.54, 'L   Subway', coal, light, -Math.PI / 2)
  g.box(2.64, 2.314, 0, 0.084, 0.64, 2.41, coal)
  for (const s of sides)
    g.sign(
      2.64 + s * 0.051,
      2.314,
      0,
      2.42,
      0.61,
      enter ? 'L   Subway' : 'Exit only',
      coal,
      light,
      (s * Math.PI) / 2
    )
  g.pool(3.86, 0.091, 0, 2.34, 3.561, enter ? '#286547' : '#ba6034')
  for (const s of sides) g.shadow(0, 0.042, s * 1.34, 7, 0.619)
}
function marker(g: Rig, street: string) {
  g.pole(0, 1.86, 0, 0.088, 3.72, steel)
  g.pole(0, 0.42, 0, 0.147, 0.84, iron)
  g.pole(0, 3.696, 0, 0.12, 0.21, rail)
  const w = Math.min(2.78, 0.93 + 0.109 * street.length)
  g.box(0.16, 3.411, 0, w + 0.066, 0.493, 0.065, '#cddcdc', 'flat')
  for (const s of sides)
    g.sign(0.16, 3.411, s * 0.044, w, 0.443, street, '#09563d', '#f9fff0', s < 0 ? Math.PI : 0)
  g.box(0.15, 2.82, 0, 0.51, 0.476, 0.093, rail)
  g.box(0.15, 2.82, 0.054, 0.46, 0.426, 0.054, '#643331')
  g.box(0.15, 2.82, 0.09, 0.34, 0.064, 0.035, light, 'flat')
  g.shadow(0, 0.061, 0, 0.81, 0.94)
}
function lamp(g: Rig) {
  g.pole(0, 3, 0, 0.157, 6, steel)
  g.pole(0, 0.51, 0, 0.3, 1.02, iron)
  g.box(0, 5.9, -1.15, 0.139, 0.12, 2.42, steel)
  g.box(0, 5.92, -2.26, 0.46, 0.2, 0.8, iron)
  g.box(0, 5.79, -2.26, 0.39, 0.11, 0.72, '#ffe6ab', 'flat')
  g.flare(0, 5.66, -2.26, 2.25, 1.66, '#ffad57')
  g.pool(0, 0.15, -2.29, 7.1, 7.24, '#a56429')
}
type Spill = { x: number; z: number; radius: number; intensity: number }
export function avenues(atlas: Atlas, spill: T.Vector4[], openings: T.Vector4[]) {
  const model = new Model(4),
    stations = new Model(),
    group = new T.Group()
  const doors: { x: number; z: number; r: number }[] = []
  const entrances: Spill[] = []
  const stairways: Passage[] = []
  group.scale.setScalar(0.002)
  stationLinks(stations.root, atlas)
  for (const st of districts) {
    for (const gate of st.gates) {
      const { x, z } = doorway(gate, atlas)
      doors.push({
        x,
        z,
        r: gate.type === 'Station House' ? 4.4 : gate.type === 'Elevator' ? 2.4 : 3.25,
      })
      const g = stations.root.at(x, 0.149 + landingLevel(gate.street), z, -gate.heading)
      if (gate.type === 'Station House' || gate.type === 'Elevator') {
        headhouse(g, gate.type, st.name, gate.entry, st.accent)
      } else if (st.type === 'Subway' && gate.type === 'Stair') {
        const plan = landing(gate, x, z, atlas)
        g.rotation.y = -plan.a
        headhouse(g, gate.type, st.name, gate.entry, st.accent)
        stairways.push({ x, z, ...plan, seed: st.index * 17 + gate.number })
      } else if (st.id === 'L25' || st.id === 'L27') {
        const house = g.at(0, 0, 0)
        house.scale.set(0.854, 0.936, 0.681)
        headhouse(house, 'Station House', st.name, gate.entry, st.accent)
      } else if (st.id !== 'L24' && st.id !== 'L28') {
        openEntrance(g, st.name, st.accent, gate.type === 'Walkway' || !!landingLevel(gate.street))
      }
      if (!landingLevel(gate.street)) {
        const house = gate.type === 'Station House' || st.id === 'L25' || st.id === 'L27'
        const stair = !house && gate.type !== 'Elevator'
        const dx = stair ? 2.34 : 0
        entrances.push({
          x: x + dx * Math.cos(-g.rotation.y),
          z: z + dx * Math.sin(-g.rotation.y),
          radius: house ? 7.25 : 5.87,
          intensity: house ? 1.22 : stair ? -0.711 : -0.94,
        })
      }
      if (gate.number === 1 || gate.type === 'Station House' || gate.number % 3 === 0) {
        const offset = gate.type === 'Station House' ? 4.49 : 3.68
        marker(g.at(-offset, 0.019, 0.78), gate.street)
      }
    }
  }
  const furnitureClearance = [...doors, ...columns.map(({ x, z }) => ({ x, z, r: 1.14 }))]
  const displays = interiors(group, baysPerBlock)
  const retail = localFronts(model.root, atlas, displays)
  const stairs = underground(model.root, openings, stairways)
  const actors = Array.from({ length: 32 }, (_, i) => {
    const pole = model.root.at(0, 0, 0)
    lamp(pole)
    const light = model.root.at(0, 0, 0)
    const signal = corner(light)
    const people = Array.from({ length: i < 3 ? 4 : i < 7 ? 2 : i < 21 ? 1 : 0 }, (_, j) =>
      walker(model.root, i + 1 + j * 27 + j * j, 0, 0, 0, 0, true, i < 2)
    )
    return { pole, people, light, signal }
  })
  const sky = new T.HemisphereLight('#c2d6fe', '#6980ae', 1.18)
  const lampSun = new T.DirectionalLight('#ffe7b5', 1.33)
  lampSun.position.set(-10, 16, 6)
  group.add(sky, lampSun)
  model.mount(group)
  stations.mount(group, true)
  let x = Infinity,
    z = Infinity,
    roads: Road[] = []
  let lamps: Spill[] = []
  let lx = Infinity,
    lz = Infinity
  function move(cx: number, cz: number, time: number, day: number) {
    const refresh = Math.hypot(x - cx, z - cz) > 55
    if (refresh) {
      x = cx
      z = cz
      lamps = [...retail(x, z), ...entrances.filter((a) => Math.hypot(a.x - x, a.z - z) < 117)]
      const key = (r: Road) => Math.hypot(r.x - cx, r.z - cz) - Math.min(r.length * 0.36, 55)
      roads = atlas
        .around(x, z, 510)
        .flatMap((c) => c.roads)
        .filter((r) => isStreet(r) && r.length > 41 && r.width >= 6.5)
        .sort((a, b) => key(a) - key(b))
        .slice(0, actors.length)
      // Keep an open sight line at station entrances. Slide lights along
      // their original curb, skipping the fixture when no gap remains.
      const local = atlas.around(cx, cz, 265)
      const fixed = furnitureClearance.filter(
        (p) => Math.abs(p.x - cx) < 315 && Math.abs(p.z - cz) < 315
      )
      // Reserve the initial views even when the props were placed on
      // the previous, overhead frame of a district-to-street transition.
      const shots = districts
        .flatMap((s) => s.gates)
        .filter((g) => Math.hypot(cx - g.x * 500, cz - g.z * 500) < 112)
        .map((g) => {
          const camera = streetStart(g, atlas),
            door = doorway(g, atlas)
          const x = camera.x * 500,
            z = camera.z * 500
          return { x, z, u: door.x - x, v: door.z - z }
        })
      const sightline = (x: number, z: number) =>
        shots.some(({ x: a, z: b, u, v }) => {
          const f = ((x - a) * u + (z - b) * v) / Math.max(0.01, u * u + v * v)
          return (
            Math.hypot(x - a, z - b) < 3.45 ||
            (f > 0 && f < 1 && Math.hypot(x - a - u * f, z - b - v * f) < 1.82)
          )
        })
      function place(item: Rig, road: Road, side: number, at: number, signal: boolean) {
        const offset = (road.width * 0.5 + 0.59) * side
        for (const n of [0, 1, -1, 2, -2, 3]) {
          const p = roadPoint(road, at + n * 1.678)
          const x = p.x - offset * Math.sin(p.angle),
            z = p.z + offset * Math.cos(p.angle)
          if (
            Math.hypot(x - cx, z - cz) < 3.27 ||
            sightline(x, z) ||
            roofAt(local, x, z) ||
            fixed.some((a) => Math.abs(a.x - x) < 5 && Math.hypot(x - a.x, z - a.z) < a.r)
          )
            continue
          item.position.set(x, signal ? 0.144 : 0.13, z)
          item.rotation.y = -p.angle + (side === -1 ? Math.PI : 0)
          fixed.push({ x, z, r: 3.61 })
          if (!signal)
            lamps.push({
              x: x + 2.26 * side * Math.sin(p.angle),
              z: z - 2.26 * side * Math.cos(p.angle),
              radius: 9.76,
              intensity: 1.08,
            })
          return
        }
        item.visible = false
      }
      for (const [i, a] of actors.entries()) {
        const v = roads[i]
        a.pole.visible = a.light.visible = !!v
        for (const { p } of a.people) p.visible = !!v
        if (!v) continue
        const side = i % 2 === 0 ? 1 : -1
        place(a.pole, v, side, v.length * 0.27, false)
        place(a.light, v, side, side < 0 ? 8.69 : v.length - 8.69, true)
      }
    }
    if (refresh || Math.hypot(lx - cx, lz - cz) > 5) {
      lx = cx
      lz = cz
      const distance = (a: Spill) => (a.x - cx) ** 2 + (a.z - cz) ** 2
      lamps.sort((a, b) => distance(a) - distance(b))
      for (let i = 0; i < spill.length; i++) {
        const a = lamps[i]
        if (a) spill[i].set(a.x, a.z, 1 / (a.radius * a.radius), a.intensity)
        else spill[i].set(0, 0, 0, 0)
      }
    }
    sky.intensity = 1.19 + day * 0.76
    lampSun.intensity = 1.5 + day * 0.78
    model.materials.glow.opacity = 0.57 - 0.46 * day
    stations.materials.glow.opacity = model.materials.glow.opacity
    for (let i = 0; i < roads.length; i++) {
      const road = roads[i]
      const { people, signal } = actors[i]
      signal(time)
      for (let j = 0; j < people.length; j++) {
        const { p, step } = people[j]
        const q = sidewalk(road, time, i, j)
        p.position.set(q.x, 0.15, q.z)
        p.rotation.y = q.heading
        step(q.distance)
      }
    }
    displays.move(time, day)
    stairs(cx, cz, time)
    model.write(refresh)
  }
  return {
    group,
    move,
    dispose() {
      displays.dispose()
      stations.dispose()
      model.dispose()
      group.clear()
    },
  }
}
