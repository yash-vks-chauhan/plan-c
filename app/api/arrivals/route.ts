import { loadArrivals } from '../../../src/arrivals'

// A short, shared server cache. The client also checks the GTFS header
// timestamp, so an old upstream response never becomes a new prediction.
export async function GET() {
  const data = await loadArrivals()
  if (!data)
    return Response.json(
      { error: 'No train estimates available.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  return Response.json(data, { headers: { 'Cache-Control': 'public, max-age=5, s-maxage=15' } })
}
