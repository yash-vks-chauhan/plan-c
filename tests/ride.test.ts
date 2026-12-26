import { test, expect } from 'vitest'
import assert from 'node:assert/strict'
import { cases, enumerate, label, type Schedule } from '../src/engine'
import {
  carAt,
  entranceZ,
  fromListings,
  liftIds,
  planRide,
  positions,
  rise,
  sampleRide,
  viewAt,
  type Side,
} from '../src/ride'

test('both films stop at the first barrier, for every displayed schedule and local outage combination', () => {
  let examined = 0
  // Deliberately independent of checkNight, which feeds the renderer.
  function check(mode: 'planner' | 'challenge', s: Schedule, night: number, mask: number) {
    const faults = liftIds.filter((_, i) => mask & (1 << i)).map((id) => ({ id, night }))
    const unavailable = (i: number) => s[i] === night || faults.some((f) => f.id === i)
    const view = viewAt(s, night, faults)
    const possible = (!unavailable(609) && !unavailable(611)) || (!unavailable(610) && !unavailable(612))
    assert.equal(view.unknown, false)
    assert.equal(!!view.clear.length, possible)
    assert.equal(planRide(view)?.barrier === null, possible)
    for (const side of [-1, 1] as const) {
      const trip = planRide(view, side)!
      const end = sampleRide(trip, 25)
      const [first, second] = side === -1 ? [609, 611] : [610, 612]
      const expected = unavailable(first) ? first : unavailable(second) ? second : null
      assert.equal(trip.barrier, expected)
      assert.equal(end.blocked, !!expected)
      assert.equal(end.finished, true)
      assert.equal(end.floor, expected === first ? 0 : expected ? 1 : 2)
    }
    if (mode === 'challenge') assert.ok(night === 5 || night === 6)
    examined++
  }
  for (const mode of ['challenge', 'planner'] as const) {
    for (const { s } of enumerate(mode)) {
      for (const night of cases[mode].nights) {
        for (let mask = 0; mask < 16; mask++) check(mode, s, night, mask)
      }
    }
  }
  expect(examined).toEqual(16 * (8 * 2 + 1260 * 3))
})

test('unknown data cannot imply a free journey and each exit uses its actual listed assets', () => {
  expect(planRide(fromListings(null))).toBeNull()
  expect(viewAt({ 609: 6 }, 5, [{ night: 6, id: 610 }])).toEqual(fromListings([]))
  expect(planRide(fromListings(['EL609']))?.side).toBe(1)
  expect(planRide(fromListings(['EL609', 'EL612']))?.barrier).toBe(612)
  expect(planRide(fromListings(['EL611', 'EL611', 'EL618']))?.side).toBe(1)
  for (const mask of [1, 2, 3, 6, 15]) {
    const ids = liftIds.filter((_, i) => mask & (1 << i))
    expect(fromListings(ids.map(label)).down).toEqual(ids)
  }
})

test('at 100 Hz on each route, the cabin carries the chair, landing doors interlock and motion is reversible', () => {
  const view = fromListings([])
  for (const side of [-1, 1] as Side[]) {
    const trip = planRide(view, side)!
    const poses = Array.from({ length: trip.duration * 100 + 1 }, (_, i) => sampleRide(trip, i / 100))
    for (let i = 0; i < poses.length; i++) {
      const t = i / 100
      const q = poses[i]
      assert.ok(Number.isFinite(q.travel + q.yaw + q.z + q.y + q.x))
      if (i > 0) {
        const prev = poses[i - 1]
        assert.ok(q.y >= prev.y)
        assert.ok(Math.hypot(q.x - prev.x, q.y - prev.y, q.z - prev.z) < 0.04)
        assert.ok(Math.abs(q.yaw - prev.yaw) < 0.05)
        assert.ok(Math.abs(q.travel - prev.travel) < 0.04)
      }
      for (const id of trip.lifts) {
        const car = carAt(id, trip, t)!
        const site = positions[id]
        assert.ok(car.up >= 0 && car.up <= 1)
        assert.ok(!car.bottom || car.up === 0)
        assert.ok(!car.top || car.up === 1)
        if (car.up > 0 && car.up < 1) {
          assert.equal(q.cabin, id)
          assert.equal(q.x, site.x)
          assert.ok(Math.abs(q.z - entranceZ) < 1e-6)
          assert.ok(Math.abs(q.y - (site.floor + car.up) * rise) < 1e-6)
        }
        // Check both crossings of the threshold, including the front casters.
        if (Math.abs(q.x - site.x) < 0.002 && Math.abs(q.z - entranceZ - 1.045) < 0.65) {
          assert.equal(q.floor, site.floor + car.up)
          assert.equal(Math.max(car.top, car.bottom), 1)
        }
      }
    }
    for (let i = poses.length - 1; i >= 0; i -= 7) assert.deepEqual(sampleRide(trip, i / 100), poses[i])
    expect(sampleRide(trip, -2)).toEqual(poses[0])
    expect(sampleRide(trip, 99)).toEqual(poses.at(-1))
  }
})
test('a disabled or unreachable cabin never moves, even when the playhead jumps past its endpoint', () => {
  const both = planRide(fromListings(['EL609', 'EL610']))!
  expect(both.bothDown).toBe(true)
  expect(both.duration).toBe(6)
  expect(carAt(609, both, 7)).toBeNull()
  expect(carAt(611, both, 16)).toBeNull()
  const upper = planRide(fromListings(['EL612']), 1)!
  expect(upper.duration).toBe(14)
  expect(carAt(612, upper, 16)).toBeNull()
  expect(sampleRide(upper, 15).label).toMatch(/EL612/)
})
