import { PbfWriter } from 'pbf'
import { test, expect } from 'vitest'
import { loadArrivals, parseArrivals } from '../src/arrivals'
import { departures } from '../src/ticker'
import { ageStatus, stationNow } from '../src/ticker'
import { planRide } from '../src/ride'
import type { Feed } from '../src/contracts'
import fixture from '../data/upcoming.json'

const epoch = 1_800_000_000,
  now = epoch * 1000
type Prediction = {
  trip: string
  deleted?: boolean
  rel?: number
  route?: string
  skip?: number
  stop?: string
  arrival?: number
  departure?: number
}
function proto(rows: Prediction[], incrementality = 0, ts = epoch) {
  const q = new PbfWriter()
  q.writeMessage(
    1,
    (v, w) => {
      w.writeStringField(1, '2.0')
      w.writeVarintField(2, incrementality)
      w.writeVarintField(3, ts)
      w.writeStringField(1001, 'an extension')
    },
    0
  )
  for (const a of rows)
    q.writeMessage(
      2,
      (row, w) => {
        w.writeStringField(1, row.trip)
        if (row.deleted) w.writeBooleanField(2, true)
        w.writeMessage(
          3,
          (v, x) => {
            x.writeMessage(
              1,
              (m, y) => {
                y.writeStringField(1, m.trip)
                y.writeVarintField(4, m.rel ?? 0)
                y.writeStringField(5, m.route ?? 'L')
              },
              v
            )
            x.writeMessage(
              2,
              (m, y) => {
                if (m.arrival != null)
                  y.writeMessage(2, (n, z) => z.writeVarintField(2, ts + n), m.arrival)
                if (m.departure != null)
                  y.writeMessage(3, (n, z) => z.writeVarintField(2, ts + n), m.departure)
                y.writeStringField(4, m.stop ?? 'L02S')
                y.writeVarintField(5, m.skip ?? 0)
              },
              v
            )
            x.writeVarintField(4, ts)
          },
          row
        )
      },
      a
    )
  return q.finish()
}
const sample = proto([
  { trip: 'nyc1', arrival: 289, departure: 300 },
  { trip: 'nyc2', stop: 'L02N', arrival: 60 },
  { trip: 'nyc2', stop: 'L02N', arrival: 90 },
  { trip: 'nyc3', stop: 'L02S', departure: 40 },
  { trip: 'nyc4', stop: 'L03S', arrival: 10 },
  { trip: 'nyc5', skip: 1, arrival: 20 },
  { trip: 'nyc6', rel: 3, arrival: 30 },
  { trip: 'nyc7', deleted: true, arrival: 6 },
  { trip: 'nyc8', route: 'M', arrival: 30 },
  { trip: 'nyc9', arrival: 8951 },
  { trip: 'nyc10', arrival: -200 },
  { trip: 'nyc11', skip: 2, arrival: 19 },
  { trip: 'nyc12', rel: 7, arrival: 40 },
  { trip: 'nyc13' },
])
const fresh = parseArrivals(sample, now + 450)
const feed: Feed = {
  items: [
    { ...fixture[0], equipment: 'EL610', isupcomingoutage: 'Y' },
    { ...fixture[0], equipment: 'EL611', isupcomingoutage: 'N' },
  ],
  asOf: new Date(now).toISOString(),
  source: 'refresh',
}

test('only usable 6 Av predictions survive, sorted by time, with the latest update per trip and stop', () => {
  expect(fresh).toEqual({
    timestamp: now,
    fetchedAt: now + 450,
    vehicles: [],
    line: [
      { stop: 'L03S', type: 'arrival', at: now + 10000 },
      { stop: 'L02S', type: 'departure', at: now + 40000 },
      { stop: 'L02N', type: 'arrival', at: now + 90000 },
      { stop: 'L02S', type: 'arrival', at: now + 289000 },
    ],
    trains: [
      { stop: 'L02S', type: 'departure', at: now + 40000 },
      { stop: 'L02N', type: 'arrival', at: now + 90000 },
      { stop: 'L02S', type: 'arrival', at: now + 289000 },
    ],
  })
  const live = stationNow(fresh, feed, now)
  expect(departures(fresh, 'L03', now).map((c) => c?.at)).toEqual([undefined, now + 10000])
  expect(departures(fresh, 'L02', now + 122000)).toEqual([undefined, undefined])
  expect(live.board.map((x) => x?.at)).toEqual([now + 90000, now + 40000])
  expect(live.moment?.at).toBe(now + 90000)
  expect(stationNow(fresh, feed, now + 95000).moment?.at).toBe(now + 90000)
  expect(stationNow(fresh, feed, now + 95000).next?.at).toBe(now + 289000)
  expect(live.snapshot.down).toEqual([611])
  expect(planRide(live.snapshot)?.lifts).toEqual([610, 612])
  expect(stationNow(fresh, feed, now + 50000).board[1]?.at).toBe(now + 289000)
  expect(stationNow(fresh, feed, now + 103000).moment?.at).toBe(now + 289000)
})

