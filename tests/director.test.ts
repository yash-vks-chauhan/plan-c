import { expect, test } from 'vitest'
import { readFileSync, statSync } from 'node:fs'
import {
  chapters,
  locate,
  tourLink,
  angleCount,
  framePath,
  direct,
  dolly,
  look,
  turn,
  flying,
  fly,
  subject,
  trainSection,
  nextTrain,
} from '../src/director'
import { places, point } from '../src/places'
import { sample, sceneTime } from '../src/service'
import { railwaySpans, bridgePose, decks, overWater, railOffset } from '../src/crossings'
import { decodeDistricts, angleDelta } from '../src/district'
import { bridgeTraffic } from '../src/traffic'

test('each camera is addressable and has a matching local frame for reduced capability browsers', () => {
  expect(chapters[0].id).toBe('livonia')
  expect(new Set(chapters)).toEqual(new Set(places))
  expect(locate('#city')).toEqual({ index: 0, angle: 0 })
  expect(locate('#city/queens/access').angle).toBe(0)
  expect(locate('#city/queens/street').angle).toBe(4)
  expect(locate('#city/livonia/street').angle).toBe(0)
  expect(locate('#city/times-square/train').angle).toBe(0)
  const paths = new Set<string>()
  for (const [index, place] of chapters.entries()) {
    for (let angle = 0; angle < angleCount(place); angle++) {
      expect(locate(tourLink(index, angle))).toEqual({ index, angle })
      paths.add(framePath(place, angle))
      if (angle === 3) {
        expect(locate(tourLink(index, 3, true))).toEqual({ index, angle, aboard: true })
        paths.add(framePath(place, angle, undefined, true))
      }
      if (angle === 4)
        for (const id of ['EL771', 'EL772'] as const) paths.add(framePath(place, angle, id))
    }
  }
  expect(paths.size).toBe(48)
  for (const path of paths) expect(statSync('public' + path).size).toBeGreaterThan(5000)
})

test('walk, orbit and train cameras have finite continuous paths across display shapes', () => {
  const atlas = decodeDistricts(Uint8Array.from(readFileSync('public/districts-v3.bin')).buffer)
  for (const place of chapters) {
    for (const aspect of [320 / 568, 16 / 9, 21 / 9]) {
      for (let angle = 0; angle < angleCount(place); angle++) {
        const initial = direct(place, angle, 0, 0, aspect)
        const end = direct(place, (angle + 1) % angleCount(place), 2, 2, aspect)
        expect(dolly(initial, end, 0)).toEqual(initial)
        expect(dolly(initial, end, 1)).toEqual(end)
        const start = look(initial),
          mid = look(dolly(initial, end, 0.5))
        expect(Number.isFinite(mid.pitch)).toBe(true)
        expect(angleDelta(look(flying(start)).heading, start.heading)).toBeCloseTo(0)
        let previous = initial.eye
        for (let tick = 1; tick <= 264; tick++) {
          const time = tick * 0.25,
            shot = direct(place, angle, time, time, aspect)
          const { eye, target, fov } = shot
          const d = Math.hypot(target.x - eye.x, target.y - eye.y, target.z - eye.z)
          const move = Math.hypot(previous.x - eye.x, previous.y - eye.y, previous.z - eye.z)
          if (!(d > 1 && eye.y > 0 && fov > 10 && fov <= 85 && move < 59))
            throw Error([place.id, angle, tick, d, move].join(' / '))
          previous = eye
        }
      }
    }
  }
  const view = look(direct(chapters[0], 1, 3, 3, 1.72))
  const higher = fly(atlas, turn(view, 0.04, 0.07), 1, 1, 1, 0.12)
  expect(higher.eye.y).toBeGreaterThan(view.eye.y)
  expect(higher.eye.x).not.toBe(view.eye.x)
  expect(fly(atlas, higher, 0, 0, 1, 1000).eye.y).toBe(1060)
  expect(turn(higher, 0, 6).pitch).toBeLessThan(Math.PI / 2)
})
test('each follow camera can step through its timetable with no phantom arrivals at the hour boundary', () => {
  const routes: Record<string, string> = {
    livonia: 'L',
    queens: '7',
    williamsburg: 'J',
    'brooklyn-bridge': 'Q',
  }
  for (const place of chapters) {
    if (!trainSection(place.id)) {
      expect(subject(place, 0)).toBeNull()
      expect(nextTrain(place, 0)).toBeNull()
      continue
    }
    expect(subject(place, 0)?.train?.route).toBe(routes[place.id])
    let elapsed = 0,
      wraps = 0
    const trips = new Set()
    for (let n = 0; n < 65; n++) {
      const a = subject(place, elapsed)?.train
      const jump = nextTrain(place, elapsed)!
      const b = subject(place, jump.clock)!.train!
      expect(jump.time).toBeGreaterThanOrEqual(sample.start)
      expect(jump.time).toBeLessThan(sample.end)
      expect(jump.clock).toBeGreaterThan(elapsed)
      expect(sceneTime(place.id, jump.clock)).toBeCloseTo(jump.time, 4)
      expect(b.run).toBe(jump.run)
      expect(b.run).not.toBe(a?.run)
      if (jump.wrap) wraps++
      trips.add(b.run)
      elapsed = jump.clock
    }
    expect(wraps).toBeGreaterThan(0)
    expect(trips.size).toBeGreaterThan(6)
  }
})
test('rail poses and road lanes share the same two bridge decks, above the river and clear of the towers', () => {
  for (const key of ['north', 'south', 'williamsburg'] as const) {
    const { deck, lateral, rail, factor, offset } = railwaySpans[key]
    const { center, c, s, width, span } = deck
    expect(rail).toBeGreaterThan(deck.road)
    for (const sign of [-1, 1]) {
      const side = lateral + sign * factor * railOffset
      const a = bridgePose(key, { sign }, offset + span * 0.5),
        b = bridgePose(key, { sign }, offset - span * 0.5)
      expect(overWater(a.x, a.z, b.x, b.z)).toBe(true)
      expect(a.y).toBe(rail)
      expect((a.z - center.z) * c - (a.x - center.x) * s).toBeCloseTo(side)
      expect(Math.abs(side) + 1.65).toBeLessThan(width * 0.467 - 2.965)
      expect(bridgePose(key, { sign }, offset + deck.half + 1).hidden).toBe(true)
      for (const lane of deck.lanes) expect(Math.abs(Math.abs(side) - lane)).toBeGreaterThan(2.77)
    }
  }
  expect(overWater(0, 0, 100, 100)).toBe(false)
  for (const deck of Object.values(decks)) {
    const p = point(deck.center, 0, 0, 0),
      at = deck.angle
    let count = 0
    bridgeTraffic(p.x, p.z, 84, 9, (q) => {
      if (q.level !== deck.road + 0.061) return
      const z = Math.abs((q.z - p.z) * Math.cos(at) - (q.x - p.x) * Math.sin(at))
      if (!deck.lanes.some((v) => Math.abs(v - z) < 0.001)) throw Error('off-deck vehicle')
      count++
    })
    expect(count).toBeGreaterThan(0)
  }
})
