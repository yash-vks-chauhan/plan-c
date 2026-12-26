import { historyCases, replayAt } from './replay'
import { clamp } from './corridor'
import { scheduled, sceneRun, timetable } from './service'

// The historical clock belongs exclusively to the outage archive.
// The dioramas compress space, and animate independent sample services
// alongside it. No vehicle positions are inferred from the incident date.
type Story = (typeof historyCases)[number]
export type LocationKind = 'times' | 'heights'
export type IncidentCamera = 'station' | 'left' | 'right' | 'train'
export const pairs = {
  times: [
    { id: 'EL231X', near: '7 Av & 42 St', corner: 'Southeast corner', caption: 'Street to mezzanine' },
    {
      id: 'EL619',
      near: 'Broadway & 43 St',
      corner: 'Northwest corner',
      caption: 'Street to mezzanine',
    },
  ],
  heights: [
    { id: 'EL517', near: 'Uptown A', corner: 'To Inwood–207 St', caption: 'Mezzanine to platform' },
    { id: 'EL518', near: 'Downtown A', corner: 'To Brooklyn', caption: 'Mezzanine to platform' },
  ],
} as const
export function replayPath(hash: string) {
  const [, id, view] = hash.replace(/^#/, '').split('/')
  const index = historyCases.findIndex((c) => c.key === id)
  return { index: Math.max(0, index), archive: index >= 0 && view === 'scene' }
}
export function incidentKind(story: Story): LocationKind | null {
  if (story.key.startsWith('times')) return 'times'
  return story.key === 'heights' ? 'heights' : null
}
export function incidentAt(story: Story, time: number) {
  const kind = incidentKind(story)
  if (!kind) return null
  const start = Date.parse(story.start),
    end = Date.parse(story.end)
  const { out, affected, events } = replayAt(story, time)
  const fraction = clamp((time - start) / (end - start), 0, 1)
  const lifts = pairs[kind].map((location, index) => ({
    ...location,
    report: events.find((e) => e.id === location.id),
    other: pairs[kind][1 - index].id,
    listed: out.includes(location.id),
  }))
  return { kind, lifts, fraction, affected, route: kind === 'times' ? '7' : 'A' }
}
export type Incident = NonNullable<ReturnType<typeof incidentAt>>
function example(section: 'broadway' | 'heights', direction: number) {
  const center = timetable[section].metres[1]
  const chosen = sceneRun(section, center, direction)
  if (!chosen) throw Error('Missing weekday sample for ' + section)
  const [, at] = chosen.run.calls.find(([i]) => i === 1)!
  return { run: chosen.run, at, center }
}
const samples = {
  seven: example('broadway', 1),
  uptown: example('heights', -1),
  downtown: example('heights', 1),
}
// The two 181 St calls are independent illustrations of opposite
// directions. They are not evidence of a connection or transfer time.
export function passing(key: keyof typeof samples, t: number) {
  const { run, at, center } = samples[key]
  const delay = key === 'downtown' ? 16 : 0
  const car = scheduled(run, at + t * 42 - 9.3 - delay)
  if (!car) return null
  const x = (car.d - center) * 0.536
  return { x, west: run.sign === 1, opened: car.doors, k: t * 42 }
}
export function reading(incident: Incident, camera: IncidentCamera) {
  const lift = incident.lifts[camera === 'left' ? 0 : 1]
  if (camera === 'left' || camera === 'right') {
    return {
      title: lift.id + ' · ' + lift.near,
      body:
        lift.corner +
        ' · ' +
        (lift.report ? 'Reported out · ' + lift.report.reason : 'No active listing') +
        '. Named backup ' +
        lift.other +
        '.',
    }
  }
  if (camera === 'train')
    return {
      title: incident.kind === 'times' ? '7 train · Times Sq–42 St' : 'A trains · 181 St',
      body: 'Illustrative weekday service. The archive records elevator reports only.',
    }
  return {
    title: incident.affected
      ? 'Both backups reported out'
      : incident.lifts.filter((l) => l.listed).length + ' of 2 elevators reported out',
    body: incident.affected
      ? 'Both notices point to a lift on the outage list.'
      : 'A missing listing does not confirm working access.',
  }
}
