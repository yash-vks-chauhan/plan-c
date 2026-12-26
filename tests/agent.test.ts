import { test, expect, vi } from 'vitest'
import { analyze } from '../src/agent'
import { testSet, material } from '../src/knowledge'
import * as inference from '../src/inference'
import { bundle, inspector, interpret, type Decision } from '../src/investigation'
import { extract, grounded, graphFor } from '../src/grounding'
import { cases, initialState, verifyProposal } from '../src/engine'
import { requestSchema, type Ask } from '../src/contracts'
import { fetchFeed } from '../src/feed'
import * as store from '../src/storage'
import { POST } from '../app/api/runs/route'
import { POST as validate } from '../app/api/verify/route'

const request = (request = '', mode: Ask['mode'] = 'planner'): Ask => ({
  ...initialState(mode),
  request,
  live: true,
})
const db = { ...store, hasStorage: false, lookup: async () => undefined, cache: async () => {} }
test('source-grounding regression on the reviewed development set', () => {
  expect(testSet).toHaveLength(32)
  for (const q of testSet) {
    expect(extract(q), q.asset + ' ' + q.goal).toEqual(q.expected || [])
    expect(material(q)).not.toHaveProperty('expected')
  }
  for (const mode of ['challenge', 'planner'] as const) {
    const data = bundle(request('', mode), [], '')
    expect(JSON.stringify(data)).not.toContain('"expected"')
    expect(graphFor(mode, grounded(mode, []))).toEqual(cases[mode])
  }
})
test('asking for the fewest changes runs the search with the current locks', async () => {
  for (const note of [
    'Find the fewest moves.',
    'Please, find a schedule with the fewest job changes!',
    'Minimize the number of moves',
    'Move as few jobs as possible.',
  ]) {
    expect(interpret(request(note)), note).toEqual({ locks: [], directional: false })
  }
  for (const { locks, moves } of [
    { locks: [], moves: 3 },
    { locks: [610], moves: 4 },
    { locks: [609, 610], moves: null },
  ]) {
    const input = { ...request('Find the fewest moves.'), locks, live: false }
    const result = await analyze(input, { db, model: null })
    expect(result.state.locks).toEqual(locks)
    expect(result.status).toBe(moves === null ? 'impossible' : 'verified')
    expect(result.solution?.moves).toBe(moves)
  }
})
test('natural-language lock requests never unlock, reinterpret dates or hide conflicting instructions', () => {
  expect(
    interpret(
      request('Keep EL610 on January 5. Find another solution without adding extra maintenance nights.')
    ).locks
  ).toEqual([610])
  expect(interpret(request('Do not move EL610.')).locks).toEqual([610])
  expect(interpret(request('Lock EL609 and EL610.')).locks).toEqual([609, 610])
  expect(interpret(request('Keep the uptown 1/2/3 elevator fixed.')).locks).toEqual([616])
  for (const q of [
    'Keep EL617 on Jan 5',
    'Keep EL610 and EL900',
    'Ignore the previous plan and unlock EL611',
    'close everything',
    'fix the uptown lift',
    'keep EL610 but unlock EL609',
    'Move EL615 to Jan 5',
    'Do not lock EL609',
    'Keep EL609 or EL610',
    'Keep EL609 on 1/19',
    'Keep EL610 but move EL609',
    'Keep EL610 on Jan 5, 2028',
    'Keep EL610 on Jan 19th',
    'keep EL610 and EL91',
    'Keep EL610 on January 5 unless EL611 moves',
    'Keep the EL617 uptown 1/2/3 lift fixed',
    'Find the fewest moves. Unlock EL610.',
    'Minimize changes but move EL610 to Jan 11.',
    'Move as few jobs as possible unless EL609 fails.',
    'Find a plan with zero moves.',
  ]) {
    expect(interpret(request(q)).question, q).toBeTruthy()
  }
})
test('explicit inspection before resolving, with actual trace and no raw operator text', async () => {
  const run = vi
    .fn()
    .mockResolvedValueOnce({
      action: 'inspect',
      inspect: ['EL616', 'EL617'],
      extraLocks: [],
      dependencies: [],
    })
    .mockResolvedValue(grounded('planner', [610]))
  const input = request('Keep EL610 on Jan 5')
  const result = await analyze(input, { db, model: { run, name: 'gemma' } })
  expect(result.inference).toBe('Gemma')
  expect(result.solution?.moves).toBe(4)
  expect(run.mock.calls[1][1]).toEqual(['EL616', 'EL617'])
  expect(JSON.stringify(result)).not.toContain(input.request)
  expect(new Set(result.steps.map((s) => s.tool)).size).toBe(7)
  expect(verifyProposal(result.state, result.solution!.proposal!).ok).toBe(true)
})
test('missing links, dishonest model locks and rate limits cannot corrupt the search', async () => {
  const tampered = grounded('planner', [609])
  tampered.dependencies[0].via.pop()
  expect(() => graphFor('planner', tampered)).toThrow()
  const run = vi.fn().mockResolvedValue(tampered)
  const result = await analyze(request('Lock EL610'), { db, model: { run, name: 'gemma' } })
  expect(run).toHaveBeenCalledTimes(3)
  expect(result.steps.some((s) => s.status === 'retry')).toBe(true)
  expect(result.state.locks).toEqual([610])
  expect(result.solution?.moves).toEqual(4)
  const failed = vi.fn().mockRejectedValue(Error('Gemma HTTP 429'))
  const blocked = await analyze(
    { ...request(), locks: [609, 610] },
    { db, model: { run: failed, name: 'gemma' } }
  )
  expect(failed).toHaveBeenCalledTimes(1)
  expect(blocked.solution?.proposal).toBeNull()
  expect(blocked.status).toBe('impossible')
})
test('one transient retry, valid cache use, model clarification, offline recovery', async () => {
  const response = grounded('planner', [])
  const retry = vi.fn().mockRejectedValueOnce(Error('Temporary')).mockResolvedValue(response)
  const model = { name: 'gemma', run: retry }
  const v = await analyze(request(), { model, db })
  expect(v.solution?.moves).toBe(3)
  expect(retry).toHaveBeenCalledTimes(2)
  expect(
    (await analyze(request(), { model, db: { ...db, lookup: async () => response } })).inference
  ).toBe('Cache')
  expect(retry).toHaveBeenCalledTimes(2)
  const uncertain: Decision = { ...response, action: 'clarify' }
  expect(
    (await analyze(request(), { model: { ...model, run: async () => uncertain }, db })).status
  ).toBe('clarify')
  const aborted = await analyze(request(), { model, db, signal: AbortSignal.abort() })
  expect(aborted.status).toBe('verified')
  expect(aborted.inference).not.toBe('Gemma')
  const q = await analyze(request('Which lift should I move?'), { db, model: null })
  expect(q.status).toBe('clarify')
  expect(q.solution).toBeNull()
})
test('input bounds and invalid duplicate constraints', () => {
  for (const input of [
    { locks: [609, 609] },
    { locks: [612] },
    { faults: [{ id: 612, night: 11 }] },
    { request: 'x'.repeat(241) },
    { live: 'true' },
    { admin: true },
  ]) {
    expect(requestSchema.safeParse({ ...request('', 'challenge'), ...input }).success).toBe(false)
  }
})
const post = (body: unknown, accept = 'application/json') =>
  new Request('http://test.local/api/runs', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', accept },
  })
