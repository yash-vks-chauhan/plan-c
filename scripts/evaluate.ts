import fs from 'node:fs'
import { z } from 'zod'
import { testSet, material, instructions, literal } from '../src/knowledge'
import { decide, modelFor } from '../src/inference'
const answer = z.object({ via: z.array(z.string()) }).strict()
async function main() {
  const provider = process.argv.includes('--claude')
    ? 'claude'
    : process.argv.includes('--ollama')
      ? 'ollama'
      : 'gemma'
  fs.mkdirSync('output', { recursive: true })
  const output = 'output/extraction-' + provider + '.json'
  const rows = []
  const resume =
    process.argv.includes('--resume') && fs.existsSync(output)
      ? JSON.parse(fs.readFileSync(output, 'utf8')).rows
      : []
  const exact = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y)
  for (const [i, q] of testSet.entries()) {
    if (resume[i]?.id === i + 1 && resume[i].predicted !== null) {
      rows.push(resume[i])
      continue
    }
    const start = Date.now()
    const usage = { input: 0, output: 0 }
    let via: string[] | null = null
    try {
      via = (
        await decide(
          provider,
          instructions,
          material(q),
          answer,
          AbortSignal.timeout(provider !== 'ollama' ? 16000 : 120000),
          usage
        )
      ).via
    } catch (err) {
      console.log('unavailable', i + 1, err instanceof Error ? err.name : 'error')
    }
    const expected = q.expected ?? []
    rows.push({
      id: i + 1,
      asset: q.asset,
      origin: q.origin,
      goal: q.goal,
      expected,
      baseline: literal(q),
      predicted: via,
      elapsedMs: Date.now() - start,
      usage,
    })
    const result = {
      model: modelFor(provider),
      at: new Date().toISOString(),
      total: rows.length,
      exact: rows.filter((r) => exact(r.expected, r.predicted)).length,
      baselineExact: rows.filter((r) => exact(r.expected, r.baseline)).length,
      rows,
    }
    console.log(i + 1, via, result.exact, result.baselineExact)
    fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n')
    if (i >= 1 && rows.slice(-2).every((r) => r.predicted === null))
      throw Error('Check inference configuration')
  }
}
main().catch(() => {
  process.exitCode = 1
})
