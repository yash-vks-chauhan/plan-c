import upcoming from '../data/upcoming.json'
import inventory from '../data/equipment.json'

export type Mode = 'challenge' | 'planner'
export type Schedule = Record<number, number>
export type Rule = {
  key: 'exit' | 'cross' | 'turn'
  title: string
  paths: number[][]
  sources: number[]
  detail: string
  kind: 'Documented' | 'Inferred'
}
export type Fault = { id: number; night: number }
export type RequestState = { mode: Mode; locks: number[]; faults: Fault[] }
export type Case = {
  mode: Mode
  ids: number[]
  nights: number[]
  original: Schedule
  rules: Rule[]
  capacities: number[] | null
}
export const stamp = '2026-12-26T04:54:08Z'
export const snapshot = 'nyc-2026-12-26.1'
export const nyDate = (stamp: string | number, format: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { ...format, timeZone: 'America/New_York' }).format(new Date(stamp))
export const fmtTime = (stamp: string | number) =>
  nyDate(stamp, { hour: 'numeric', minute: '2-digit', second: '2-digit' })
export const jobs = upcoming.filter((j) =>
  inventory.some((r) => r.station_complex_mrn === '601' && r.equipment_code === j.equipment)
)
export const sourceFor = (id: number | string) =>
  inventory.find((r) => r.equipment_code === (String(id).startsWith('EL') ? String(id) : 'EL' + id))
export const label = (id: number) => 'EL' + id
export const assetNames: Record<number, string> = {
  609: 'To uptown F/M',
  610: 'To downtown F/M',
  611: '14 St & 6 Av · NE',
  612: '14 St & 6 Av · NW',
  613: 'Downtown F/M',
  614: 'Uptown F/M',
  615: '14 St & 7 Av · SW',
  616: 'Uptown 1/2/3',
  617: 'Downtown 1/2/3',
}
const plan: Schedule = {}
for (const row of jobs) {
  const id = Number(row.equipment.slice(2))
  const parts = row.outagedate.split(' ')[0].split('/')
  if (plan[id] || parts[0] !== '01' || parts[2] !== '2027')
    throw new Error('Unexpected snapshot. Review before publishing.')
  plan[id] = Number(parts[1])
}
const nights = [...new Set(Object.values(plan))].sort((a, b) => a - b)
const ids = Object.keys(plan).map(Number)
export const rules: Rule[] = [
  {
    key: 'exit',
    title: 'L platform to street',
    paths: [
      [609, 611],
      [610, 612],
    ],
    sources: [610, 609],
    kind: 'Documented',
    detail:
      'An exit needs two working lifts. EL609 connects to EL611. EL610 connects to EL612. Keep at least one complete pair outside the work window.',
  },
  {
    key: 'cross',
    title: 'West mezzanine exit',
    paths: [[612], [615]],
    sources: [615, 612],
    kind: 'Documented',
    detail:
      'EL615 directs people on the mezzanine toward EL612. EL612 also lists the passageway to EL615. Keep one of these two specified exits outside the work window.',
  },
  {
    key: 'turn',
    title: 'Opposite-direction transfer',
    paths: [[616], [617]],
    sources: [617, 616],
    kind: 'Inferred',
    detail:
      'Each 1/2/3 notice suggests boarding in the opposite direction. The inventory maps the two directions to EL616 and EL617. Their separation is a planning assumption that an operator must confirm.',
  },
]
const first = ids.filter((i) => plan[i] === nights[0])
export const cases: Record<Mode, Case> = {
  challenge: {
    mode: 'challenge',
    ids: first,
    nights: [5, 6],
    original: Object.fromEntries(first.map((i) => [i, 5])),
    rules: rules.slice(0, 1),
    capacities: null,
  },
  planner: {
    mode: 'planner',
    ids,
    nights,
    original: plan,
    rules,
    capacities: nights.map((d) => ids.filter((id) => plan[id] === d).length),
  },
}
export const initialState = (mode: Mode): RequestState => ({ mode, locks: [], faults: [] })
export const allAssets = (mode: Mode) =>
  [...new Set([...cases[mode].ids, ...cases[mode].rules.flatMap((r) => r.paths.flat())])].sort(
    (a, b) => a - b
  )
