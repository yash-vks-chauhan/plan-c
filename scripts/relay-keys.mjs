import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs'
import { generateKeyPairSync } from 'node:crypto'
mkdirSync('.cache', { recursive: true, mode: 0o700 })
const file = '.cache/relay-key.env'
if (existsSync(file)) throw Error('A relay key already exists. No changes made.')
const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
const publicData = publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
const privateData = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64')
writeFileSync(file, 'PLAN_C_SIGNING_KEY=' + privateData + '\n', { mode: 0o600, flag: 'wx' })
writeFileSync('.cache/relay-public.txt', publicData + '\n')
writeFileSync(
  '.cache/worker.mjs',
  readFileSync('worker/index.mjs', 'utf8').replace("'PUBLIC_KEY'", "'" + publicData + "'")
)
console.log('Generated a dedicated signing pair in .cache. Only the public key belongs on the Worker.')
