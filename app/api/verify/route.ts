import { z } from 'zod'
import { verifyProposal, snapshot } from '../../../src/engine'
import { invalid, noCache, parseBody } from '../../../src/http'
import { requestSchema } from '../../../src/contracts'
const schema = z
  .object({ state: requestSchema, schedule: z.record(z.string().regex(/^\d{3}$/), z.number().int()) })
  .strict()
export async function POST(req: Request) {
  const body = await parseBody(req, schema)
  if (!body) return invalid()
  const { mode, locks, faults } = body.state
  if (body.state.request)
    return invalid('Run the planner to resolve operator text before verifying a schedule.')
  return Response.json(
    { ...verifyProposal({ mode, locks, faults }, body.schedule), dataset: snapshot },
    { headers: noCache }
  )
}
