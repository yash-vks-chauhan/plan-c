import { certify, type Certificate } from './certificate'
import { randomUUID } from 'node:crypto'
import recordings from '../data/recordings.json'
import {
  cases,
  conflicts,
  describe,
  jobs,
  label,
  optimizeSchedule,
  snapshot,
  rejectedOptions,
  type RequestState,
  type Solution,
} from './engine'
import { reviewEdges } from './knowledge'
import { addLocks, decision, inspector, interpret, type Decision } from './investigation'
import { confirm, grounded, graphFor } from './grounding'
import { liveProvider, modelFor } from './inference'
import { investigate, matchLocks, ms, records, type Notify, type Review } from './review'
import type { Ask, Analysis, Step } from './contracts'
import * as store from './storage'

export type Hooks = {
  notify?: Notify
  signal?: AbortSignal
  model?: { name: string; run: Review } | null
  client?: string
  db?: typeof store
}
export function limits(mode: Ask['mode']) {
  return [
    ...(mode === 'planner'
      ? [
          'EL616 and EL617 serve opposite directions. Confirm that the connection actually works during construction.',
          'EL613 and EL614 count toward workload. Their platform alternatives are outside the three checks.',
        ]
      : [
          'January 6 is a hypothetical second night. Confirm that a crew and a work window are available.',
        ]),
    'Check staffing, duration, work sequencing, other outages and train service with operations.',
    'A modeled path does not establish that a station or a passenger journey is accessible.',
  ]
}
function reviewedRecord(mode: Ask['mode']) {
  for (const entry of recordings) {
    const parsed = records.safeParse(entry)
    if (!parsed.success || parsed.data.mode !== mode) continue
    const d = parsed.data.events.at(-1)!.decision
    if (d.action === 'resolve' && !d.extraLocks.length && !confirm(mode, d).length)
      return { info: parsed.data, d }
  }
}
export async function analyze(input: Ask, hooks: Hooks = {}): Promise<Analysis> {
  const clock = performance.now(),
    steps: Step[] = []
  const db = hooks.db || store
  const at = new Date().toISOString(),
    id = randomUUID()
  const meter = { input: 0, output: 0 }
  let state: RequestState = {
    mode: input.mode,
    locks: [...input.locks].sort(),
    faults: [...input.faults].sort((a, b) => a.id - b.id || a.night - b.night),
  }
  const announce: Notify = (s) => {
    steps.push(s)
    hooks.notify?.(s)
  }
  const log = (tool: string, detail: string, start: number, status: Step['status'] = 'ok') =>
    announce({ tool, detail, ms: ms(start), status })
  let inference: Analysis['inference'] = 'Rules',
    model: string | undefined,
    capturedAt: string | undefined
  let edges: Analysis['edges'] = []
  let proof: Certificate | undefined
  const finish = async (
    status: Analysis['status'],
    outcome: string,
    summary: string,
    solution: Solution | null = null
  ): Promise<Analysis> => {
    const start = performance.now()
    const unknowns = limits(input.mode)
    const rejected = solution ? rejectedOptions(state, solution) : []
    log(
      'generateReport',
      outcome +
        '. ' +
        (solution ? 'Trace, sources and constraint checks attached.' : 'No proposal generated.'),
      start,
      status === 'verified' ? 'ok' : 'review'
    )
    const run: Analysis = {
      id,
      at,
      proof,
      dataset: snapshot,
      state,
      steps,
      status,
      outcome,
      summary,
      edges,
      solution,
      unknowns,
      rejected,
      inference,
      model,
      capturedAt,
      ms: ms(clock),
      stored: false,
    }
    if (meter.input || meter.output) run.usage = meter
    if (db.hasStorage && !hooks.signal?.aborted) {
      try {
        if (await db.reserve('runs:' + at.slice(0, 10), 1800))
          run.stored = await db.record({ ...run, stored: true })
      } catch {
        run.stored = false
      }
    }
    return run
  }
  const config = cases[state.mode]
  const rows = jobs.filter((j) => config.ids.includes(+j.equipment.slice(2)))
  log(
    'getMaintenance',
    rows.length +
      ' MTA jobs in complex 601. ' +
      (input.mode === 'challenge'
        ? 'Jan 5 with an assumed Jan 6 slot.'
        : 'Jan 5, 11 and 19 with fixed counts of 3, 2 and 4.'),
    clock
  )
  const start = performance.now()
  const text = interpret(input)
  if (text.question) {
    log(
      'inspectEquipment',
      'Ambiguous or unsupported constraint. Original locks preserved.',
      start,
      'review'
    )
    return finish('clarify', 'Clarification needed', text.question)
  }
  const proposedState = addLocks(state, text.locks)
  const reference = reviewEdges(state.mode)
  log(
    'inspectEquipment',
    reference.length +
      ' source notices, matched by station and origin. ' +
      (text.directional ? 'Direction resolved from inventory. ' : '') +
      (text.locks.length
        ? 'Requested locks on ' + text.locks.map(label).join(', ') + '.'
        : 'Existing locks kept.'),
    start
  )
  const provider = liveProvider()
  const available =
    hooks.model !== undefined ? hooks.model : provider ? { name: modelFor(provider), run: null } : null
  let approved: Decision | undefined
  if (input.live && available) {
    const signal = AbortSignal.any([AbortSignal.timeout(19500), ...(hooks.signal ? [hooks.signal] : [])])
    const key = store.digest(
      JSON.stringify(['agent-v7', snapshot, available.name, state, input.request.toLowerCase()])
    )
    const lookupStart = performance.now()
    const cached = await db.lookup(key).catch(() => undefined)
    const parsed = decision.safeParse(cached)
    if (
      parsed.success &&
      parsed.data.action === 'resolve' &&
      !parsed.data.inspect.length &&
      matchLocks(parsed.data, text.locks) &&
      !confirm(state.mode, parsed.data).length
    ) {
      inference = 'Cache'
      model = available.name
      approved = parsed.data
      log(
        'extractDependencies',
        'Cached model decision for these inputs. Rechecked every source and constraint.',
        lookupStart
      )
    } else {
      // Tolerate unavailable storage by declining inference. Every paid attempt is
      // also counted atomically in decide(), including retries and evaluations.
      const window = Math.floor(Date.now() / 900000)
      const client = store.digest(window + '-' + (hooks.client || 'local')).slice(0, 28)
      const allowed =
        !!hooks.model || (await db.reserve('session:' + window + ':' + client, 16).catch(() => false))
      if (allowed && !signal.aborted) {
        const run = available.run || inspector(provider!, meter, signal)
        const check = await investigate(input, text.locks, run, announce, signal)
        if (check.decision) {
          inference = available.name.includes('claude') ? 'Claude' : 'Gemma'
          model = available.name
          if (check.decision.action === 'clarify')
            return finish(
              'clarify',
              'Clarification needed',
              'Please confirm which job stays fixed with a lock button, then clear the instruction and try again.'
            )
          approved = check.decision
          await db.cache(key, approved).catch(() => undefined)
        }
      } else
        log(
          'extractDependencies',
          'Live allowance unavailable. Checking the recorded evidence.',
          lookupStart,
          'review'
        )
    }
  }
  if (!approved) {
    const fallback = performance.now()
    const replay = reviewedRecord(state.mode)
    if (replay) {
      inference = 'Replay'
      model = replay.info.model
      capturedAt = replay.info.at
      approved = { ...replay.d, extraLocks: text.locks }
      log(
        'extractDependencies',
        'Rechecked ' +
          approved.dependencies.length +
          ' recorded model routes. New constraints use the local parser. The search runs from scratch.',
        fallback
      )
    } else {
      approved = grounded(state.mode, text.locks)
      log(
        'extractDependencies',
        'Matched instructions by origin and destination using local rules. No model decision used.',
        fallback
      )
    }
  }
  const simulation = performance.now()
  if (confirm(input.mode, approved).length || !matchLocks(approved, text.locks)) {
    log(
      'simulateOutages',
      'The evidence and the requested constraints do not agree.',
      simulation,
      'blocked'
    )
    return finish(
      'withheld',
      'Proposal withheld',
      'Check the original notices and confirm missing connections before replanning.'
    )
  }
  state = proposedState
  edges = approved.dependencies.map((d) => ({
    ...reference.find((e) => e.source === d.source)!,
    via: d.via,
  }))
  const graph = graphFor(state.mode, approved)
  const failed = conflicts(graph, graph.original, state.faults)
  log(
    'simulateOutages',
    failed.length
      ? failed.map((x) => x.title + ' · Jan ' + x.night).join(' / ')
      : 'No modeled conflicts in the original plan.',
    simulation,
    failed.length ? 'review' : 'ok'
  )
  const search = performance.now()
  let solution: Solution
  try {
    solution = optimizeSchedule(state, graph)
  } catch {
    log(
      'verifyProposal',
      'The independent checks disagree with the proposed schedule.',
      search,
      'blocked'
    )
    return finish(
      'withheld',
      'Proposal withheld',
      'The independent verifier rejected this schedule. Investigate the source data.'
    )
  }
  log(
    'optimizeSchedule',
    solution.total.toLocaleString('en-US') +
      ' schedules searched. ' +
      solution.eligible +
      ' respect locks. ' +
      solution.valid +
      ' satisfy every check.',
    search
  )
  const checkStart = performance.now()
  try {
    proof = certify(state, solution)
  } catch {
    log('verifyProposal', 'Independent schedule counts or constraints disagree.', checkStart, 'blocked')
    return finish(
      'withheld',
      'Proposal withheld',
      'The second search disagreed. Check the source records and constraints.'
    )
  }
  if (!solution.proposal) {
    log(
      'verifyProposal',
      'An independent enumeration confirmed no plan fits. All locks and assumed outages remain in force.',
      checkStart,
      'blocked'
    )
    return finish('impossible', 'No feasible schedule', describe(state, solution), solution)
  }
  log(
    'verifyProposal',
    'A second search confirmed the minimum of ' +
      solution.moves +
      ' and verified all ' +
      (solution.alternatives.length + 1) +
      ' displayed options.',
    checkStart
  )
  return finish(
    'verified',
    solution.moves + ' job' + (solution.moves === 1 ? '' : 's') + ' to move',
    describe(state, solution),
    solution
  )
}
