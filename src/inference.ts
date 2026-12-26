import { z } from 'zod'
import { relay, hasRelay } from './relay'
import { reserve } from './storage'
export const modelName = 'claude-haiku-5-5'
export const gemmaName = '@cf/google/gemma-4-26b-a4b-it'
export type Provider = 'claude' | 'ollama' | 'gemma'
export const modelFor = (provider: Provider) =>
  provider === 'gemma' ? gemmaName : provider === 'claude' ? modelName : 'qwen3.5:4b'
export const gemmaEnabled = () =>
  process.env.PLAN_C_GEMMA === 'true' &&
  !!process.env.DATABASE_URL &&
  (hasRelay() ||
    (!!process.env.PLAN_C_CF_TOKEN && /^[0-9a-f]{32}$/.test(process.env.PLAN_C_CF_ACCOUNT || '')))
export const liveProvider = (): Provider | null =>
  gemmaEnabled() ? 'gemma' : enabled() ? 'claude' : null
export type Meter = { input: number; output: number }
export const enabled = () =>
  !!process.env.ANTHROPIC_API_KEY && process.env.PLAN_C_LIVE === 'true' && !!process.env.DATABASE_URL
export async function decide<T>(
  provider: Provider,
  system: string,
  context: unknown,
  type: z.ZodType<T>,
  signal: AbortSignal,
  usage: Meter
) {
  const content = JSON.stringify(context)
  const schema = z.toJSONSchema(type, { target: 'draft-7' })
  delete schema.$schema
  if (Buffer.byteLength(system + content + JSON.stringify(schema)) > 20000) throw Error('Input too long')
  if (provider === 'ollama') {
    if (process.env.VERCEL) throw Error('Local only')
    const r = await fetch('http://127.0.0.1:11434/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'qwen3.5:4b',
        think: false,
        format: schema,
        stream: false,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content },
        ],
        options: { temperature: 0, num_predict: 750, num_ctx: 8192 },
      }),
      signal,
    })
    if (!r.ok) throw Error('Local model unavailable')
    const j = await r.json()
    usage.input += j.prompt_eval_count || 0
    usage.output += j.eval_count || 0
    return type.parse(JSON.parse(j.message.content))
  }
  if (provider === 'gemma') {
    const url =
      'https://api.cloudflare.com/client/v4/accounts/' +
      process.env.PLAN_C_CF_ACCOUNT +
      '/ai/run/' +
      gemmaName
    const max = Object.hasOwn(schema.properties || {}, 'paths') ? 350 : 112
    const body = JSON.stringify({
      messages: [
        { role: 'system', content: system + ' Respond only with the requested JSON object.' },
        { role: 'user', content },
      ],
      temperature: 0,
      max_completion_tokens: max,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: 'json_schema', json_schema: { name: 'decision', strict: true, schema } },
    })
    // Reserve using bytes as a conservative token ceiling plus chat overhead.
    const cost = Math.ceil((Buffer.byteLength(body) + 768) * 0.01 + max * 0.03)
    if (
      !gemmaEnabled() ||
      !(await reserve('gemma:' + new Date().toISOString().slice(0, 10), 8000, cost))
    )
      throw Error('Inference cap')
    const res = hasRelay()
      ? await relay(JSON.parse(body), signal)
      : await fetch(url, {
          method: 'POST',
          body,
          signal,
          redirect: 'error',
          headers: {
            'content-type': 'application/json',
            authorization: 'Bearer ' + process.env.PLAN_C_CF_TOKEN,
          },
        })
    if (!res.ok) {
      const detail = await res.json().catch(() => null)
      const code = Number(detail?.errors?.[0]?.code) || 0
      throw Error('Gemma HTTP ' + res.status + ' code ' + code)
    }
    const { result } = await res.json()
    const raw = result?.choices?.[0]?.message?.content ?? result?.response
    usage.input += result?.usage?.prompt_tokens || 0
    usage.output += result?.usage?.completion_tokens || 0
    if (!raw) throw Error('No structured result')
    return type.parse(typeof raw === 'string' ? JSON.parse(raw) : raw)
  }
  if (!enabled() || !(await reserve('haiku-5-5:project', 500))) throw Error('Inference cap')
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 0, timeout: 12000 })
  const response = await client.messages.create(
    {
      model: modelName,
      max_tokens: 900,
      system,
      messages: [{ role: 'user', content }],
      tools: [
        {
          name: 'decision',
          description: 'Select a permitted action and supply evidence-linked parameters',
          input_schema: { ...schema, type: 'object' as const },
        },
      ],
      tool_choice: { type: 'tool', name: 'decision', disable_parallel_tool_use: true },
    },
    { signal }
  )
  usage.input += response.usage.input_tokens
  usage.output += response.usage.output_tokens
  const call = response.content.find((b) => b.type === 'tool_use' && b.name === 'decision')
  if (call?.type !== 'tool_use' || response.stop_reason === 'max_tokens')
    throw Error('No structured result')
  return type.parse(call.input)
}
