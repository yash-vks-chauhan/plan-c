import { cases, snapshot, stamp, jobs } from '../../../src/engine'
import { reviewEdges } from '../../../src/knowledge'
import { liveProvider } from '../../../src/inference'
import { hasStorage } from '../../../src/storage'
import { noCache } from '../../../src/http'
export const dynamic = 'force-dynamic'
export function GET() {
  return Response.json(
    {
      snapshot,
      stamp,
      cases,
      jobs,
      edges: reviewEdges('planner'),
      inference: liveProvider() || 'recording',
      history: hasStorage,
    },
    { headers: noCache }
  )
}
