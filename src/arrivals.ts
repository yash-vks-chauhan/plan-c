import { PbfReader } from 'pbf'
import { urls } from './sources'
import corridor from '../data/corridor.json'

// GTFS Realtime FeedMessage → FeedEntity → TripUpdate → StopTimeUpdate.
// Keep 6 Av estimates and the same trip's approach. Unknown fields (including NYCT
// extensions) are skipped by the reader. The two suffixes are stop IDs,
// not assumptions about the destination of a short-turn train.
export type Arrival = {
  stop: 'L02N' | 'L02S'
  at: number
  type: 'arrival' | 'departure'
}
export type Call = { stop: string; at: number; leave: number }
export type Vehicle = {
  trip: string
  stop: string
  reportedAt: number
  status: 'approaching' | 'stopped' | 'toward' | 'reported'
  prediction?: Arrival
  calls?: Call[]
}
export type StationCall = { stop: string; at: number; type: 'arrival' | 'departure' }
export type Arrivals = {
  timestamp: number
  fetchedAt: number
  trains: Arrival[]
  vehicles: Vehicle[]
  line?: StationCall[]
}
const platforms = new Set(corridor.stops.flatMap((s) => [s.id + 'N', s.id + 'S']))
type Stop = { stop: string; skip: number; arrival?: number; departure?: number }
type Trip = { trip: string; route: string; relationship: number }
type Train = Trip & { stops: Stop[] }
type Location = Trip & { stop: string; sequence?: number; status: number; reported: number }
type Entry = { deleted: boolean; train?: Train; vehicle?: Location }
type Data = { timestamp: number; incrementality: number; entries: Entry[] }
// A truncated response must not look like a valid set of partial arrivals.
class FeedReader extends PbfReader {
  override readFields<T>(
    read: (tag: number, out: T, r: PbfReader) => void,
    out: T,
    end = this.length
  ): T {
    if (!Number.isSafeInteger(end) || end < this.pos || end > this.length)
      throw Error('Invalid message length')
    const data = super.readFields(read, out, end)
    if (this.pos !== end) throw Error('Incomplete message')
    return data
  }
}
function header(tag: number, out: Data, r: PbfReader) {
  if (tag === 2) out.incrementality = r.readVarint()
  if (tag === 3) out.timestamp = r.readVarint()
}
function trip(tag: number, out: Trip, r: PbfReader) {
  if (tag === 1) out.trip = r.readString()
  if (tag === 4) out.relationship = r.readVarint()
  if (tag === 5) out.route = r.readString()
}
function event(tag: number, out: { at?: number }, r: PbfReader) {
  if (tag === 2) out.at = r.readVarint()
}
function stop(tag: number, out: Stop, r: PbfReader) {
  if (tag === 2 || tag === 3) {
    const t = r.readMessage<{ at?: number }>(event, {})
    if (tag === 2) out.arrival = t.at
    else out.departure = t.at
  }
  if (tag === 4) out.stop = r.readString()
  if (tag === 5) out.skip = r.readVarint()
}
function update(tag: number, out: Train, r: PbfReader) {
  if (tag === 1) r.readMessage(trip, out)
  if (tag === 2) out.stops.push(r.readMessage<Stop>(stop, { stop: '', skip: 0 }))
}
function location(tag: number, out: Location, r: PbfReader) {
  if (tag === 1) r.readMessage(trip, out)
  if (tag === 3) out.sequence = r.readVarint()
  if (tag === 4) out.status = r.readVarint()
  if (tag === 5) out.reported = r.readVarint()
  if (tag === 7) out.stop = r.readString()
}
function entity(tag: number, out: Entry, r: PbfReader) {
  if (tag === 2) out.deleted = r.readBoolean()
  if (tag === 4)
    out.vehicle = r.readMessage<Location>(location, {
      trip: '',
      route: '',
      relationship: 0,
      stop: '',
      status: 2,
      reported: 0,
    })
  if (tag === 3)
    out.train = r.readMessage<Train>(update, { trip: '', route: '', relationship: 0, stops: [] })
}
function message(tag: number, out: Data, r: PbfReader) {
  if (tag === 1) r.readMessage(header, out)
  if (tag === 2) out.entries.push(r.readMessage<Entry>(entity, { deleted: false }))
}

