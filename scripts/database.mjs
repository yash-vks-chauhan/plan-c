import { neon } from '@neondatabase/serverless'
import { readFileSync } from 'node:fs'
const sql = neon(process.env.DATABASE_URL)
const statements = readFileSync('scripts/schema.sql', 'utf8')
  .split(';')
  .map((v) => v.trim())
  .filter(Boolean)
await sql.transaction(statements.map((s) => sql.query(s)))
const res = await sql`select count(*) as n from planc_runs`
console.log('Ready. Existing analysis count:', res[0].n)
