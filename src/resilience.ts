import {
  busy,
  cases,
  conflicts,
  verifyProposal,
  type RequestState,
  type Schedule,
  type Fault,
} from './engine'

export type Cell = Fault & { status: 'work' | 'out' | 'breaks' | 'holds'; journeys: string[] }

// An additional outage can occur on a lift that is currently outside work.
// Test only the lifts in the modeled paths. No incident probabilities implied.
export function stressPlan(input: RequestState, s: Schedule) {
  const c = cases[input.mode]
  if (!verifyProposal(input, s).ok) throw Error('A verified schedule is required')
  const ids = [...new Set(c.rules.flatMap((r) => r.paths.flat()))].sort((a, b) => a - b)
  const cells: Cell[] = c.nights.flatMap((night) =>
    ids.map((id): Cell => {
      if (busy(s, id, night, input.faults))
        return { id, night, status: s[id] === night ? 'work' : 'out', journeys: [] }
      const faults = [...input.faults, { id, night }]
      const journeys = conflicts(c, s, faults).map((r) => r.title)
      if (verifyProposal({ ...input, faults }, s).ok !== (journeys.length === 0))
        throw Error('Additional outage mismatch')
      return { id, night, status: journeys.length ? 'breaks' : 'holds', journeys }
    })
  )
  const outside = cells.filter((x) => x.status === 'holds' || x.status === 'breaks')
  const breaks = outside.filter((x) => x.status === 'breaks').length
  const days = c.ids.reduce((sum, id) => sum + Math.abs(s[id] - c.original[id]), 0)
  return { ids, cells, tested: outside.length, breaks, days }
}
export function comparePlans(input: RequestState, proposals: Schedule[]) {
  return proposals.map((proposal, index) => {
    const { tested, breaks, days } = stressPlan(input, proposal)
    return { choice: index + 1, tested, breaks, days }
  })
}
