import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import schedule from '../data/upcoming.json'
import inventory from '../data/equipment.json'
import outcomes from '../data/extraction-gemma.json'
import captures from '../data/recordings.json'
import { literal, testSet } from '../src/knowledge'
import { confirm } from '../src/grounding'
import { cases, jobs, snapshot } from '../src/engine'
import { records } from '../src/review'
import { historyCases, overlap } from '../src/replay'

for (const entry of readFileSync('data/SHA256SUMS', 'utf8').trim().split('\n')) {
  const [hash, file] = entry.split(/\s+/)
  assert.equal(
    createHash('sha256').update(readFileSync(file)).digest('hex'),
    hash,
    file + ' differs from the release sample'
  )
}
assert.equal(schedule.length, 88)
assert.equal(inventory.length, 25)
assert.equal(new Set(inventory.map((i) => i.equipment_code)).size, 25)
assert.equal(jobs.length, 9)
for (const job of jobs) {
  const n = cases.planner.original[Number(job.equipment.slice(2))]
  const day = (d: number) => '01/' + String(d).padStart(2, '0') + '/2027'
  assert.equal(job.outagedate, day(n) + ' 10:00:00 PM')
  assert.equal(job.estimatedreturntoservice, day(n + 1) + ' 06:00:00 AM')
  assert.equal(job.equipmenttype, 'EL')
  assert.equal(job.reason, 'Maintenance')
  assert.equal(job.isupcomingoutage, 'Y')
}
assert.deepEqual(
  historyCases.map((h) => Math.round(overlap(h).ms / 60000)),
  [85, 150, 70, 30]
)
assert.deepEqual(
  captures.map((r) => r.mode),
  ['challenge', 'planner']
)
for (const source of captures) {
  const r = records.parse(source)
  const d = r.events.at(-1)!.decision
  assert.equal(d.action, 'resolve')
  assert.equal(d.extraLocks.length + d.inspect.length, 0)
  assert.deepEqual(confirm(r.mode, d), [])
}
assert.equal(outcomes.rows.length, testSet.length)
assert.equal(outcomes.total, testSet.length)
let matches = 0,
  baseline = 0,
  timeouts = 0,
  missing = 0
for (const [i, item] of outcomes.rows.entries()) {
  const q = testSet[i]
  assert.equal(i + 1, item.id)
  assert.deepEqual([q.origin, q.asset, q.goal], [item.origin, item.asset, item.goal])
  assert.deepEqual(q.expected ?? [], item.expected)
  assert.deepEqual(literal(q), item.baseline)
  const expected = JSON.stringify(item.expected)
  if (JSON.stringify(item.predicted) === expected) matches++
  if (JSON.stringify(item.baseline) === expected) baseline++
  if (item.predicted === null) timeouts++
  if (item.expected.length === 0) missing++
}
assert.equal(outcomes.exact, matches)
assert.equal(outcomes.baselineExact, baseline)
assert.deepEqual([matches, baseline, timeouts, missing], [24, 17, 2, 5])
console.log({
  snapshot,
  jobs: jobs.length,
  questions: testSet.length,
  matches,
  baseline,
  timeouts,
  missing,
})
