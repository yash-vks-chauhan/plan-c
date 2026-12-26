import { z } from 'zod'

export const noCache = { 'Cache-Control': 'private, no-store' }
export function invalid(message = 'Check the job IDs, work windows and locks.', status = 400) {
  return Response.json({ error: message }, { status, headers: noCache })
}
export async function parseBody<T>(req: Request, schema: z.ZodType<T>): Promise<T | undefined> {
  if (
    !/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type') || '') ||
    !req.body ||
    Number(req.headers.get('content-length') || 0) > 4096
  )
    return
  const reader = req.body.getReader()
  const buf = new TextDecoder('utf-8', { fatal: true })
  let text = '',
    size = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 4096) {
        await reader.cancel()
        return
      }
      text += buf.decode(value, { stream: true })
    }
    return schema.safeParse(JSON.parse(text + buf.decode())).data
  } catch {
    return
  }
}
