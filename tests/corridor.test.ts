import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { stops, line, extent, initialView, byStop, where, stopIndex } from '../src/corridor'
import { trainMotion } from '../src/train'

test('all 24 station locations sit on the chosen route and fit both wide and tall views', () => {
  expect(stops).toHaveLength(24)
  expect(stops[1].name).toBe('6 Av')
  expect(stopIndex('L02S')).toBe(1)
  for (const stop of stops) expect(line).toContainEqual({ x: stop.x, z: stop.z })
  for (const [w, h] of [
    [310, 310],
    [375, 270],
    [1050, 605],
    [1550, 740],
  ]) {
    const camera = extent(w, h, initialView, 1)
    for (const p of camera.nodes) expect(p.x > 0 && p.x < w && p.y > 0 && p.y < h).toBe(true)
    for (const i of [0, 1, 10, 23]) {
      const view = extent(w, h, { ...initialView, zoom: 4 }, i)
      expect(view.nodes[i].x).toBeCloseTo(w / 2)
      expect(view.nodes[i].y).toBeCloseTo(h / 2)
    }
  }
})
test('shared stops retain every vehicle and its direction without assigning a coordinate between stops', () => {
  const vehicle = { trip: 'test1', reportedAt: 1000, stop: 'L05N', status: 'toward' as const }
  const groups = byStop([vehicle, { ...vehicle, trip: 'test2', stop: 'L05S', status: 'stopped' }])
  expect(groups[3]).toHaveLength(2)
  expect(where(groups[3][0])).toBe('Heading to 3 Av')
  expect(where(groups[3][1])).toBe('Stopped at 3 Av')
})
test('city layers are complete and fit the declared coordinate bounds', () => {
  const data = readFileSync('public/city-v1.bin')
  expect(data.toString('utf8', 0, 4)).toBe('PC01')
  // The western edge includes Liberty Island. Bounds match the clipping box in scripts/corridor.py.
  let westernmost = Infinity
  let pos = 4
  function number() {
    const result = data.readInt16LE(pos)
    pos += 2
    return result
  }
  for (const minimum of [3, 10000, 1000]) {
    const count = number()
    expect(count).toBeGreaterThanOrEqual(minimum)
    let valid = true
    for (let i = 0; i < count; i++) {
      const n = number(),
        height = number()
      if (n < 3 || n > 16000 || height < 0 || height > 600) valid = false
      for (let j = 0; j < n; j++) {
        const x = number(),
          z = number()
        westernmost = Math.min(westernmost, x)
        if (x < -9740 || x > 8280 || z < -10100 || z > 11800) valid = false
      }
    }
    expect(valid).toBe(true)
  }
  expect(westernmost).toBeLessThan(-8470)
  expect(pos).toEqual(data.length)
})
test('real-time station motion obeys the selected arrival and never opens a moving train', () => {
  const at = 1_800_000_000_000
  expect(trainMotion(2, null, null, at)).toBeNull()
  expect(trainMotion(2, null, { at, west: true }, at - 7800)).toBeNull()
  expect(trainMotion(2, null, { at, west: true }, at + 12200)).toBeNull()
  for (const west of [true, false]) {
    const pose = (dt: number) => trainMotion(2, null, { at, west }, at + dt)!
    expect(Math.sign(pose(-2100).x)).toBe(west ? -1 : 1)
    expect(Math.sign(pose(8500).x)).toBe(west ? 1 : -1)
    expect(Math.abs(pose(0).x)).toBe(0)
    expect(pose(0).opened).toBe(0)
    expect(pose(1000).opened).toBe(1)
    expect(pose(6250).opened).toBe(0)
    for (let j = -6000; j <= 11000; j += 40) {
      const car = pose(j)
      if (car.opened > 0) expect(Math.abs(car.x)).toBe(0)
      expect(car.opened).toBeGreaterThanOrEqual(0)
      expect(car.opened).toBeLessThanOrEqual(1)
    }
  }
  expect(trainMotion(25, 0, null, at)?.opened).toBe(1)
  expect(trainMotion(1, 20, null, at)).toBeNull()
})
