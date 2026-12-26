import { find } from '../../../../src/storage'
import { invalid, noCache } from '../../../../src/http'
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const analysis = await find((await params).id)
    return analysis
      ? Response.json(analysis, { headers: noCache })
      : invalid('Run unavailable or expired.', 404)
  } catch {
    return invalid('Run storage is temporarily unavailable.', 503)
  }
}
