import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { signedEnvelope } from '../src/relay.ts'
import worker from './index.mjs'

test('only bounded, fresh, authenticated requests can reach the model', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const secret = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64')
  let calls = 0
  const env = {
    VERIFY_KEY: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    AI: {
      async run(model, task) {
        calls++
        assert.equal(model, '@cf/google/gemma-4-26b-a4b-it')
        return { accepted: task.max_completion_tokens }
      },
    },
  }
  const send = ({ signature, body }, url = '/review') =>
    worker.fetch(
      new Request('https://example.invalid' + url, {
        method: 'POST',
        headers: { 'X-Plan-Signature': signature, 'content-length': String(Buffer.byteLength(body)) },
        body,
      }),
      env
    )
  const task = { max_completion_tokens: 50 }
  const packet = await signedEnvelope(task, secret)
  const response = await send(packet)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { result: { accepted: 50 } })
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal((await send(packet, '/')).status, 404)
  assert.equal((await send({ ...packet, body: packet.body + ' ' })).status, 403)
  assert.equal((await send({ ...packet, signature: '' })).status, 403)
  for (const shift of [-60000, 60000])
    assert.equal((await send(await signedEnvelope(task, secret, Date.now() + shift))).status, 403)
  for (const value of [651, 0, '50', 1.5])
    assert.equal(
      (await send(await signedEnvelope({ max_completion_tokens: value }, secret))).status,
      403
    )
  const tooLarge = await signedEnvelope({ ...task, extra: 'x'.repeat(18000) }, secret)
  assert.equal((await send(tooLarge)).status, 403)
  assert.equal(calls, 1)
})
