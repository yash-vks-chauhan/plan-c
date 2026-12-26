import { test, expect } from 'vitest'
import {
  boardingCalls,
  boardingClock,
  exchange,
  carCenter,
  carWidth,
  doorCenters,
  shellLength,
  windowCar,
  windowDoor,
  truckSpacing,
} from '../src/railcars'
import {
  sample,
  scheduled,
  timetable,
  atTrack,
  islandAt,
  sceneTime,
  type Elevated,
} from '../src/service'
import { gauge, elevated, coachFrame } from '../src/rail-geometry'
import { chapters, trainSection, windowShot, subject, nextTrain } from '../src/director'
import { bridgePose } from '../src/crossings'

test('the visible passenger exchanges use actual dwells and a clear sill', () => {
  let count = 0
  for (const line of Object.keys(elevated) as Elevated[])
    for (const stop of elevated[line].stops)
      for (const sign of [-1, 1]) {
        const calls = boardingCalls(line, stop, sign)
        for (const { run, at, leave } of calls) {
          if (at < sample.start || at >= sample.end) continue
          const { side } = boardingClock(calls, at)
          expect(boardingClock(calls, at - 0.001).side).toBe(-side)
          expect(boardingClock(calls, leave).side).toBe(side)
          count++
          for (const age of [2.13, 3, 4, 5, 6, 7, 8.07]) {
            const train = scheduled(run, at + age)!
            if (!train.stopped || train.from !== stop || train.sign !== sign || train.doors < 0.999)
              throw Error('Passengers crossed before a full stop and open doors')
          }
        }
      }
  expect(count).toBe(300)
  for (let i = 0; i < 4; i++) {
    let last = 0,
      lastIn = 4
    for (let n = 0; n <= 1000; n++) {
      const q = exchange(n * 0.01, i, true),
        b = exchange(n * 0.01, i, false)
      if (n > 0 && q.active && b.active && Math.hypot(q.x + b.x, q.z - b.z) < 0.68)
        throw Error('Two people occupied the same landing')
      if ((q.travel >= 0 && q.travel + 1e-6 < last) || b.travel > lastIn + 1e-6)
        throw Error('Passenger reversed')
      for (const v of [q, b])
        if (v.z > 0.02 && v.z < 0.6 && v.x > 0.144) throw Error('Passenger clipped frame')
      if (q.travel >= 0) last = q.travel
      lastIn = b.travel
    }
    expect(exchange(0, i, true).active).toBe(false)
    expect(exchange(10, i, false).active).toBe(false)
  }
})

test('a passenger door lines up with the correct side of each stop on both running tracks', () => {
  for (const key of Object.keys(elevated) as Elevated[]) {
    const route = elevated[key].badge
    const center = carCenter(route, windowCar(route)),
      door = doorCenters(route)[windowDoor(route)]
    expect(Math.abs(door) + 0.8).toBeLessThan(shellLength(route) / 2)
    for (const i of elevated[key].stops)
      for (const sign of [-1, 1]) {
        const d = timetable[key].metres[i]
        const island = islandAt(key, i)
        const p = atTrack(key, d, sign * gauge(key, d))
        const pose = coachFrame(key, sign, d + center * sign, truckSpacing(route))
        const left = sign * (island ? -1 : 1)
        const expected = atTrack(
          key,
          d + sign * (door + center),
          sign * gauge(key, d) + left * carWidth(route) * 0.5
        )
        const dx = door * Math.cos(pose.yaw) - poseSide(island, route) * Math.sin(-pose.yaw)
        const dz = -door * Math.sin(pose.yaw) + poseSide(island, route) * Math.cos(pose.yaw)
        expect(Math.hypot(pose.x + dx - expected.x, pose.z + dz - expected.z)).toBeLessThan(0.014)
        expect(Math.abs(p.y - expected.y)).toBeLessThan(0.023)
      }
  }
})
function poseSide(island: boolean, route: string) {
  return (island ? -1 : 1) * carWidth(route) * 0.5
}

test('each passenger camera stays inside the correct car at every approach bookmark', () => {
  for (const p of chapters) {
    if (!trainSection(p.id)) {
      expect(windowShot(p, 0, 1)).toBeNull()
      continue
    }
    const seen = new Set()
    let time = 0
    for (;;) {
      const next = nextTrain(p, time)!
      if (seen.has(next.run)) break
      seen.add(next.run)
      time = next.clock
      const contact = subject(p, time)!
      const train = contact.train!
      expect(train.run).toBe(next.run)
      const { route, section, sign } = train
      const center = windowCar(route),
        d = train.d + carCenter(route, center) * sign
      if (
        section !== 'canarsie' &&
        section !== 'queens' &&
        section !== 'williamsburg' &&
        section !== 'south'
      )
        throw Error('Unexpected route')
      const car =
        section === 'williamsburg' || section === 'south'
          ? bridgePose(section, train, d)
          : coachFrame(section, sign, d, truckSpacing(route))
      expect(car.hidden).toBe(false)
      for (const aspect of [0.47, 1.6, 2.34]) {
        const shot = windowShot(p, time, aspect)!
        expect(shot.aboard?.pose).toEqual(car)
        expect(shot.aboard?.train.run).toBe(train.run)
        expect(shot.aboard?.car).toBe(center)
        const x = shot.eye.x - car.x,
          z = shot.eye.z - car.z
        expect(Math.abs(x * Math.cos(car.yaw) - z * Math.sin(car.yaw))).toBeLessThan(
          shellLength(route) * 0.5
        )
        expect(Math.abs(z * Math.cos(car.yaw) + x * Math.sin(car.yaw))).toBeLessThan(
          carWidth(route) * 0.5
        )
        expect(shot.eye.y - car.y).toBeGreaterThan(2.18)
        expect(shot.eye.y - car.y).toBeLessThan(2.89)
        expect(sceneTime(p.id, time)).toBeCloseTo(next.time)
      }
    }
    expect(seen.size).toBeGreaterThan(1)
  }
})
