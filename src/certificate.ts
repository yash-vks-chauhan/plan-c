import {
  cases,
  validateState,
  verifyProposal,
  type RequestState,
  type Schedule,
  type Solution,
} from './engine'

export type Certificate = {
  assignments: number
  counts: { moves: number; eligible: number; valid: number }[]
  minimumDays: number | null
}
type Entry = { different: number; count: number; days: number; ok: boolean }

// Independent enumeration. Assign a digit to each job, then count jobs on
// each date. Never call the graph traversal or the searcher's recursion.
const verified = new Map<string, Entry[]>()
function assignments(state: RequestState) {
  const c = cases[state.mode]
  const size = c.nights.length ** c.ids.length
  const key =
    state.mode +
    ':' +
    state.faults
      .map((f) => f.id + '-' + f.night)
      .sort()
      .join(',')
  const cached = verified.get(key)
  if (cached) return { size, records: cached }
  const records: Entry[] = []
  const test = { ...state, locks: [] }
  for (let ordinal = 0; ordinal < size; ordinal++) {
    const s: Schedule = {}
    const counts = c.nights.map(() => 0)
    let number = ordinal,
      different = 0,
      count = 0,
      days = 0
    for (const [i, id] of c.ids.entries()) {
      const index = number % c.nights.length
      number = Math.floor(number / c.nights.length)
      s[id] = c.nights[index]
      counts[index]++
      if (s[id] !== c.original[id]) {
        different |= 1 << i
        count++
        days += Math.abs(s[id] - c.original[id])
      }
    }
    if (c.capacities?.some((cap, i) => cap !== counts[i])) continue
    records.push({ different, count, days, ok: verifyProposal(test, s).ok })
  }
  // Finite hot set only. Never keep an unbounded cache of user selections.
  if (state.faults.length < 2) verified.set(key, records)
  return { size, records }
}
export function certify(state: RequestState, result: Solution): Certificate {
  validateState(state)
  const c = cases[state.mode]
  const { size, records } = assignments(state)
  const counts = Array.from({ length: c.ids.length + 1 }, (_, moves) => ({
    moves,
    eligible: 0,
    valid: 0,
  }))
  const mask = state.locks.reduce((m, id) => m | (1 << c.ids.indexOf(id)), 0)
  let min = Infinity,
    days = Infinity,
    eligible = 0,
    valid = 0
  for (const x of records) {
    if (x.different & mask) continue
    counts[x.count].eligible++
    eligible++
    if (!x.ok) continue
    valid++
    counts[x.count].valid++
    if (x.count < min) {
      min = x.count
      days = x.days
    } else if (x.count === min) days = Math.min(days, x.days)
  }
  const best = valid ? min : null
  const ties = valid ? counts[min].valid : 0
  if (
    result.total !== records.length ||
    result.eligible !== eligible ||
    result.valid !== valid ||
    result.moves !== best ||
    result.optima !== ties ||
    !!result.proposal !== !!valid
  )
    throw Error('Independent counts disagree')
  const shown = result.proposal ? [result.proposal, ...result.alternatives] : result.alternatives
  if (
    shown.length !== Math.min(6, ties) ||
    new Set(shown.map((s) => c.ids.map((id) => s[id]).join(','))).size !== shown.length
  )
    throw Error('Unexpected options')
  for (const [i, s] of shown.entries()) {
    const moved = c.ids.filter((id) => s[id] !== c.original[id])
    if (!verifyProposal(state, s).ok || moved.length !== best) throw Error('Unverified alternative')
    if (
      i === 0 &&
      (moved.join() !== result.moved.join() ||
        moved.reduce((sum, id) => sum + Math.abs(s[id] - c.original[id]), 0) !== days)
    )
      throw Error('Unexpected tie break')
  }
  return { assignments: size, counts, minimumDays: valid ? days : null }
}
