import { analyze } from '../../../src/agent'
import { requestSchema } from '../../../src/contracts'
import { invalid, noCache, parseBody } from '../../../src/http'

export const runtime = 'nodejs'
export async function POST(req: Request) {
  const input = await parseBody(req, requestSchema)
  if (!input) return invalid()
  const client = process.env.VERCEL
    ? req.headers.get('x-vercel-forwarded-for')?.split(',')[0] || 'visitor'
    : 'local'
  const signal = req.signal
  if (!req.headers.get('accept')?.includes('application/x-ndjson')) {
    try {
      return Response.json(await analyze(input, { client, signal }), { headers: noCache })
    } catch {
      return invalid('Could not verify this plan. Try again with recorded data.', 503)
    }
  }
  const encoder = new TextEncoder()
  let closed = false
  const stream = new ReadableStream({
    async start(controller) {
      function send(row: unknown) {
        if (!closed && !signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(row) + '\n'))
      }
      try {
        send({ type: 'start', mode: input.mode })
        const result = await analyze(input, {
          client,
          signal,
          notify: (step) => send({ type: 'step', step }),
        })
        send({ type: 'result', result })
      } catch {
        send({ type: 'error', error: 'Investigation interrupted. No schedule applied.' })
      } finally {
        if (!closed) controller.close()
      }
    },
    cancel() {
      closed = true
    },
  })
  return new Response(stream, {
    headers: {
      ...noCache,
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
