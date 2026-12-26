import { expect, test } from 'vitest'
import { historyCases, overlap, replayAt } from '../src/replay'
import { incidentAt, incidentKind, reading, passing, replayPath } from '../src/incident'

test('cutaway elevators change on their archive event boundaries, independently of the illustrated trains', () => {
  for (const [i, c] of historyCases.entries()) {
    expect(replayPath('#replay/' + c.key + '/scene')).toEqual({ index: i, archive: true })
    expect(replayPath('#replay/' + c.key)).toEqual({ index: i, archive: false })
    const kind = incidentKind(c),
      start = Date.parse(c.start),
      end = Date.parse(c.end)
    if (c.key === 'sixth') {
      expect(incidentAt(c, start)).toBeNull()
      continue
    }
    expect(kind).toBe(c.key === 'heights' ? 'heights' : 'times')
    const range = overlap(c)
    expect(incidentAt(c, range.start - 1)?.affected).toBe(false)
    expect(incidentAt(c, range.start)?.affected).toBe(true)
    expect(incidentAt(c, range.end - 1)?.affected).toBe(true)
    expect(incidentAt(c, range.end)?.affected).toBe(false)
    expect(incidentAt(c, start - 100)?.fraction).toBe(0)
    expect(incidentAt(c, end + 100)?.fraction).toBe(1)
    const scene = incidentAt(c, range.start)!
    expect(reading(scene, 'station').title).toBe('Both backups reported out')
    expect(reading(scene, 'train').body).toContain('Illustrative weekday service')
    expect(reading(scene, 'left').title).toContain(scene.lifts[0].id)
    expect(reading(scene, 'right').title).toContain(scene.lifts[1].id)
    for (const ev of c.events)
      for (const dt of [-1, 0, 1]) {
        const t = Date.parse(ev.at) + dt
        const model = incidentAt(c, t)!
        expect(
          model.lifts
            .filter((l) => l.listed)
            .map((l) => l.id)
            .sort()
        ).toEqual(replayAt(c, t).out.sort())
        for (const lift of model.lifts) expect(!!lift.report).toBe(lift.listed)
      }
  }
  expect(replayPath('#replay/not-an-incident/scene').archive).toBe(false)
})
test('the example A trains have different directions and separate platform clocks', () => {
  const a = passing('uptown', 0.337)!,
    b = passing('downtown', 0.337)!
  expect(a.west).not.toBe(b.west)
  expect(a.opened).toBeGreaterThan(b.opened)
  expect(passing('seven', 0.337)!.opened).toBe(1)
  expect(passing('downtown', 0.772)!.opened).toBe(1)
})
