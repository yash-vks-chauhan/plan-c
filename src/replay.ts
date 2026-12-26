import raw from '../data/history.json'
export type ArchiveEvent = {
  at: string
  id: string
  state: 'reported' | 'unlisted'
  event: string
  reason: string
  incident: string
  rowId: string
}
export type HistoryCase = {
  key: string
  planned: { id: string; start: string; end: string; observedAt: string; rowId: string }[]
  start: string
  end: string
  ids: string[]
  events: ArchiveEvent[]
  source: string
  inventory: string
  directions: Record<string, { instructions: string; observedAt: string; rowId: string }>
}
type Story = HistoryCase & {
  name: string
  date: string
  reason: string
  primary: string[]
  backup: string[][]
}
export const historyCases: Story[] = (raw as unknown as HistoryCase[]).map((c) => {
  const times = c.key.startsWith('times')
  return {
    ...c,
    name: times ? 'Times Sq–42 St' : c.key === 'sixth' ? '14 St / 6 Av' : '181 St',
    date: (
      { 'times-oct': 'Oct 25', 'times-dec': 'Dec 6', sixth: 'Oct 22', heights: 'Dec 5' } as Record<
        string,
        string
      >
    )[c.key],
    reason: times
      ? 'Street entrances with reciprocal backup instructions'
      : c.key === 'sixth'
        ? 'Exits from the lower mezzanine when EL612 is out'
        : 'Opposite-direction alternatives from the mezzanine',
    primary: c.key === 'sixth' ? ['EL612'] : c.ids,
    backup: times
      ? [['EL231X'], ['EL619']]
      : c.key === 'sixth'
        ? [['EL612'], ['EL610', 'EL609', 'EL611'], ['EL615']]
        : [['EL517'], ['EL518']],
  }
})
export function replayAt(story: Story, time: number) {
  const active = new Map<string, ArchiveEvent>()
  for (const e of story.events) {
    if (Date.parse(e.at) > time) continue
    const k = e.id + '/' + e.incident
    if (e.state === 'reported') active.set(k, e)
    else active.delete(k)
  }
  const out = [...new Set([...active.values()].map((e) => e.id))]
  const remaining = story.backup.filter((p) => p.every((i) => !out.includes(i)))
  const affected =
    story.key === 'sixth'
      ? out.includes('EL612') && out.some((i) => ['EL610', 'EL611', 'EL609'].includes(i))
      : remaining.length === 0
  return { out, remaining, affected, events: [...active.values()] }
}
export function intervals(story: Story) {
  const t0 = Date.parse(story.start),
    t1 = Date.parse(story.end)
  const ts = [
    ...new Set([t0, t1, ...story.events.map((e) => Date.parse(e.at)).filter((t) => t >= t0 && t <= t1)]),
  ].sort((a, b) => a - b)
  return ts.slice(0, -1).map((start, i) => ({ start, end: ts[i + 1], ...replayAt(story, start) }))
}
export function overlap(story: Story) {
  const parts = intervals(story).filter((x) => x.affected)
  return {
    ms: parts.reduce((n, x) => n + x.end - x.start, 0),
    start: parts[0]?.start ?? Date.parse(story.start),
    end: parts.at(-1)?.end ?? Date.parse(story.end),
  }
}
