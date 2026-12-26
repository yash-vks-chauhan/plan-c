import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { mapFiles } from '../src/map-files'
import { columns, bridgeLevel, pedestrianBridge } from '../src/rail-geometry'
import { curbside, roadNetwork, sidewalk, signalAt, trafficAt, type Vehicle } from '../src/traffic'
import { union } from '../src/places'
import { parkTrees } from '../src/planting'
import { platformDesign, platformMotion, lens, centered } from '../src/platform'
import {
  decodeDistricts,
  type Road,
  primaryEntrance,
  distance,
  districts,
  nearestRoad,
  roadPoint,
} from '../src/district'
import {
  arc,
  doorway,
  roofAt,
  districtLens,
  flyover,
  linkTo,
  moveEye,
  overview,
  readScene,
  streetStart,
} from '../src/explore'
import { viewport } from '../src/corridor'
import { platforms } from '../src/journey'

const bytes = Uint8Array.from(readFileSync('public/districts-v4.bin')).buffer
const atlas = decodeDistricts(bytes)
test('all entrances are local to the corresponding complex, on indexed streets with neighborhood geometry', () => {
  expect(atlas.counts).toEqual({ roads: 19298, parks: 796, buildings: 76976, trees: 65581 })
  expect(atlas.surfaces).toHaveLength(4308)
  expect(districts.length).toBe(24)
  expect(districts.flatMap((s) => s.gates)).toHaveLength(131)
  expect(districts.flatMap((s) => s.lifts)).toHaveLength(33)
  expect(new Set(districts.map((s) => s.accent)).size).toBe(24)
  for (const s of districts) {
    const local = atlas.around(s.x * 500, s.z * 500, 220)
    expect(local.flatMap((a) => a.buildings).length).toBeGreaterThan(10)
    expect(local.flatMap((a) => a.roads).length).toBeGreaterThan(2)
    expect(local.flatMap((a) => a.trees).length).toBeGreaterThan(2)
    for (const [gate, g] of s.gates.entries()) {
      expect(distance(g, s)).toBeLessThan(420)
      const near = nearestRoad(
        local.flatMap((a) => a.roads),
        g.x * 500,
        g.z * 500
      )
      expect(near).toBeDefined()
      expect(roadPoint(near!.road, near!.at)).toEqual(near!.snap)
      const start = streetStart(g, atlas)
      expect(distance(start, g)).toBeLessThan(70)
      expect(start.height).toBeLessThan(30)
      const next = moveEye(start, atlas, 60, -15)
      expect(distance(start, next)).toBeLessThan(63)
      const scene = { index: s.index, space: 'street' as const, gate }
      expect(readScene(linkTo(scene))).toEqual(scene)
    }
  }
  const union = districts[2]
  expect(union.routes).toEqual(['4', '5', '6', 'N', 'Q', 'R', 'W'])
  expect(union.gates).toHaveLength(12)
  expect(districts[15].note).toBe('Manhattan-bound only')
  expect(districts[17].lifts).toEqual([])
  expect(readScene('#now/L08/street/999')?.gate).toBe(8)
  expect(readScene('#now/L07')).toBe(null)
})
test('loading the line and the city together makes one district request and leaves the packed bytes intact', async () => {
  let requests = 0
  const cache = mapFiles(async () => {
    requests++
    return new Response(bytes)
  })
  const [a, b] = await Promise.all([cache.districts(), cache.districts()])
  expect(a).toBe(b)
  const survey = decodeDistricts(a)
  expect(survey.counts).toEqual(atlas.counts)
  expect(survey.roads.at(-1)).toEqual(atlas.roads.at(-1))
  expect(Buffer.compare(Buffer.from(bytes), Buffer.from(a))).toBe(0)
  expect(await cache.districts()).toBe(a)
  expect(requests).toBe(1)
  expect(a.byteLength).toBeLessThan(2_000_000)
})
test('a transient gateway or wrong asset cannot poison future visits', async () => {
  let requests = 0
  const cache = mapFiles(async () => {
    requests++
    if (requests === 1) return new Response('', { status: 503 })
    if (requests === 2) return new Response('<html>error</html>')
    return new Response(bytes)
  })
  await expect(cache.districts()).rejects.toThrow()
  await expect(cache.districts()).rejects.toThrow()
  expect((await cache.districts()).byteLength).toBe(bytes.byteLength)
  expect(requests).toBe(3)
})
test('truncated or malformed neighborhood data cannot be rendered as complete', () => {
  const overlong = bytes.slice(0)
  new Uint8Array(overlong).fill(
    255,
    32 + new DataView(overlong).getUint32(4, true),
    32 + new DataView(overlong).getUint32(4, true) + 3
  )
  const unreasonable = bytes.slice(0)
  new DataView(unreasonable).setUint32(28, 0xfffffff0, true)
  for (const data of [
    overlong,
    unreasonable,
    bytes.slice(2),
    bytes.slice(0, -2),
    bytes.slice(0, 25),
    bytes.slice(0, 66000),
  ])
    expect(() => decodeDistricts(data)).toThrow()
})
test('projected street coordinates round trip through flight, pan and pitch on any screen', () => {
  for (const [w, h] of [
    [330, 265],
    [1280, 720],
  ]) {
    const home = overview(w, h)
    for (const s of districts) {
      const dest = districtLens(s.index, w, h)
      const view = arc(home, dest, 1)
      const q = viewport(w, h, view, view)
      expect(q.nodes[s.index].x).toBeCloseTo(w * 0.5)
      expect(q.nodes[s.index].y).toBeCloseTo(h * 0.5)
      for (const g of s.gates) {
        const p = q.toScreen(g)
        expect(distance(g, q.toWorld(p.x, p.y))).toBeLessThan(0.00001)
      }
      expect(distance(flyover(platforms[s.index] / platforms.at(-1)!).anchor, s)).toBeLessThan(0.001)
    }
  }
})

