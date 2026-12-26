import { test, expect } from 'vitest'
import assert from 'node:assert/strict'
import { PbfWriter } from 'pbf'
import { parseArrivals, type Call, type Vehicle } from '../src/arrivals'
import { stops } from '../src/corridor'
import { carriage, itinerary, mileage, onLine, platforms, previewRun } from '../src/journey'

const now = 1800000000000
function example(idx = 23): Vehicle {
  const calls: Call[] = []
  const sign = idx === 0 ? 1 : -1,
    id = sign > 0 ? 'S' : 'N'
  for (let i = idx; i !== 1 + sign; i += sign) {
    const at = now + 10000 + calls.length * 90000
    calls.push({ stop: stops[i].id + id, at, leave: at + 30000 })
  }
  return {
    trip: 'rain',
    stop: calls[0].stop,
    status: 'approaching',
    reportedAt: now - 7000,
    calls,
    prediction: { stop: sign === 1 ? 'L02S' : 'L02N', at: calls.at(-1)!.at, type: 'arrival' },
  }
}
test('arc length reaches each real station in southbound order', () => {
  expect(mileage).toHaveLength(399)
  expect(mileage.every((d, i) => (i === 0 ? d === 0 : d > mileage[i - 1]))).toBe(true)
  expect(platforms).toHaveLength(24)
  for (let i = 0; i < 24; i++) {
    const point = onLine(platforms[i])
    expect(point.x).toBeCloseTo(stops[i].x, 9)
    expect(point.z).toBeCloseTo(stops[i].z, 9)
    if (i > 0) expect(platforms[i]).toBeGreaterThan(platforms[i - 1])
  }
})
test('one prediction time scale preserves every stop and dwell on both approaches', () => {
  for (const idx of [0, 2, 3, 4, 5, 6, 7, 9, 20, 23]) {
    const plan = itinerary(example(idx), now)!
    expect(plan?.path[0].index).toBe(idx)
    const origin = plan.path[0].at,
      total = plan.eta.at - origin
    expect(plan.seconds * plan.factor).toBeCloseTo(total / 1000)
    for (const call of plan.path) {
      const pct = (call.at - origin) / total
      const sample = previewRun(plan, pct)
      expect(sample.shown).toBe(call.index)
      expect(sample.stopped).toBe(true)
      for (const t of [call.at, (call.at + call.leave) / 2, call.leave]) {
        expect(previewRun(plan, (t - origin) / total).distance).toBeCloseTo(platforms[call.index], 9)
      }
    }
    expect(previewRun(plan, -0.2).at).toBe(origin)
    expect(previewRun(plan, 1.1).at).toBe(plan.eta.at)
    expect(previewRun(plan, 1).shown).toBe(1)
    let last = previewRun(plan, 0)
    for (let i = 0; i <= 1500; i++) {
      const q = previewRun(plan, i / 1500)
      assert.ok((q.distance - last.distance) * plan.sign >= -1e-9)
      let next = carriage(q, 0, 0.222)
      for (let j = 1; j <= 4; j++) {
        const car = carriage(q, j, 0.222)
        assert.ok(Number.isFinite(car.heading + car.x + car.z))
        assert.ok(car.span > 0 && car.span < 0.222001)
        assert.ok(Math.hypot(next.a.x - car.b.x, next.a.z - car.b.z) < 1e-9)
        next = car
      }
      last = q
    }
  }
})
test('never infer a forecast from a report, mismatched direction, expired report, or impossible sequence', () => {
  const v = example(5),
    calls = v.calls!,
    p = v.prediction!
  const broken: Partial<Vehicle>[] = [
    { calls: undefined },
    { calls: [] },
    { calls: calls.slice(-1) },
    { calls: calls.slice(0, -1) },
    { prediction: undefined },
    { prediction: { ...p, at: p.at + 1 } },
    { prediction: { ...p, type: 'departure' } },
    { stop: 'L06S' },
    { stop: 'L00N' },
    { reportedAt: now - 120001 },
    { calls: calls.slice().reverse() },
    { calls: [calls[0], ...calls] },
    { calls: [{ ...calls[0], leave: calls[1].at }, ...calls.slice(1)] },
    { calls: [{ ...calls[0], stop: 'L08S' }, ...calls.slice(1)] },
    { calls: [{ ...calls[0], stop: 'L00N' }, ...calls.slice(1)] },
  ]
  for (const edit of broken) expect(itinerary({ ...v, ...edit }, now)).toBeNull()
  expect(itinerary(v, p.at)).toBeNull()
})
test('the realtime reader ties a forecast to one vehicle and one TripUpdate with real stop times', () => {
  const q = new PbfWriter(),
    stamp = now / 1000
  const descriptor = (_: number, w: PbfWriter) => {
    w.writeStringField(1, 'rain')
    w.writeStringField(5, 'L')
  }
  q.writeMessage(
    1,
    (_, w) => {
      w.writeStringField(1, '2.0')
      w.writeVarintField(3, stamp)
    },
    0
  )
  q.writeMessage(
    2,
    (_, w) => {
      w.writeStringField(1, 'run')
      w.writeMessage(
        3,
        (_, r) => {
          r.writeMessage(1, descriptor, 0)
          for (const [i, stop] of ['L08N', 'L06N', 'L05N', 'L03N', 'L02N', 'L01N'].entries()) {
            r.writeMessage(
              2,
              (s, h) => {
                h.writeStringField(4, s)
                if (i === 2) h.writeVarintField(5, 1)
                h.writeMessage(2, (n, t) => t.writeVarintField(2, n), stamp + 10 + i * 90)
                h.writeMessage(3, (n, t) => t.writeVarintField(2, n), stamp + 40 + i * 90)
              },
              stop
            )
          }
        },
        0
      )
    },
    0
  )
  q.writeMessage(
    2,
    (_, w) => {
      w.writeStringField(1, 'vehicle')
      w.writeMessage(
        4,
        (_, r) => {
          r.writeMessage(1, descriptor, 0)
          r.writeStringField(7, 'L08N')
          r.writeVarintField(4, 1)
          r.writeVarintField(3, 1)
          r.writeVarintField(5, stamp - 4)
        },
        0
      )
    },
    0
  )
  const live = parseArrivals(q.finish(), now)
  expect(live.trains).toHaveLength(1)
  expect(live.vehicles[0].calls?.map((q) => q.stop)).toEqual(['L08N', 'L06N', 'L03N', 'L02N'])
  const path = itinerary(live.vehicles[0], now)
  expect(path?.path.map((q) => q.index)).toEqual([5, 4, 2, 1])
  expect(path?.eta.at).toBe(now + 370000)
})