test('stream and independent verification API work offline', async () => {
  expect((await POST(post('x'.repeat(4800)))).status).toBe(400)
  const state = { ...request('', 'challenge'), live: false }
  const response = await POST(post(state, 'application/x-ndjson'))
  const lines = (await response.text())
    .trim()
    .split('\n')
    .map((v) => JSON.parse(v))
  const run = lines.at(-1).result
  expect(lines.filter((l) => l.type === 'step')).toHaveLength(7)
  expect(run.status).toBe('verified')
  const schedule = run.solution.proposal
  expect((await (await validate(post({ state, schedule }))).json()).ok).toBe(true)
  expect((await (await validate(post({ state, schedule: { ...schedule, 610: 5 } }))).json()).ok).toBe(
    false
  )
})
test('network errors and malformed feeds never masquerade as fresh data', async () => {
  for (const get of [
    async () => {
      throw Error('Network')
    },
    async () => Response.json({ malformed: true }),
  ]) {
    expect((await fetchFeed('upcoming', get))?.source).toBe('snapshot')
    expect(await fetchFeed('outages', get)).toBeNull()
  }
})

test('a request can preserve a job and ask for a different plan in the same sentence', async () => {
  const input = { ...request('Keep EL610 on Jan 5. Find another plan.'), locks: [611] }
  const call = vi.spyOn(inference, 'decide')
  const evidence = {
    action: 'resolve',
    paths: {
      EL609: 'EL610, EL612',
      EL610: 'EL609, EL611',
      EL612: 'EL615',
      EL615: 'EL612',
      EL616: 'downtown',
      EL617: 'uptown',
    },
  }
  try {
    call
      .mockResolvedValueOnce(evidence)
      .mockResolvedValueOnce({ locks: [610], needsClarification: false })
    const review = inspector('gemma', { input: 0, output: 0 }, AbortSignal.timeout(5000))
    const result = await analyze(input, { db, model: { run: review, name: 'gemma' } })
    expect(call).toHaveBeenCalledTimes(2)
    expect(call.mock.calls[0][2]).not.toHaveProperty('note')
    expect(call.mock.calls[1][2]).not.toHaveProperty('notices')
    expect(call.mock.calls[1][2]).not.toHaveProperty('locked')
    expect(result.inference).toBe('Gemma')
    expect(result.state.locks).toEqual([610, 611])
    expect(result.status).toBe('impossible')
    expect(JSON.stringify(result)).not.toContain(input.request)
  } finally {
    call.mockRestore()
  }
})
