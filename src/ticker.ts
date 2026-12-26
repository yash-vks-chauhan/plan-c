import type { Arrival, Arrivals } from './arrivals'
import type { Feed } from './contracts'
import { fromListings } from './ride'

// Hide old estimates rather than continuously counting down a stale feed.
// The outage timestamp is the retrieval time, not a timestamp for a repair.
export function ageStatus(timestamp: number | undefined, now: number) {
  if (!timestamp || !Number.isFinite(timestamp) || timestamp > now + 60000) return 'unknown'
  const age = now - timestamp
  if (age > 120000) return 'expired'
  if (age > 60000) return 'delayed'
  return 'recent'
}

/** StopTimeUpdates can be issued without any associated VehiclePosition. */
export function departures(data: Arrivals | null, id: string, now: number) {
  const age = ageStatus(data?.timestamp, now)
  const valid = age === 'recent' || age === 'delayed'
  const calls = valid ? (data?.line ?? data?.trains ?? []) : []
  return ['N', 'S'].map((direction) =>
    calls.find((c) => c.stop === id + direction && c.at >= now - 9500)
  )
}
export function stationNow(trains: Arrivals | null, feed: Feed | null, now: number) {
  const trainAge = ageStatus(trains?.timestamp, now)
  const listAge = ageStatus(feed?.source === 'refresh' ? Date.parse(feed.asOf) : undefined, now)
  const available = (t: string) => t === 'recent' || t === 'delayed'
  const records = available(trainAge) ? (trains?.trains ?? []) : []
  // The combined feed also carries future jobs with isupcomingoutage=Y.
  // Treat a missing, empty or unrecognized listing as unknown.
  const valid =
    feed?.items.length &&
    feed.items.every((row) => row.isupcomingoutage === 'Y' || row.isupcomingoutage === 'N')
  const items =
    available(listAge) && valid ? feed.items.filter((row) => row.isupcomingoutage === 'N') : null
  const snapshot = fromListings(items?.map((q) => q.equipment) ?? null)
  const directions: Arrival['stop'][] = ['L02N', 'L02S']
  const board = directions.map((stop) => records.find((q) => q.stop === stop && q.at >= now - 9500))
  const next = records.find((v) => v.type === 'arrival' && v.at >= now)
  const moment = records.find((v) => v.type === 'arrival' && v.at >= now - 11500)
  const vehicles = available(trainAge)
    ? (trains?.vehicles ?? []).filter((v) => available(ageStatus(v.reportedAt, now)))
    : []
  return { trainAge, listAge, board, moment, next, snapshot, items, vehicles }
}
