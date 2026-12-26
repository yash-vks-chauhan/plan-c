import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { testSet, material, literal } from '../src/knowledge'
import { snapshot } from '../src/engine'
import experiments from '../data/extraction-gemma.json'
import { z } from 'zod'

const questions = testSet.map((q, i) => ({ id: i + 1, ...material(q) }))
const target = process.argv[2]
if (!target) {
  const base = readFileSync('scripts/review-form.html', 'utf8')
  const page = base.replace(
    '__PLAN_DATA__',
    JSON.stringify({ snapshot, questions }).replaceAll('<', '\\u003c')
  )
  mkdirSync('output', { recursive: true })
  writeFileSync('output/independent-review.html', page)
  console.log('Open output/independent-review.html in a browser. No expected answers are embedded.')
} else {
  const form = z
    .object({
      snapshot: z.literal(snapshot),
      responses: z
        .array(
          z
            .object({
              id: z.number().int(),
              choice: z.enum(['path', 'unsupported', 'uncertain']),
              via: z.array(z.string()),
              note: z.string().max(500),
            })
            .strict()
        )
        .length(testSet.length),
    })
    .strict()
    .parse(JSON.parse(readFileSync(target, 'utf8')))
  const review = [] as number[],
    excluded = [] as number[]
  let baseline = 0,
    gemma = 0
  for (const [i, q] of testSet.entries()) {
    const answer = form.responses[i]
    const ids = questions[i].inventory.map(([id]) => id)
    if (
      answer.id !== i + 1 ||
      answer.via.some((id) => !ids.includes(id) || id === q.asset) ||
      new Set(answer.via).size !== answer.via.length ||
      (answer.choice === 'path') !== !!answer.via.length
    )
      throw Error('Invalid answer for item ' + (i + 1))
    if (answer.choice === 'uncertain') {
      excluded.push(i + 1)
      continue
    }
    const same = (a: string[] | null) => JSON.stringify(a) === JSON.stringify(answer.via)
    if (!same(q.expected ?? [])) review.push(i + 1)
    if (same(experiments.rows[i].predicted)) gemma++
    if (same(literal(q))) baseline++
  }
  console.log(
    JSON.stringify(
      {
        snapshot,
        scored: questions.length - excluded.length,
        excludedAsUncertain: excluded,
        disagreeWithDevelopmentKey: review,
        gemma,
        baseline,
      },
      null,
      2
    )
  )
}
