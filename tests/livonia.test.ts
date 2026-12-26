import { expect, test } from 'vitest'
import { accessTest, liftRide, linkDeck, trialOptions } from '../src/livonia'
import { districts } from '../src/district'
import { sceneTime } from '../src/service'

test('the Livonia experiment isolates the shared street lift and leaves service unchanged', () => {
  const stop = districts.find((d) => d.id === 'L26')!
  const source = JSON.stringify(stop),
    clock = sceneTime('livonia', 7)
  for (const k of trialOptions.slice(1)) expect(source).toContain(k)
  expect(accessTest('Open')).toMatchObject({ street: true, other: true })
  expect(accessTest('EL771')).toMatchObject({ street: false, other: false })
  expect(accessTest('EL772')).toMatchObject({ street: true, other: false })
  expect(liftRide(8, 'EL771')).toEqual({ a: linkDeck.street, b: linkDeck.walk, crossing: null })
  expect(liftRide(8, 'EL772').a).toBeCloseTo(linkDeck.walk)
  expect(liftRide(15, 'EL772').b).toBe(linkDeck.walk)
  expect(liftRide(9, 'Open').crossing).toBeCloseTo(0.47, 1)
  expect(liftRide(15, 'Open').b).toBeCloseTo(linkDeck.platform)
  for (const test of trialOptions)
    for (let t = 0; t < 22; t += 0.25) {
      const p = liftRide(t, test)
      expect(p).toEqual(liftRide(t + 22, test))
      expect(p.a).toBeGreaterThanOrEqual(linkDeck.street)
      expect(p.a).toBeLessThanOrEqual(linkDeck.walk + 0.0001)
      expect(p.b).toBeGreaterThanOrEqual(linkDeck.platform - 0.0001)
      expect(p.b).toBeLessThanOrEqual(linkDeck.walk)
      if (p.crossing !== null) {
        expect(p.a).toBeCloseTo(linkDeck.walk)
        expect(p.b).toBeCloseTo(linkDeck.walk)
      }
    }
  expect(JSON.stringify(stop)).toBe(source)
  expect(sceneTime('livonia', 7)).toBe(clock)
})
