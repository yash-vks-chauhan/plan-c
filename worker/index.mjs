// Dedicated Plan C relay. The dashboard build replaces PUBLIC_KEY with this
// installation's public P-256 verification key. No Cloudflare API token here.
const publicKey = 'PUBLIC_KEY'
const decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
export default {
  async fetch(request, env) {
    const deny = (status = 403) => new Response(null, { status })
    try {
      if (request.method !== 'POST' || new URL(request.url).pathname !== '/review') return deny(404)
      const signature = request.headers.get('X-Plan-Signature')
      const size = Number(request.headers.get('Content-Length'))
      if (signature?.length !== 88 || !size || size > 17000) return deny()
      const bytes = await request.arrayBuffer()
      if (bytes.byteLength !== size) return deny()
      const key = await crypto.subtle.importKey(
        'spki',
        decode(env.VERIFY_KEY || publicKey),
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['verify']
      )
      if (
        !(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, decode(signature), bytes))
      )
        return deny()
      const { at, task } = JSON.parse(new TextDecoder().decode(bytes))
      if (
        !Number.isSafeInteger(at) ||
        Math.abs(Date.now() - at) > 30000 ||
        !Number.isInteger(task?.max_completion_tokens) ||
        task.max_completion_tokens < 1 ||
        task.max_completion_tokens > 650
      )
        return deny()
      const result = await env.AI.run('@cf/google/gemma-4-26b-a4b-it', task)
      return Response.json({ result }, { headers: { 'Cache-Control': 'no-store' } })
    } catch {
      return deny(503)
    }
  },
}
