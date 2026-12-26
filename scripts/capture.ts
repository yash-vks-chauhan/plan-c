import { modelFor } from '../src/inference'
import { inspector } from '../src/investigation'
import { initialState, snapshot, type Mode } from '../src/engine'
import { investigate, records } from '../src/review'
import fs from 'node:fs'
async function capture(mode: Mode) {
  const provider = process.argv.includes('--claude')
    ? 'claude'
    : process.argv.includes('--ollama')
      ? 'ollama'
      : 'gemma'
  const meter = { input: 0, output: 0 }
  const signal = AbortSignal.timeout(provider === 'ollama' ? 240000 : 45000)
  const input = { ...initialState(mode), live: true, request: '' }
  const { decision, events } = await investigate(
    input,
    [],
    inspector(provider, meter, signal),
    (s) => console.log(mode, s.status, s.detail, s.ms),
    signal
  )
  if (decision?.action !== 'resolve') throw Error('No reviewed decision')
  return records.parse({
    snapshot,
    mode,
    at: new Date().toISOString(),
    model: modelFor(provider),
    meter,
    events,
  })
}
async function main() {
  const data = []
  for (const mode of ['challenge', 'planner'] as const) {
    const file = '.cache/' + mode + '-record.json'
    const item =
      process.argv.includes('--resume') && fs.existsSync(file)
        ? records.parse(JSON.parse(fs.readFileSync(file, 'utf8')))
        : await capture(mode)
    fs.mkdirSync('.cache', { recursive: true })
    fs.writeFileSync(file, JSON.stringify(item))
    data.push(item)
  }
  fs.mkdirSync('output', { recursive: true })
  fs.writeFileSync('output/recordings.json', JSON.stringify(data, null, 2) + '\n')
}
main().catch((e) => {
  console.log('Could not capture', e.name)
  process.exitCode = 1
})
