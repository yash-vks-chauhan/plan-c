import { cases, sourceFor, type Mode } from './engine'
import { material, relevant, type Question } from './knowledge'
import type { Decision } from './investigation'

// This parser deliberately covers a small set of English notice templates.
// Discard other origins first. EL619 uses "elevator 231X" without a prefix.
export function sentences(instructions: string, origin: string) {
  const sections = instructions.split(/(?=If you(?: are|['’]re) (?:on|in) the )/i)
  const prefix = origin.toLowerCase()
  return sections
    .find((s) => {
      const normalized = s
        .replace(/^If you(?: are|['’]re) (?:on|in) the /i, '')
        .split(/[:,]/)[0]
        .trim()
        .toLowerCase()
      return normalized === prefix || normalized === prefix + ' level'
    })
    ?.trim()
}
export function extract(q: Question) {
  const data = material(q)
  const selected = sentences(data.instructions || '', q.origin)
  if (!selected) return []
  const section = selected.split(/\bOr,\s*/i)
  const route = /passageway/.test(q.goal) ? section.find((s) => /passageway/i.test(s)) : section[0]
  if (!route) return []
  const focus = route.split(
    /\.\s+(?:For |Then, (?:either|take a |travel |transfer |follow |use elevators ))/i
  )[0]
  const local = new Set(data.inventory.map(([id]) => id))
  const ids = Array.from(
    focus.matchAll(/\b(?:EL|elevator\s+)(\d{3}X?)\b/gi),
    (m) => 'EL' + m[1].toUpperCase()
  ).filter((id) => local.has(id) && id !== q.asset)
  if (ids.length) return [...new Set(ids)]
  if (q.origin === 'mezzanine' && /opposite/i.test(q.goal)) {
    const direction = focus.match(/take an? (downtown|uptown) (1\/2\/3)/i)
    if (!direction) return []
    const byDirection = data.inventory.filter(
      ([id, notes]) =>
        id !== q.asset &&
        notes?.toLowerCase().includes(direction[1].toLowerCase()) &&
        notes?.includes(direction[2])
    )
    if (byDirection.length === 1) return [byDirection[0][0]]
  }
  return []
}
export function grounded(mode: Mode, locks: number[]): Decision {
  return {
    action: 'resolve',
    inspect: [],
    extraLocks: locks,
    dependencies: relevant(mode).map((q) => ({ source: q.asset, via: extract(q) })),
  }
}
// A model output missing a link, matching an unrelated branch or inventing a
// record cannot be used to feed the optimizer. Cross-check every notice.
export function confirm(mode: Mode, d: Decision) {
  const questions = relevant(mode)
  const errors = questions
    .filter((q) => {
      const matches = d.dependencies.filter((x) => x.source === q.asset)
      const current = extract(q)
      return (
        matches.length !== 1 ||
        !q.expected?.length ||
        matches[0].via.some((a) => !sourceFor(a)) ||
        current.join('/') !== q.expected.join('/') ||
        matches[0].via.join('/') !== current.join('/')
      )
    })
    .map((q) => q.asset)
  if (d.dependencies.length !== questions.length) errors.push('Record count')
  return errors
}

// Reconstruct each journey from validated edge IDs. The verifier in engine.ts
// uses different predicates and never receives this generated graph.
export function graphFor(mode: Mode, d: Decision) {
  if (d.action !== 'resolve' || confirm(mode, d).length) throw Error('Unsupported relationship')
  const blueprint = cases[mode]
  const rules = blueprint.rules.map((rule) => ({
    ...rule,
    paths: rule.sources.map((source) =>
      d.dependencies.find((x) => x.source === 'EL' + source)!.via.map((i) => Number(i.slice(2)))
    ),
  }))
  return { ...blueprint, rules }
}
