import { stressPlan, comparePlans } from './resilience'
import {
  cases,
  changes,
  checkNight,
  describe,
  rejectedOptions,
  jobs,
  label,
  nyDate,
  snapshot,
  stamp,
  verifyProposal,
  type Schedule,
} from './engine'
import { assetLink, urls } from './sources'
import type { Analysis } from './contracts'

export function selectedPlan(run: Analysis, option = 0) {
  const s = run.solution
  if (!s?.proposal) return null
  return [s.proposal, ...s.alternatives][option] ?? null
}
export function optionSummary(run: Analysis, option = 0) {
  const proposal = selectedPlan(run, option)
  if (!run.solution || !proposal) return run.summary
  const moved = changes(cases[run.state.mode], proposal)
  return describe(run.state, { ...run.solution, proposal, moved, moves: moved.length })
}
export function reportFor(run: Analysis, option = 0) {
  if (run.dataset !== snapshot) throw Error('Snapshot changed')
  const { state } = run,
    c = cases[state.mode]
  const s = selectedPlan(run, option)
  if (run.status === 'verified' && (!s || !verifyProposal(state, s).ok))
    throw Error('Cannot verify this option')
  const rows = c.ids.map((id) => ({
    job: label(id),
    sourceNight: c.original[id],
    proposalNight: s?.[id] ?? null,
    status: s ? (s[id] === c.original[id] ? 'Unchanged' : 'Move') : 'No proposal',
    locked: state.locks.includes(id),
    assumedOutages: state.faults.filter((f) => f.id === id).map((f) => f.night),
  }))
  const conflicts = run.solution?.before.map((f) => 'Jan ' + f.night + ' · ' + f.title) ?? []
  const nights = (schedule: Schedule) =>
    c.nights.flatMap((n) =>
      checkNight(c, schedule, n, state.faults).map((check) => ({
        night: n,
        journey: check.title,
        basis: check.kind,
        remaining:
          check.clear.map((p) => p.map(label).join(' → ')).join(' or ') || 'No complete alternative',
      }))
    )
  const other = run.solution?.proposal
    ? [run.solution.proposal, ...run.solution.alternatives].filter((_, i) => i !== option)
    : []
  const tests = run.solution
    ? {
        total: run.solution.total,
        feasible: run.solution.valid,
        eligible: run.solution.eligible,
        minMoves: run.solution.moves,
        optima: run.solution.optima,
      }
    : null
  const counterfactuals =
    option === 0 || !s || !run.solution
      ? run.rejected
      : rejectedOptions(state, { ...run.solution, proposal: s, moved: changes(c, s) })
  return {
    id: run.id,
    at: run.at,
    state,
    status: run.status,
    dataset: run.dataset,
    snapshotAt: stamp,
    model: run.model,
    inference: run.inference,
    capturedAt: run.capturedAt,
    usage: run.usage,
    title: 'Plan C · 14 St / 6 Av',
    scope:
      state.mode === 'challenge'
        ? 'Three jobs · hypothetical Jan 6 window'
        : 'Nine jobs · three scheduled windows',
    note: 'Planning simulation only. All dates refer to January 2027, 10 PM to 6 AM the next day in New York. Human review required.',
    outcome: run.outcome,
    summary: optionSummary(run, option),
    choice: s ? option + 1 : null,
    resilience:
      s && run.solution?.proposal
        ? {
            selected: stressPlan(state, s),
            comparison: comparePlans(state, [run.solution.proposal, ...run.solution.alternatives]),
            note: 'Extra single outages of modeled lifts outside work, one lift-night at a time. No probability implied.',
          }
        : null,
    conflicts,
    tests,
    proof: run.proof,
    rows,
    other,
    originalChecks: nights(c.original),
    proposalChecks: s ? nights(s) : [],
    counterfactuals,
    evidence: run.edges.map((e) => ({ ...e, url: assetLink(e.source) })),
    unknowns: run.unknowns,
    steps: run.steps,
    ms: run.ms,
    verification: s ? verifyProposal(state, s) : null,
    source: {
      feed: 'https://plan-c-transit.vercel.app/api/maintenance?kind=snapshot',
      inventory: urls.inventory,
      records: jobs.filter((j) => c.ids.map(label).includes(j.equipment)),
    },
  }
}
export type ReportData = ReturnType<typeof reportFor>
export function csv(report: ReportData) {
  const rows = [
    [
      'Elevator',
      'Published night (ET)',
      'Proposed night (ET)',
      'Status',
      'Locked',
      'Simulated outages (Jan 2027 ET)',
      'Run',
      'Snapshot',
      'Review',
    ],
    ...report.rows.map((row) => [
      row.job,
      '2027-01-' + String(row.sourceNight).padStart(2, '0'),
      row.proposalNight ? '2027-01-' + String(row.proposalNight).padStart(2, '0') : '',
      row.status,
      row.locked ? 'yes' : 'no',
      row.assumedOutages.join(', '),
      report.id,
      report.dataset,
      'Simulation only',
    ]),
  ]
  return (
    rows
      .map((row) => row.map((field) => '"' + field.replaceAll('"', '""') + '"').join(','))
      .join('\r\n') + '\r\n'
  )
}
export const reportDate = (t: string) =>
  nyDate(t, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) +
  ' ET'