export const changes = (c: Case, s: Schedule) => c.ids.filter((i) => s[i] !== c.original[i])
export const busy = (s: Schedule, id: number, night: number, faults: Fault[] = []) =>
  s[id] === night || faults.some((f) => f.night === night && f.id === id)
export function checkNight(c: Case, s: Schedule, night: number, faults: Fault[] = []) {
  return c.rules.map((r) => ({
    ...r,
    clear: r.paths.filter((p) => p.every((id) => !busy(s, id, night, faults))),
    blocked: r.paths.map((p) => p.filter((id) => busy(s, id, night, faults))),
  }))
}
export function conflicts(c: Case, s: Schedule, faults: Fault[] = []) {
  return c.nights.flatMap((night) =>
    checkNight(c, s, night, faults)
      .filter((r) => !r.clear.length)
      .map((r) => ({ night, rule: r.key, title: r.title, blocked: r.blocked }))
  )
}
export function validateState(input: RequestState) {
  const c = cases[input.mode]
  if (
    !c ||
    new Set(input.locks).size !== input.locks.length ||
    input.locks.some((i) => !c.ids.includes(i))
  )
    throw Error('Choose a scheduled job in this scenario.')
  const assets = allAssets(input.mode)
  if (
    input.faults.some((f) => !assets.includes(f.id) || !c.nights.includes(f.night)) ||
    new Set(input.faults.map((f) => f.id + '-' + f.night)).size !== input.faults.length
  )
    throw Error('Invalid or repeated outage.')
}
// Separate verifier. Direct predicates do not use the graph traversal or search.
export function verifyProposal(input: RequestState, s: Schedule) {
  validateState(input)
  const c = cases[input.mode]
  const errors: string[] = []
  if (Object.keys(s).length !== c.ids.length || c.ids.some((id) => !c.nights.includes(s[id])))
    errors.push('Unexpected job or date')
  for (const i of input.locks) if (c.original[i] !== s[i]) errors.push('EL' + i + ' was locked')
  for (const [index, night] of c.nights.entries()) {
    if (c.capacities && c.ids.filter((i) => s[i] === night).length !== c.capacities[index])
      errors.push('Job count changed on Jan ' + night)
    const down = new Set([
      ...c.ids.filter((id) => s[id] === night),
      ...input.faults.filter((f) => f.night === night).map((f) => f.id),
    ])
    if ((down.has(609) || down.has(611)) && (down.has(610) || down.has(612)))
      errors.push('Both exit chains affected on Jan ' + night)
    if (c.mode === 'planner') {
      if (down.has(612) && down.has(615)) errors.push('Both west exits affected on Jan ' + night)
      if (down.has(616) && down.has(617)) errors.push('Both 1/2/3 directions affected on Jan ' + night)
    }
  }
  return { ok: errors.length === 0, errors }
}
type Candidate = { s: Schedule; moved: number[]; days: number; breaks: boolean }
const memo: Partial<Record<Mode, Candidate[]>> = {}
export function enumerate(mode: Mode, c: Case = cases[mode]): Candidate[] {
  const reusable = c === cases[mode] || JSON.stringify(c) === JSON.stringify(cases[mode])
  if (reusable && memo[mode]) return memo[mode]!
  const s: Schedule = {},
    result: Candidate[] = []
  const remain = c.capacities ? [...c.capacities] : c.nights.map(() => c.ids.length)
  function visit(i: number) {
    if (i === c.ids.length) {
      const moved = changes(c, s)
      result.push({
        s: { ...s },
        moved,
        days: moved.reduce((t, j) => t + Math.abs(c.original[j] - s[j]), 0),
        breaks: !!conflicts(c, s).length,
      })
      return
    }
    for (const [k, night] of c.nights.entries())
      if (remain[k]) {
        s[c.ids[i]] = night
        remain[k]--
        visit(i + 1)
        remain[k]++
      }
  }
  visit(0)
  // Stable ties in ascending job and date order. Never suppress alternative optima.
  result.sort((a, b) => a.moved.length - b.moved.length || a.days - b.days)
  if (reusable) memo[mode] = result
  return result
}
const faultMemo = new Map<string, Candidate[]>()
function candidates(input: RequestState, c: Case, all: Candidate[]) {
  const key = input.mode + ':' + input.faults.map((f) => f.id + '-' + f.night).join(',')
  const reusable = input.faults.length <= 1 && all === memo[input.mode]
  const old = reusable && faultMemo.get(key)
  if (old) return old
  const keep = all.filter(
    (x) => !x.breaks && (!input.faults.length || !conflicts(c, x.s, input.faults).length)
  )
  if (reusable) faultMemo.set(key, keep)
  return keep
}
export function optimizeSchedule(input: RequestState, c: Case = cases[input.mode]) {
  validateState(input)
  const all = enumerate(input.mode, c)
  const feasible = candidates(input, c, all)
  const obey = (x: Candidate) => x.moved.every((i) => !input.locks.includes(i))
  const allowed = feasible.filter(obey)
  const best = allowed.at(0)
  if (best && !verifyProposal(input, best.s).ok) throw Error('Verification mismatch. Withholding plan.')
  // If impossible, identify a minimum set of constraints to ask about. Never relax them in the answer.
  const unlock = best
    ? []
    : (feasible
        .map((x) => x.moved.filter((i) => input.locks.includes(i)))
        .sort((a, b) => a.length - b.length)[0] ?? [])
  const tied = best ? allowed.filter((x) => x.moved.length === best.moved.length) : []
  const singleFixes = best
    ? []
    : input.faults.filter((f) =>
        candidates({ ...input, faults: input.faults.filter((y) => y !== f) }, c, all).some(obey)
      )
  return {
    total: all.length,
    eligible: all.filter(obey).length,
    valid: allowed.length,
    optima: tied.length,
    moves: best?.moved.length ?? null,
    proposal: best?.s ?? null,
    moved: best?.moved ?? [],
    unlock,
    singleFixes,
    alternatives: tied.slice(1, 6).map((x) => x.s),
    before: conflicts(c, c.original, input.faults),
  }
}
export type Solution = ReturnType<typeof optimizeSchedule>
export function describe(input: RequestState, result: Solution) {
  if (result.proposal) {
    if (!result.moves) return 'The existing schedule passes the modeled checks.'
    const moves = result.moved.map((id) => 'EL' + id + ' to Jan ' + result.proposal![id]).join(', ')
    return (
      'Move ' +
      moves +
      '. ' +
      (input.mode === 'planner'
        ? 'Nightly job counts stay at 3, 2 and 4.'
        : 'At least one exit chain remains on each night.')
    )
  }
  if (result.unlock.length)
    return (
      'No plan fits. Consider unlocking ' +
      result.unlock.map(label).join(' and ') +
      ' and running again.'
    )
  if (result.singleFixes.length)
    return (
      'No plan fits. Review the simulated EL' +
      result.singleFixes[0].id +
      ' outage on Jan ' +
      result.singleFixes[0].night +
      '.'
    )
  return 'No plan fits. Revisit the outage assumptions or available work windows.'
}

export function rejectedOptions(state: RequestState, solution: Solution) {
  const c = cases[state.mode]
  if (state.mode === 'challenge')
    return c.ids
      .filter((id) => !solution.moved.includes(id) || solution.moves !== 1)
      .map((id) => {
        const errs = verifyProposal(state, { ...c.original, [id]: 6 }).errors
        return { id, reason: errs.join('. ') || 'No reduction in moves' }
      })
  // Force each recommended job to stay. These counterfactuals distinguish a
  // truly required move from a choice between multiple minimum-cost schedules.
  const investigate = solution.proposal ? solution.moved : state.locks
  return investigate.map((id) => {
    const locks = solution.proposal ? [...state.locks, id] : state.locks.filter((x) => x !== id)
    const other = optimizeSchedule({ ...state, locks })
    const prefix = solution.proposal
      ? 'Keeping ' + label(id) + ' fixed'
      : 'Releasing ' + label(id) + ' alone'
    return {
      id,
      reason:
        prefix +
        (other.moves === null
          ? ' leaves no feasible schedule.'
          : ' allows a minimum of ' + other.moves + ' changes.'),
    }
  })
}
