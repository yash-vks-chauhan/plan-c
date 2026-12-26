import snapshot from '../../../data/upcoming.json'
import { stamp } from '../../../src/engine'
import { fetchFeed } from '../../../src/feed'
import { invalid } from '../../../src/http'

export async function GET(req: Request) {
  const kind = new URL(req.url).searchParams.get('kind') || 'upcoming'
  if (kind === 'snapshot')
    return Response.json(
      { items: snapshot, asOf: stamp, source: 'snapshot' },
      { headers: { 'Cache-Control': 'public, max-age=600' } }
    )
  if (kind !== 'upcoming' && kind !== 'outages') return invalid('Use upcoming, outages or snapshot.')
  const result = await fetchFeed(kind)
  if (!result) return invalid('Current outage listings unavailable. No current status inferred.', 503)
  return Response.json(result, {
    headers: { 'Cache-Control': 'public, max-age=20, s-maxage=60, stale-while-revalidate=60' },
  })
}