export function parseArrivals(bytes: Uint8Array, fetchedAt: number): Arrivals {
  if (!bytes.length || bytes.length > 1_500_000) throw Error('Unexpected L feed size')
  const data = new FeedReader(bytes).readFields<Data>(message, {
    timestamp: 0,
    incrementality: 0,
    entries: [],
  })
  const timestamp = data.timestamp * 1000
  if (
    !Number.isSafeInteger(timestamp) ||
    timestamp <= 0 ||
    timestamp > fetchedAt + 60_000 ||
    data.incrementality !== 0
  )
    throw Error('No dated full feed')
  const notices = new Map<string, Arrival>()
  const line = new Map<string, StationCall>()
  const approach = new Map<string, Call[]>()
  const canceled = new Set<string>()
  const usable = (t: Trip) =>
    !!t.trip && t.trip.length <= 100 && t.route === 'L' && [0, 1, 2, 5, 6].includes(t.relationship)
  for (const { train, deleted } of data.entries) {
    if (train && train.route === 'L' && (deleted || [3, 7].includes(train.relationship)))
      canceled.add(train.trip)
  }
  for (const { deleted, train } of data.entries) {
    if (deleted || !train || !usable(train) || canceled.has(train.trip)) continue
    const stops: Call[] = []
    for (const row of train.stops) {
      if (!platforms.has(row.stop)) continue
      if (![0, 3].includes(row.skip)) continue
      const value = row.arrival ?? row.departure
      if (
        !value ||
        !Number.isSafeInteger(value) ||
        value * 1000 < timestamp - 30_000 ||
        value * 1000 > timestamp + 7_200_000
      )
        continue
      const at = value * 1000
      const leave =
        row.departure && row.departure >= value && row.departure <= value + 900
          ? row.departure * 1000
          : at
      stops.push({ stop: row.stop, at, leave })
      line.set(train.trip + '/' + row.stop, {
        stop: row.stop,
        at,
        type: row.arrival == null ? 'departure' : 'arrival',
      })
      if (row.stop !== 'L02N' && row.stop !== 'L02S') continue
      notices.set(train.trip + '/' + row.stop, {
        stop: row.stop,
        at: value * 1000,
        type: row.arrival == null ? 'departure' : 'arrival',
      })
    }
    // Preserve source order and never combine calls from two TripUpdates.
    const target = stops.findIndex((v) => v.stop === 'L02N' || v.stop === 'L02S')
    if (target >= 1 && target < corridor.stops.length)
      approach.set(train.trip, stops.slice(0, target + 1))
    else approach.delete(train.trip)
  }
  // VehiclePosition reports a relationship to a stop. Never synthesize
  // between-stop coordinates or treat an unassigned prediction as a train.
  const reports = new Map<string, Vehicle>()
  const states = ['approaching', 'stopped', 'toward'] as const
  for (const { deleted, vehicle: v } of data.entries) {
    if (deleted || !v || !usable(v) || canceled.has(v.trip) || !platforms.has(v.stop)) continue
    const reportedAt = v.reported * 1000
    if (
      !Number.isSafeInteger(reportedAt) ||
      reportedAt <= 0 ||
      reportedAt > timestamp + 60000 ||
      reportedAt > fetchedAt + 60000
    )
      continue
    if ((reports.get(v.trip)?.reportedAt ?? 0) >= reportedAt) continue
    const status = v.sequence == null ? 'reported' : (states[v.status] ?? 'reported')
    const prediction = notices.get(v.trip + '/L02' + v.stop.slice(-1))
    const calls = approach.get(v.trip)
    const match = calls?.at(-1)
    const show =
      prediction?.type === 'arrival' && match?.stop === prediction.stop && match.at === prediction.at
    reports.set(v.trip, {
      trip: v.trip,
      stop: v.stop,
      reportedAt,
      status,
      ...(prediction ? { prediction } : {}),
      ...(show ? { calls } : {}),
    })
  }
  return {
    timestamp,
    fetchedAt,
    line: Array.from(line.values()).sort((a, b) => a.at - b.at || a.stop.localeCompare(b.stop)),
    trains: Array.from(notices.values()).sort((a, b) => a.at - b.at),
    vehicles: Array.from(reports.values()).sort(
      (a, b) =>
        (a.prediction?.at ?? Infinity) - (b.prediction?.at ?? Infinity) || a.trip.localeCompare(b.trip)
    ),
  }
}
export async function loadArrivals(get: typeof fetch = fetch): Promise<Arrivals | null> {
  try {
    const response = await get(urls.subway, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(4800),
    })
    if (!response.ok || Number(response.headers.get('content-length')) > 1_500_000) return null
    const bytes = new Uint8Array(await response.arrayBuffer())
    return parseArrivals(bytes, Date.now())
  } catch {
    return null
  }
}
