import { webcrypto } from 'node:crypto'

export function hasRelay() {
  return (
    !!process.env.PLAN_C_SIGNING_KEY &&
    /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(process.env.PLAN_C_WORKER || '')
  )
}
export async function signedEnvelope(task: unknown, pkcs8: string, at = Date.now()) {
  const key = await webcrypto.subtle.importKey(
    'pkcs8',
    Buffer.from(pkcs8, 'base64'),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  )
  const body = JSON.stringify({ at, task })
  const value = await webcrypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(body)
  )
  return { body, signature: Buffer.from(value).toString('base64') }
}
export async function relay(task: unknown, signal: AbortSignal) {
  if (!hasRelay()) throw Error('Missing configuration')
  const { body, signature } = await signedEnvelope(task, process.env.PLAN_C_SIGNING_KEY!)
  return fetch(process.env.PLAN_C_WORKER + '/review', {
    method: 'POST',
    body,
    signal,
    redirect: 'error',
    headers: { 'Content-Type': 'application/json', 'X-Plan-Signature': signature },
  })
}
