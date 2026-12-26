import { decision, inspectIds, type Decision } from './investigation'
import type { Ask, Step } from './contracts'
import { confirm } from './grounding'
import { label, snapshot } from './engine'
import { z } from 'zod'

export const records = z.object({
  model: z.string(),
  at: z.string(),
  snapshot: z.literal(snapshot),
  mode: z.enum(['challenge', 'planner']),
  meter: z.object({ input: z.number(), output: z.number() }),
  events: z
    .array(z.object({ decision, ms: z.number() }))
    .min(1)
    .max(3),
})
export type Recording = z.infer<typeof records>
export type Review = (input: Ask, more: string[], warning: string) => Promise<Decision>
export type Notify = (step: Step) => void
export const matchLocks = (d: Decision, locks: number[]) =>
  d.extraLocks.length === locks.length && [...d.extraLocks].sort().join() === [...locks].sort().join()
export const ms = (start: number) => Math.max(0, Math.round((performance.now() - start) * 10) / 10)

export async function investigate(
  input: Ask,
  extraLocks: number[],
  ask: Review,
  notify: Notify,
  signal: AbortSignal
) {
  const ids = inspectIds(input.mode)
  const events: Recording['events'] = []
  let directory: string[] = [],
    correction = ''
  for (let i = 0; i < 3 && !signal.aborted; i++) {
    const start = performance.now()
    let d: Decision
    try {
      d = decision.parse(await ask(input, directory, correction))
      if (signal.aborted) throw Error('Timed out')
    } catch (err) {
      const retry =
        i === 0 &&
        !signal.aborted &&
        err instanceof Error &&
        err.message !== 'Inference cap' &&
        !/HTTP (401|403|429)/.test(err.message)
      notify({
        tool: 'extractDependencies',
        detail: retry
          ? 'Invalid or unavailable response. Retrying once.'
          : 'Live review unavailable. No unchecked response accepted.',
        ms: ms(start),
        status: retry ? 'retry' : 'review',
      })
      if (!retry) break
      continue
    }
    events.push({ decision: d, ms: ms(start) })
    if (d.action === 'clarify') {
      notify({
        tool: 'extractDependencies',
        detail: 'The model requested a clearer instruction.',
        status: 'review',
        ms: ms(start),
      })
      return { decision: d, events }
    }
    if (d.action === 'inspect') {
      const requested = [...new Set(d.inspect)].filter(
        (id) => ids.includes(id) && !directory.includes(id)
      )
      if (requested.length === 0 || requested.length !== d.inspect.length) {
        correction =
          'Request only uninspected local equipment. Known sources are ' + ids.join(', ') + '.'
        notify({
          tool: 'inspectEquipment',
          detail: 'Unknown or repeated lookup rejected.',
          ms: ms(start),
          status: 'retry',
        })
      } else {
        directory = [...directory, ...requested]
        notify({
          tool: 'inspectEquipment',
          detail:
            'Model requested inventory for ' +
            requested.join(', ') +
            '. Returned the matching local descriptions.',
          ms: ms(start),
          status: 'ok',
        })
        correction =
          'Inspect the supplied inventory and resolve every notice. Use the full exit chain where required.'
      }
      continue
    }
    const validation = performance.now()
    const errors = confirm(input.mode, d)
    if (d.inspect.length) errors.push('unrequested inventory')
    if (!matchLocks(d, extraLocks)) errors.push('operator constraints')
    if (!errors.length) {
      if (input.mode === 'planner') {
        notify({
          tool: 'inspectEquipment',
          detail:
            'Matched the two boarding directions to the local inventory. Downtown uses EL617 and uptown uses EL616. Operator confirmation required.',
          status: 'review',
          ms: ms(validation),
        })
      }
      notify({
        tool: 'extractDependencies',
        detail:
          d.dependencies.length +
          ' routes agree with their source clauses and local equipment. ' +
          (extraLocks.length
            ? 'Keep ' + extraLocks.map(label).join(', ') + ' fixed.'
            : 'No extra locks requested.'),
        ms: ms(start),
        status: 'ok',
      })
      return { decision: d, events }
    }
    correction =
      'Incomplete or conflicting evidence. Check ' +
      (errors.join(', ') || 'the operator locks') +
      '. Resolve every notice using only the origin and goal. Include BOTH elevators for a two-lift exit. Use the directory for directions. Clear inspect when resolving.'
    directory = ids
    notify({
      tool: 'extractDependencies',
      detail:
        'Rejected a mismatch in ' +
        (errors.join(', ') || 'operator constraints') +
        '. ' +
        (i < 2 ? 'Rechecking with inventory.' : 'No unverified output used.'),
      ms: ms(start),
      status: 'retry',
    })
  }
  return { decision: null, events }
}
