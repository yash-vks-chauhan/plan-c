import { allAssets, cases, initialState, optimizeSchedule, type Mode } from '../src/engine'
import { certify } from '../src/certificate'
import assert from 'node:assert/strict'

// All combinations of job locks with no extra outage and each single
// elevator/night failure. Also exhaust the smaller puzzle's entire state.
function audit(mode: Mode) {
  const start = performance.now()
  const c = cases[mode]
  const all = c.nights.flatMap((night) => allAssets(mode).map((id) => ({ id, night })))
  const sets =
    mode === 'challenge'
      ? Array.from({ length: 1 << all.length }, (_, mask) => all.filter((_, i) => mask & (1 << i)))
      : [[], ...all.map((f) => [f])]
  let verified = 0,
    impossible = 0,
    singleFixes = 0
  for (const faults of sets)
    for (let mask = 0; mask < 2 ** c.ids.length; mask++) {
      const locks = c.ids.filter((_, i) => mask & (1 << i))
      const input = { ...initialState(mode), faults, locks }
      const result = optimizeSchedule(input)
      certify(input, result)
      if (result.proposal) verified++
      else {
        impossible++
        if (result.unlock.length)
          assert.ok(
            optimizeSchedule({ ...input, locks: locks.filter((id) => !result.unlock.includes(id)) })
              .proposal
          )
        for (const suggestion of result.singleFixes) {
          assert.ok(
            optimizeSchedule({ ...input, faults: faults.filter((f) => f !== suggestion) }).proposal
          )
          singleFixes++
        }
      }
    }
  assert.equal(verified + impossible, sets.length * 2 ** c.ids.length)
  return {
    mode,
    faultSets: sets.length,
    lockSets: 2 ** c.ids.length,
    states: verified + impossible,
    verified,
    impossible,
    singleFixes,
    ms: Math.round(performance.now() - start),
  }
}
console.log(JSON.stringify([audit('challenge'), audit('planner')], null, 2))