test('all entrance models and starting sight lines fit between streets, solids and overhead piers', () => {
  for (const s of districts) {
    const chosen = s.gates[primaryEntrance(s)]
    if (s.gates.some((a) => a.entry)) expect(chosen.entry).toBe(true)
    for (const gate of s.gates) {
      const { x, z } = doorway(gate, atlas),
        cells = atlas.around(x, z, 245)
      const eye = streetStart(gate, atlas),
        dx = eye.x * 500 - x,
        dz = eye.z * 500 - z
      expect(Math.hypot(x - 500 * gate.x, z - 500 * gate.z)).toBeLessThanOrEqual(6.501)
      expect(roofAt(cells, x, z)).toBe(0)
      const gap = Math.min(
        ...columns.map((p) => {
          const t = Math.min(1, Math.max(0, ((p.x - x) * dx + (p.z - z) * dz) / (dx * dx + dz * dz)))
          return Math.hypot(p.x - x - t * dx, p.z - z - t * dz)
        })
      )
      expect(gap).toBeGreaterThanOrEqual(1)
      if (gate.street === pedestrianBridge) {
        expect(eye.height).toBeGreaterThan(bridgeLevel)
        continue
      }
      const a = gate.type === 'Station House' ? 3.16 : gate.type === 'Elevator' ? 1.32 : 2.78
      const b = gate.type === 'Station House' ? 2.71 : gate.type === 'Elevator' ? 1.42 : 1.13
      const c = Math.cos(gate.heading),
        d = Math.sin(gate.heading)
      for (const r of cells.flatMap((tile) => tile.roads)) {
        if (r.name === pedestrianBridge) continue
        const t = nearestRoad([r], x, z)?.snap
        if (!t) continue
        const u = x - t.x,
          v = z - t.z,
          l = Math.hypot(u, v)
        if (l > r.width / 2 + 6) continue
        const width = (Math.abs(c * u + d * v) * a + Math.abs(c * v - d * u) * b) / l
        expect(l - r.width / 2 - width).toBeGreaterThan(-0.5)
      }
    }
  }
})

test('signals accompany each stream and clear before the cross street turns green', () => {
  let simultaneous = 0,
    wrongPhase = 0
  for (const a of [0, Math.PI / 4, 0.98, 1.83, -1.94]) {
    const all = new Set<number>()
    for (let t = -16; t < 32; t += 0.031) {
      const state = signalAt(a, t)
      if (state !== signalAt(a + Math.PI, t) || state !== signalAt(a, t + 13)) wrongPhase++
      if (state && signalAt(a + Math.PI * 0.5, t)) simultaneous++
      all.add(state)
    }
    expect(all.size).toBe(3)
  }
  expect(wrongPhase).toBe(0)
  expect(simultaneous).toBe(0)
})

