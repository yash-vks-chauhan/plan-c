import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'
import { cases, initialState, enumerate, optimizeSchedule, verifyProposal } from '../src/engine'
import { historyCases, overlap } from '../src/replay'
const c = cases.planner
const t0 = performance.now()
const verified = enumerate('planner').filter((x) => verifyProposal(initialState('planner'), x.s).ok)
const outcomes: Record<string, number> = {}
for (let mask = 0; mask < 512; mask++) {
  const locks = c.ids.filter((_, i) => mask & (1 << i))
  const state = { ...initialState('planner'), locks }
  const r = optimizeSchedule(state)
  const reference = verified.filter((x) => !locks.some((i) => x.s[i] !== c.original[i]))
  assert.equal(reference.length, r.valid)
  const min = reference.length
    ? Math.min(...reference.map((x) => c.ids.filter((i) => x.s[i] !== c.original[i]).length))
    : null
  assert.equal(r.moves, min)
  if (r.proposal) assert.ok(verifyProposal(state, r.proposal).ok)
  const k = String(min ?? 'no solution')
  outcomes[k] = (outcomes[k] || 0) + 1
}
const base = optimizeSchedule(initialState('planner'))
console.log(
  JSON.stringify(
    {
      original: c.original,
      total: base.total,
      valid: base.valid,
      min: base.moves,
      optima: base.optima,
      locks: outcomes,
      elapsedMs: Math.round(performance.now() - t0),
      replays: historyCases.map((c) => [c.key, overlap(c).ms / 1000]),
    },
    null,
    2
  )
)
