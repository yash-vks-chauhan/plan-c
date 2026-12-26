import { test, expect } from 'vitest'
import {
  cases,
  enumerate,
  verifyProposal,
  optimizeSchedule,
  initialState,
  conflicts,
} from '../src/engine'
import { historyCases, overlap, replayAt } from '../src/replay'
const base = initialState('planner'),
  challenge = initialState('challenge')
test('nine scheduled jobs, no added night, each assignment once', () => {
  const all = enumerate('planner')
  expect(cases.planner.capacities).toEqual([3, 2, 4])
  expect(all).toHaveLength(1260)
  expect(new Set(all.map((r) => JSON.stringify(r.s))).size).toBe(1260)
  expect(all.every((x) => x.breaks !== verifyProposal(base, x.s).ok)).toBe(true)
  expect(optimizeSchedule(base)).toMatchObject({ valid: 168, optima: 6, moves: 3 })
})
test('each of the 512 lock sets matches independent elimination', () => {
  const c = cases.planner,
    all = enumerate('planner')
      .map((x) => x.s)
      .filter((s) => verifyProposal(base, s).ok)
  const counts: Record<string, number> = {}
  for (let i = 0; i < 512; i++) {
    const locks = c.ids.filter((_, j) => i & (1 << j))
    const valid = all.filter((s) => locks.every((id) => c.original[id] === s[id]))
    const min = valid.length
      ? Math.min(...valid.map((s) => c.ids.filter((id) => s[id] !== c.original[id]).length))
      : null
    const result = optimizeSchedule({ ...base, locks })
    expect(result.valid).toBe(valid.length)
    expect(result.moves).toBe(min)
    if (result.proposal) expect(verifyProposal({ ...base, locks }, result.proposal).ok).toBe(true)
    counts[String(min)] = (counts[String(min)] || 0) + 1
  }
  expect(counts).toEqual({ '3': 144, '4': 24, '5': 4, null: 340 })
})
test('two-night puzzle, lock and contradictory requirements', () => {
  expect(optimizeSchedule(challenge)).toMatchObject({ moves: 1, moved: [610], total: 8, valid: 2 })
  expect(optimizeSchedule({ ...challenge, locks: [610] })).toMatchObject({ moves: 2, moved: [609, 611] })
  for (const mode of ['challenge', 'planner'] as const) {
    const state = { mode, locks: [609, 610], faults: [] }
    const r = optimizeSchedule(state)
    expect(r.proposal).toBeNull()
    expect(r.unlock).toHaveLength(1)
    expect(
      optimizeSchedule({ ...state, locks: state.locks.filter((i) => !r.unlock.includes(i)) }).proposal
    ).toBeTruthy()
  }
  expect(optimizeSchedule({ ...base, locks: [610] })).toMatchObject({ moves: 4, valid: 68 })
})
test('faults, unknown jobs and tampering', () => {
  const f = { id: 612, night: 5 }
  const r = optimizeSchedule({ ...challenge, faults: [f] })
  expect(r.moves).toBe(2)
  expect(optimizeSchedule({ ...challenge, faults: [f], locks: [609] }).singleFixes).toEqual([f])
  expect(() => optimizeSchedule({ ...base, locks: [302] })).toThrow()
  expect(() => optimizeSchedule({ ...base, faults: [{ id: 616, night: 6 }] })).toThrow()
  const malformed: Record<number, number>[] = [
    { ...cases.planner.original },
    { 609: 5 },
    { ...optimizeSchedule(base).proposal, 610: 19 },
  ]
  for (const corrupt of malformed) {
    expect(verifyProposal(base, corrupt).ok).toBe(false)
  }
  expect(conflicts(cases.planner, cases.planner.original).map((x) => x.rule)).toEqual([
    'exit',
    'turn',
    'cross',
  ])
})
test('historical changes use listing time, removal is unconfirmed', () => {
  const times = historyCases.slice(0, 2)
  expect(times.map((c) => overlap(c).ms / 1000)).toEqual([5099, 9016])
  for (const s of historyCases) {
    const { start, end } = overlap(s)
    expect(replayAt(s, start - 1).affected).toBe(false)
    expect(replayAt(s, start).affected).toBe(true)
    expect(replayAt(s, end).affected).toBe(false)
  }
  expect(replayAt(historyCases[2], Date.parse('2026-10-22T15:55:00Z')).remaining).toEqual([['EL615']])
})
