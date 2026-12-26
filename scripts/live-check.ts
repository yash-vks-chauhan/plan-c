import { analyze } from '../src/agent'
import { initialState, verifyProposal, type Mode } from '../src/engine'
import { find } from '../src/storage'
import { liveProvider } from '../src/inference'
import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync } from 'node:fs'
async function main() {
  if (!liveProvider()) throw Error('Configure an inference provider before running this test.')
  const cases: [Mode, string, number[], number | null][] = [
    ['challenge', '', [], 1],
    ['planner', '', [], 3],
    [
      'planner',
      'Keep EL610 on January 5. Find another solution without adding extra maintenance nights.',
      [],
      4,
    ],
    ['planner', 'Keep EL610 on Jan 5. Find another plan.', [], 4],
    ['planner', 'Keep the uptown 1/2/3 elevator fixed.', [], 3],
    ['planner', '', [609, 610], null],
  ]
  const results = []
  for (const [mode, request, locks, n] of cases) {
    const start = Date.now()
    const output = await analyze(
      { ...initialState(mode), locks, live: true, request },
      { client: 'internal-readiness' }
    )
    const elapsed = Date.now() - start
    const { solution, state } = output
    console.log(
      mode,
      output.inference,
      output.status,
      solution?.moves,
      state.locks,
      elapsed + ' ms',
      output.stored ? 'stored' : 'unsaved'
    )
    assert.equal(solution?.moves, n)
    if (solution?.proposal) assert.ok(verifyProposal(state, solution.proposal).ok)
    if (request.includes('EL610')) assert.deepEqual(state.locks, [610])
    if (request.includes('uptown')) assert.deepEqual(state.locks, [616])
    if (output.stored) assert.deepEqual((await find(output.id))?.state, state)
    const { id, stored, ...rest } = output
    void id
    results.push({ ...rest, elapsed, stored })
  }
  mkdirSync('output', { recursive: true })
  writeFileSync('output/live-check.json', JSON.stringify(results, null, 2) + '\n')
}
main().catch((e) => {
  console.error('Check failed', e.name)
  process.exitCode = 1
})