test('partial, future-dated, differential, missing and oversized feeds fail closed', async () => {
  for (const broken of [
    proto([], 1),
    proto([], 0, 0),
    proto([], 0, epoch + 80),
    sample.slice(0, -1),
    new Uint8Array(),
    new Uint8Array(1_500_001),
  ])
    expect(() => parseArrivals(broken, now)).toThrow()
  expect(await loadArrivals(async () => new Response('limited', { status: 429 }))).toBeNull()
  expect(await loadArrivals(async () => new Response('bad response'))).toBeNull()
  expect(
    await loadArrivals(async () => {
      throw Error('upstream unavailable')
    })
  ).toBeNull()
  expect(
    await loadArrivals(async () => new Response(null, { headers: { 'content-length': '2300001' } }))
  ).toBeNull()
  const bytes = proto([{ trip: '1', arrival: 91 }], 0, Math.floor(Date.now() / 1000))
  expect((await loadArrivals(async () => new Response(Uint8Array.from(bytes))))?.trains.length).toBe(1)
})

test('unavailable, saved and invalid outage lists never produce a free route', () => {
  for (const outages of [
    null,
    { ...feed, source: 'snapshot' as const },
    { ...feed, items: [] },
    { ...feed, items: [{ ...fixture[0], isupcomingoutage: '?' }] },
  ]) {
    const board = stationNow(fresh, outages, now)
    expect(board.snapshot.unknown).toBe(true)
    expect(planRide(board.snapshot)).toBeNull()
    expect(board.moment?.stop).toBe('L02N')
  }
  const outageOnly = stationNow(null, feed, now)
  expect(outageOnly.moment).toBeUndefined()
  expect(outageOnly.snapshot.down).toEqual([611])
  const futureOnly = stationNow(null, { ...feed, items: feed.items.slice(0, 1) }, now)
  expect(futureOnly.snapshot.down).toEqual([])
  expect(futureOnly.items).toEqual([])
})
test('train prediction age and outage retrieval age expire independently', () => {
  expect(ageStatus(now, now + 60000)).toBe('recent')
  expect(ageStatus(now, now + 60001)).toBe('delayed')
  expect(ageStatus(now, now + 120000)).toBe('delayed')
  expect(ageStatus(now, now + 120001)).toBe('expired')
  expect(ageStatus(now, now - 66000)).toBe('unknown')
  expect(ageStatus(NaN, now)).toBe('unknown')
  const slow = stationNow(fresh, feed, now + 120001)
  expect(slow.snapshot.unknown).toBe(true)
  expect(slow.board.every((t) => t == null)).toBe(true)
  expect(slow.moment).toBeUndefined()
  const late = stationNow(fresh, { ...feed, asOf: new Date(now - 120001).toISOString() }, now)
  expect(late.trainAge).toBe('recent')
  expect(late.listAge).toBe('expired')
})
test('vehicles are separate from predictions and match the same trip and direction only', () => {
  const q = new PbfWriter()
  const prefix = proto([
    { trip: 'near', stop: 'L02N', arrival: 75 },
    { trip: 'other', stop: 'L02S', arrival: 50 },
    { trip: 'void', rel: 3 },
  ])
  const vehicle = (
    id: string,
    stop: string,
    status = 1,
    seq: number | null = 7,
    lag = 5,
    route = 'L'
  ) => {
    q.writeMessage(
      2,
      (v, w) => {
        w.writeStringField(1, 'v-' + v)
        w.writeMessage(
          4,
          (_, loc) => {
            loc.writeMessage(
              1,
              (_, desc) => {
                desc.writeStringField(1, id)
                desc.writeStringField(5, route)
              },
              0
            )
            if (seq != null) loc.writeVarintField(3, seq)
            loc.writeVarintField(4, status)
            loc.writeVarintField(5, epoch - lag)
            loc.writeStringField(7, stop)
          },
          0
        )
      },
      id
    )
  }
  vehicle('near', 'L05N', 0)
  vehicle('near', 'L06N', 2, 6, 36)
  vehicle('other', 'L02N', 1, 0)
  vehicle('unassigned', 'L01S', 2)
  vehicle('older', 'L14N', 1, 4, 121)
  vehicle('future', 'L14N', 0, 8, -140)
  vehicle('missing', 'L16N', 1, null)
  vehicle('bad', 'L00N')
  vehicle('skip', 'L03S', 1, 1, 0, 'F')
  vehicle('void', 'L02N')
  const result = parseArrivals(Uint8Array.from([...prefix, ...q.finish()]), now)
  expect(result.vehicles).toHaveLength(5)
  expect(result.vehicles[0]).toEqual({
    trip: 'near',
    stop: 'L05N',
    status: 'approaching',
    reportedAt: now - 5000,
    prediction: result.trains[1],
  })
  expect(result.vehicles.find((x) => x.trip === 'other')?.prediction).toBeUndefined()
  expect(result.vehicles.find((x) => x.trip === 'missing')?.status).toBe('reported')
  expect(result.vehicles.find((x) => x.trip === 'unassigned')?.status).toBe('toward')
  expect(stationNow(result, null, now).vehicles).toHaveLength(4)
  expect(stationNow(result, null, now + 116000).vehicles).toHaveLength(0)
})
