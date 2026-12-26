import { test, expect } from 'vitest'
import { certify } from '../src/certificate'
import { initialState, optimizeSchedule, changes, cases } from '../src/engine'
import { analyze } from '../src/agent'
import { reportFor } from '../src/report'
import * as store from '../src/storage'

const state = initialState('planner')
const r = optimizeSchedule(state)
test('second enumeration catches incorrect optima, counts and false infeasibility', () => {
  const proof = certify(state, r)
  expect(proof.assignments).toBe(3 ** 9)
  expect(proof.counts.slice(0, 4).map((d) => d.valid)).toEqual([0, 0, 0, 6])
  expect(proof.counts.reduce((a, b) => a + b.eligible, 0)).toBe(1260)
  for (const change of [
    { valid: 1 },
    { total: 5 },
    { moves: 2 },
    { optima: 1 },
    { proposal: null },
    { moved: [610] },
    { alternatives: [r.proposal!] },
  ])
    expect(() => certify(state, { ...r, ...change })).toThrow()
  const locked = { ...state, locks: [609, 610] }
  expect(certify(locked, optimizeSchedule(locked)).counts.every((x) => !x.valid)).toBe(true)
})
test('single and compound failures count maintenance and simulated outages only once', () => {
  const state = initialState('challenge')
  for (let f = 0; f < 256; f++) {
    const faults = Array.from({ length: 8 }, (_, i) => ({
      id: 609 + (i % 4),
      night: i < 4 ? 5 : 6,
    })).filter((_, i) => f & (1 << i))
    const input = { ...state, faults }
    const solved = optimizeSchedule(input)
    const certificate = certify(input, solved)
    expect(certificate.assignments).toBe(8)
  }
})
test('every exported tied option has its own changed jobs and counterfactuals', async () => {
  const run = await analyze(
    { ...state, request: '', live: false },
    { db: { ...store, hasStorage: false } }
  )
  for (const [i, s] of [r.proposal!, ...r.alternatives].entries()) {
    const report = reportFor(run, i)
    const moved = changes(cases.planner, s)
    expect(report.counterfactuals.map((x) => x.id)).toEqual(moved)
    expect(report.verification?.ok).toBe(true)
    expect(report.proof?.counts[3].valid).toBe(6)
    expect(report.rows.filter((r) => r.status === 'Move').map((r) => r.job)).toEqual(
      moved.map((id) => 'EL' + id)
    )
  }
  expect(() => reportFor(run, 50)).toThrow()
})
