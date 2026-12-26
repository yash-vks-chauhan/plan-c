import { neon } from '@neondatabase/serverless'
import { createHash } from 'node:crypto'
import { type Analysis } from './contracts'
const db = process.env.DATABASE_URL
  ? neon(process.env.DATABASE_URL, { fetchOptions: { signal: undefined } })
  : null
export const hasStorage = !!db
export const digest = (msg: string) => createHash('sha256').update(msg).digest('hex')
export async function reserve(bucket: string, quota: number, cost = 1) {
  if (!db || !Number.isInteger(cost) || cost < 1 || cost > quota) return false
  const rows = await db.query(
    'insert into planc_limits(bucket,used) values ($1,$3) on conflict(bucket) do update set used=planc_limits.used+$3 where planc_limits.used <= $2::integer-$3::integer returning used',
    [bucket, quota, cost],
    { fetchOptions: { signal: AbortSignal.timeout(4800) } }
  )
  // Once per active day, purge expired simulator data. Never reset the
  // project-wide paid-call ceiling. Reads independently enforce expiry.
  if (bucket.startsWith('runs:') && rows[0]?.used === 1) await pruneExpired().catch(() => undefined)
  return rows.length === 1
}
export async function record(run: Analysis) {
  if (!db) return false
  await db.query(
    'insert into planc_runs(id,summary) values ($1,$2::jsonb) on conflict(id) do nothing',
    [run.id, JSON.stringify(run)],
    { fetchOptions: { signal: AbortSignal.timeout(3200) } }
  )
  return true
}
export async function find(id: string) {
  if (!db || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)) return
  const [row] = await db.query(
    "select summary from planc_runs where id=$1 and created_at > now()-interval '30 days'",
    [id],
    { fetchOptions: { signal: AbortSignal.timeout(4800) } }
  )
  return row?.summary as Analysis | undefined
}
export async function lookup(key: string) {
  if (!db) return
  const [row] = await db.query(
    "select review from planc_cache where id=$1 and created_at > now()-interval '6 hours'",
    [key],
    { fetchOptions: { signal: AbortSignal.timeout(2300) } }
  )
  return row?.review as unknown
}
export async function cache(key: string, data: unknown) {
  if (!db) return
  await db.query(
    'insert into planc_cache (id,review) values ($1,$2::jsonb) on conflict(id) do update set review=excluded.review,created_at=now()',
    [key, JSON.stringify(data)],
    { fetchOptions: { signal: AbortSignal.timeout(2000) } }
  )
}

export async function pruneExpired() {
  if (!db) return
  await db.query(
    `
  with expired_cache as (
   delete from planc_cache where created_at <= now()-interval '6 hours'
  ), expired_limits as (
   delete from planc_limits where created_at <= now()-interval '2 days'
    and (bucket like 'session:%' or bucket like 'runs:%' or bucket like 'gemma:%')
  )
  delete from planc_runs where created_at <= now()-interval '30 days'
 `,
    [],
    { fetchOptions: { signal: AbortSignal.timeout(3000) } }
  )
}