test('pedestrians turn continuously within the sidewalk at both ends of the block', () => {
  const road = {
    name: 'Street',
    width: 9,
    length: 64,
    traffic: 1,
    x: 32,
    z: 0,
    points: new Int16Array([0, 0, 128, 0]),
  } satisfies Road
  let furthest = 0
  for (let i = 0; i < 4; i++) {
    let a = sidewalk(road, 0, 0, i)
    for (let tick = 1; tick <= 6000; tick++) {
      const q = sidewalk(road, tick / 60, 0, i)
      furthest = Math.max(furthest, Math.hypot(q.x - a.x, q.z - a.z))
      if (
        Math.abs(q.z) < 5.65 ||
        Math.abs(q.z) > 6.48 ||
        q.x < 10 ||
        q.x > 54 ||
        Math.cos(q.heading - a.heading) < 0.991
      )
        throw Error('Walk cycle jumped at tick ' + tick)
      a = q
    }
  }
  expect(furthest).toBeLessThan(0.025)
})

test('street traffic follows the same lane and does not reset at adjacent block boundaries', () => {
  const road = (x: number, name = 'One Way'): Road => ({
    name,
    x: x + 47.5,
    z: 0,
    points: new Int16Array([2 * x, 0, 2 * (x + 95), 0]),
    width: 11,
    length: 95,
    traffic: 1,
  })
  const a = road(-95),
    b = road(0),
    foot = road(551, pedestrianBridge)
  const lanes = roadNetwork([a, b, foot])
  expect(lanes.has(foot)).toBe(false)
  expect(curbside(foot)).toEqual([])
  const frames = (time: number) => {
    const cars: Vehicle[] = []
    for (const r of [a, b]) trafficAt(lanes, r, time, (q) => cars.push(q))
    return cars
  }
  const seen = new Map<number, Vehicle>()
  let crossed = 0
  for (let i = 0; i < 250; i++) {
    const rows = frames(i * 0.1)
    for (const q of rows) {
      const previous = seen.get(q.paint)
      if (previous) {
        expect(q.x).toBeGreaterThan(previous.x)
        expect(q.x - previous.x).toBeLessThan(1)
        if (previous.x < 0 && q.x >= 0) {
          expect(q.scale).toBe(1)
          crossed++
        }
      }
      seen.set(q.paint, q)
    }
  }
  expect(crossed).toBeGreaterThan(1)
  expect(frames(10)).toEqual(frames(10))
  for (const q of curbside(a)) expect(Math.abs(q.z)).toBeLessThan(a.width / 2)
})

test('procedural planting leaves sight lines along the Union Square promenade', () => {
  const { x, z } = union
  const planting = parkTrees(atlas, x, z, 180)
  expect(planting.length).toBeGreaterThan(30)
  expect(planting).toEqual(parkTrees(atlas, x, z, 180))
  const onPath = planting.filter((t) => {
    const u = t.x - x,
      v = t.z - z
    return Math.abs(0.875 * u + 0.484 * v) < 3.314 && Math.abs(-0.484 * u + 0.875 * v) < 90
  })
  expect(onPath).toHaveLength(0)
})
test('each stop has a distinct platform treatment with an arrival and a departure', () => {
  const details = new Set<string>()
  for (const d of districts) {
    const design = platformDesign(d)
    details.add([design.structure, design.art, design.tile, design.trim].join('/'))
    for (const mode of ['wide', 'platform', 'trackside'] as const) {
      const eye = lens(design, mode, 0.5, centered)
      expect(Object.values(eye).every(Number.isFinite)).toBe(true)
    }
    const approached = platformMotion(d, 3)!,
      board = platformMotion(d, 10)!,
      leaving = platformMotion(d, 15)!
    expect(board.opened).toBe(1)
    expect(Math.abs(board.x)).toBe(0)
    expect(approached.opened).toBe(0)
    expect(leaving.opened).toBe(0)
    expect(approached.x * leaving.x > 0).toBe(design.end)
  }
  expect(details.size).toBe(districts.length)
})
