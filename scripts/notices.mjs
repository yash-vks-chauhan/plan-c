import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const set = new Map()
for (const [dir, area] of [
  ['', 'App'],
  ['worker/', 'Worker'],
]) {
  const info = read(dir + 'package.json'),
    lock = read(dir + 'package-lock.json')
  for (const [path, value] of Object.entries(lock.packages)) {
    if (!path) continue
    const name = value.name || path.split('node_modules/').at(-1)
    const ident = name + '@' + value.version
    const kind =
      info.dependencies?.[name] === value.version
        ? 'direct'
        : info.devDependencies?.[name] === value.version
          ? 'development'
          : 'transitive'
    const row = set.get(ident) || {
      name,
      version: value.version,
      license: value.license || 'See package',
      areas: new Set(),
    }
    row.areas.add(area + ' ' + kind)
    set.set(ident, row)
  }
}
const inventory = [
  '# npm component inventory',
  '',
  'Generated from both committed npm lockfiles with `node scripts/notices.mjs`. This includes optional platform packages. The package distribution contains the controlling license and attribution terms. The app ships [license texts for its runtime dependencies](../public/third-party.txt).',
  '',
  '| Package | Version | License in lockfile | Use |',
  '|---|---|---|---|',
]
for (const key of [...set.keys()].sort()) {
  const { name, version, license, areas } = set.get(key)
  inventory.push(
    '| [' +
      name +
      '](https://www.npmjs.com/package/' +
      name +
      '/v/' +
      version +
      ') | ' +
      version +
      ' | ' +
      license.replaceAll('|', '\\|') +
      ' | ' +
      [...areas].join(', ') +
      ' |'
  )
}
mkdirSync('docs', { recursive: true })
writeFileSync('docs/DEPENDENCIES.md', inventory.join('\n') + '\n')
const out = [
  'Plan C · Direct npm dependencies and bundled font licenses',
  'See docs/CREDITS.md and docs/DEPENDENCIES.md in the source repository.',
]
for (const [name, version] of Object.entries(read('package.json').dependencies)) {
  const folder = 'node_modules/' + name
  const files = readdirSync(folder)
    .filter((n) => /^(license|ofl|copyright|notice|copying)/i.test(n))
    .sort()
  if (!files.length) throw Error('Missing notice for ' + name)
  out.push(
    '='.repeat(72),
    name + ' ' + version,
    'https://www.npmjs.com/package/' + name + '/v/' + version
  )
  for (const file of files)
    out.push(
      readFileSync(folder + '/' + file, 'utf8')
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((v) => v.trimEnd())
        .join('\n')
        .trim()
    )
}
writeFileSync('public/third-party.txt', out.join('\n\n') + '\n')
console.log('Disclosed', set.size, 'package versions across both lockfiles.')
