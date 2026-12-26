import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { decodeDistricts, districts } from '../src/district'
import { doorway } from '../src/explore'
import { climb, flight, landing, treadX, treadY } from '../src/stairs'

test('feet plant on the drawn treads in both directions and knees stay within reach', () => {
  let count = 0
  for (const direction of [-1, 1] as const) {
    for (let n = -45; n <= flight.steps * 24; n++) {
      const t = n / 24,
        i = Math.floor(t)
      const { feet, x, y, hip } = climb(t, direction)
      expect(feet.filter((f) => !f.moving)).toHaveLength(1)
      for (const foot of feet) {
        if (!foot.moving) {
          expect(x - foot.z * direction).toBeCloseTo(treadX(i), 5)
          expect(y + hip - 0.092 - foot.h).toBeCloseTo(treadY(i), 5)
        }
        expect(Math.hypot(foot.z, foot.h)).toBeLessThanOrEqual(0.385 + 0.343)
        expect(foot.height).toBeGreaterThanOrEqual(treadY(i + 1) - 1e-6)
        count++
      }
    }
  }
  expect(count).toBeGreaterThan(1600)
})

test('all underground stairs respect entrance and exit flags and use a consistent sidewalk orientation', () => {
  const atlas = decodeDistricts(Uint8Array.from(readFileSync('public/districts-v3.bin')).buffer)
  let count = 0,
    withActors = 0,
    flipped = 0
  for (const s of districts) {
    if (s.type !== 'Subway') continue
    for (const g of s.gates) {
      if (g.type !== 'Stair') continue
      const { x, z } = doorway(g, atlas)
      const a = landing(g, x, z, atlas)
      expect(a.incoming && !g.entry).toBe(false)
      expect(a.outgoing && !g.exit).toBe(false)
      expect(Math.sin(a.a - g.heading)).toBeCloseTo(0, 7)
      if (a.a !== g.heading) flipped++
      if (a.incoming || a.outgoing) withActors++
      count++
    }
  }
  expect(count).toBe(99)
  expect(flipped).toBeGreaterThan(0)
  expect(withActors).toBeGreaterThan(90)
})
