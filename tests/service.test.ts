import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import route from '../data/corridor.json'
import { decodeDistricts, districts } from '../src/district'
import { roofAt } from '../src/explore'
import { platforms } from '../src/journey'
import { gauge, coachFrame, elevated, trackSegments } from '../src/rail-geometry'
import {
  sample,
  departure,
  progress,
  timetable,
  scheduled,
  scheduledFleet,
  serviceTime,
  clockLabel,
  sceneTime,
  serviceLabel,
  atTrack,
  timeAt,
  trackPoint,
  type Elevated,
  type Section,
} from '../src/service'
import { carsIn, carLength, truckSpacing } from '../src/railcars'

const sampleSizes: Record<Section, number> = {
  canarsie: 58,
  livonia: 20,
  queens: 45,
  broadway: 45,
  heights: 23,
  williamsburg: 43,
  north: 37,
  south: 41,
}

test('the weekday sample, map, destination signs and L stations come from one service snapshot', () => {
  expect(sample.version).toBe(route.version)
  expect([sample.service, sample.start, sample.end]).toEqual(['Weekday', 28800, 32400])
  expect(timetable.canarsie.metres).toEqual(platforms.map((v) => v * 500))
  expect(timetable.canarsie.stops).toEqual(districts.map((d) => d.id))
  expect(Object.keys(timetable).sort()).toEqual(Object.keys(sampleSizes).sort())
  for (const section of Object.keys(sampleSizes) as Section[]) {
    const { runs, metres, names, stops } = timetable[section]
    expect(runs.length).toBe(sampleSizes[section])
    expect(names.length).toBe(metres.length)
    expect(stops.length).toBe(metres.length)
    expect(metres.every((d, i) => Number.isFinite(d) && (i === 0 || d > metres[i - 1]))).toBe(true)
    expect(runs.every((r) => r.headsign.trim().length > 0 && r.section === section)).toBe(true)
    expect(new Set(runs.map((r) => r.sign))).toEqual(new Set([-1, 1]))
    expect(
      runs.every(
        (r) =>
          r.calls.length >= 2 &&
          r.calls.every(([i, at, leave], n) => {
            const last = r.calls[n - 1]
            return !!names[i] && leave >= at && (!last || (at > last[2] && (i - last[0]) * r.sign > 0))
          })
      )
    ).toBe(true)
  }
})
test('all arrivals stay pinned and the doors never open while a car is between platforms', () => {
  let samples = 0
  for (const { runs } of Object.values(timetable))
    for (const run of runs) {
      const stops = timetable[run.section].metres
      const first = run.calls[0][1],
        end = departure(run.calls, run.calls.length - 1)
      if (scheduled(run, first - 0.01) || scheduled(run, end + 0.01))
        throw Error('phantom train outside its calls')
      for (const [n, [i, at]] of run.calls.entries()) {
        const arrive = scheduled(run, at)
        if (!arrive?.stopped || arrive.from !== i || arrive.d !== stops[i] || arrive.doors !== 0)
          throw Error('arrival ' + run.route + ' ' + run.headsign + ' ' + at)
        const leave = departure(run.calls, n)
        if (leave - at > 6 && scheduled(run, (at + leave) / 2)?.doors !== 1) throw Error('missing dwell')
        const next = run.calls[n + 1]
        if (!next) continue
        let previous = stops[i]
        for (let j = 1; j < 13; j++) {
          const car = scheduled(run, leave + ((next[1] - leave) * j) / 13)!
          if (
            car.from !== i ||
            car.stopped ||
            car.doors !== 0 ||
            (car.d - previous) * run.sign <= 0 ||
            (stops[next[0]] - car.d) * run.sign <= 0
          )
            throw Error('motion ' + run.section + ' ' + at)
          previous = car.d
          samples++
        }
      }
    }
  expect(samples).toBeGreaterThan(11000)
  expect(progress(0, 61)).toBe(0)
  expect(progress(1, 61)).toBe(1)
  expect(progress(0.02, 61)).toBeLessThan(0.02)
  expect(progress(0.5, 61)).toBeCloseTo(0.5)
})
test('two levels of service meet in the opening Livonia shot on a shared clock', () => {
  const start = sceneTime('livonia', 0),
    t = sceneTime('livonia', 6)
  expect(clockLabel(start)).toBe('08:43:27')
  expect(sceneTime('L26', 6)).toBe(t)
  expect(serviceTime(sample.end)).toBe(sample.start)
  expect(serviceTime(sample.start - 1)).toBe(sample.end - 1)
  expect(sceneTime('livonia', 3606)).toBeCloseTo(t)
  const l = scheduledFleet('canarsie', t).find((s) => s.stopped && s.from === 20)!
  expect(l.doors).toBe(1)
  expect(serviceLabel(l)).toBe('L · At Livonia Av')
  const three = scheduledFleet('livonia', t).find((s) => s.sign === -1)!
  expect(three.route).toBe('3')
  expect(three.stopped).toBe(false)
  const a = atTrack(l.section, l.d),
    b = atTrack(three.section, three.d)
  // The crossing is on the platform span, away from the station marker.
  expect(Math.abs((b.x - a.x) * Math.sin(a.heading) - (b.z - a.z) * Math.cos(a.heading))).toBeLessThan(1)
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(74)
  expect(b.y - a.y).toBeGreaterThan(9)
  expect(timeAt(three.run, three.d)).toBeCloseTo(t, 3)
  expect(timeAt(three.run, -1)).toBeNull()
})
test('station tracks remain tangent and level at every car, including both model boundaries', () => {
  for (const key of Object.keys(elevated) as Elevated[]) {
    const line = elevated[key],
      trainLength = carLength(line.badge) * carsIn(line.badge)
    expect(trackSegments(key).every((seg) => Number.isFinite(seg.q.heading) && seg.len <= 12.43)).toBe(
      true
    )
    for (const index of line.stops) {
      const d = timetable[key].metres[index],
        p = trackPoint(key, d),
        center = atTrack(key, d, 0, 47)
      expect(center.x).toBeCloseTo(p.x)
      expect(center.z).toBeCloseTo(p.z)
      expect(d - trainLength / 2).toBeGreaterThan(line.from)
      expect(d + trainLength / 2).toBeLessThan(line.to)
      for (const sign of [-1, 1]) {
        for (let k = 0; k < carsIn(line.badge); k++) {
          const at = d + (k + 0.5) * carLength(line.badge) - trainLength / 2
          const body = coachFrame(key, sign, at, truckSpacing(line.badge))
          expect(body.hidden).toBe(false)
          expect(body.y).toBeCloseTo(center.y, 4)
          expect(body.roll).toBeCloseTo(0, 4)
          const lateral =
            (body.z - p.z) * Math.cos(center.heading) - (body.x - p.x) * Math.sin(center.heading)
          expect(lateral).toBeCloseTo(gauge(key, d) * sign, 3)
        }
      }
    }
  }
})
test('the rendered train envelope is clear of solids on both tracks in every mapped surface section', () => {
  const atlas = decodeDistricts(Uint8Array.from(readFileSync('public/districts-v4.bin')).buffer)
  const strikes: string[] = []
  for (const key of Object.keys(elevated) as Elevated[]) {
    const line = elevated[key]
    let cells: ReturnType<typeof atlas.around> = []
    for (let i = 0; i < line.to - line.from; i++) {
      const d = line.from + i,
        q = atTrack(key, d)
      if (i % 160 === 0) cells = atlas.around(q.x, q.z, 480)
      for (const sign of [-1, 1])
        for (const side of [-1.654, 0, 1.654]) {
          const w = sign * gauge(key, d) + side
          if (roofAt(cells, q.x - Math.sin(q.heading) * w, q.z + Math.cos(q.heading) * w) > q.y - 0.3)
            strikes.push(key + ' at ' + d + ' m')
        }
    }
  }
  expect(strikes).toEqual([])
})
