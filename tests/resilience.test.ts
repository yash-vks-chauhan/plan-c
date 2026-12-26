import { test, expect } from 'vitest'
import { initialState, optimizeSchedule } from '../src/engine'
import { comparePlans, stressPlan } from '../src/resilience'
test('equally minimal proposals can respond differently to one more outage', () => {
  const input = initialState('planner')
  const r = optimizeSchedule(input)
  const items = comparePlans(input, [r.proposal!, ...r.alternatives])
  expect(items.map((x) => x.breaks)).toEqual([9, 9, 10, 10, 8, 8])
  expect(items.every((x) => x.tested === 14 && x.days === 28)).toBe(true)
  const lift = stressPlan(input, r.proposal!).cells.find((x) => x.id === 610 && x.night === 5)
  expect(lift?.journeys).toEqual(['L platform to street'])
  const changed = { ...input, faults: [{ id: 610, night: 5 }] }
  expect(() => stressPlan(changed, r.proposal!)).toThrow()
  const next = optimizeSchedule(changed)
  expect(next.moves).toBe(4)
  const tested = stressPlan(changed, next.proposal!)
  expect(tested.cells.find((x) => x.id === 610 && x.night === 5)?.status).toBe('work')
  expect(tested.ids).not.toContain(613)
})
test('existing unscheduled failures cannot be tested twice', () => {
  const input = { ...initialState('planner'), locks: [610], faults: [{ id: 610, night: 19 }] }
  const result = optimizeSchedule(input)
  const tested = stressPlan(input, result.proposal!)
  expect(tested.tested).toBe(13)
  expect(tested.cells.find((x) => x.id === 610 && x.night === 19)?.status).toBe('out')
})
