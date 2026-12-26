import { mkdirSync, writeFileSync } from 'node:fs'
import { urls } from '../src/sources'
import old from '../data/equipment.json'
import { jobs } from '../src/engine'

async function download(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'error' })
  if (!res.ok) throw Error('Source returned ' + res.status)
  const bytes = Buffer.from(await res.arrayBuffer())
  const rows = JSON.parse(bytes.toString('utf8'))
  if (!Array.isArray(rows) || !rows.length) throw Error('Invalid source')
  return { bytes, rows, at: new Date().toISOString(), url }
}
async function main() {
  const [upcoming, inventory] = await Promise.all([
    download(urls.upcoming),
    download(urls.records + '?%24limit=2500'),
  ])
  const folder = 'output/' + upcoming.at.replaceAll(':', '-')
  mkdirSync(folder, { recursive: true })
  const subset = inventory.rows.filter((x) => old.some((y) => x.equipment_code === y.equipment_code))
  const surviving = jobs.filter((job) =>
    upcoming.rows.some(
      (x) =>
        x.equipment === job.equipment &&
        x.outagedate === job.outagedate &&
        x.estimatedreturntoservice === job.estimatedreturntoservice
    )
  )
  const changes = old
    .filter(
      (x) =>
        !subset.some(
          (y) =>
            y.equipment_code === x.equipment_code &&
            y.notes === x.notes &&
            y.alternative_route === x.alternative_route
        )
    )
    .map((x) => x.equipment_code)
  const meta = {
    captured: [upcoming, inventory].map((x) => ({ at: x.at, url: x.url, records: x.rows.length })),
    matchingWindows: surviving.length,
    changedOrMissingNotices: changes,
  }
  writeFileSync(folder + '/upcoming.json', upcoming.bytes)
  writeFileSync(folder + '/inventory.json', inventory.bytes)
  writeFileSync(folder + '/equipment.json', JSON.stringify(subset, null, 2) + '\n')
  writeFileSync(folder + '/comparison.json', JSON.stringify(meta, null, 2) + '\n')
  console.log(folder, meta)
}
main().catch((err) => {
  console.error('Could not refresh the public data', err.message)
  process.exitCode = 1
})
