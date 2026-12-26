import { z } from 'zod'
import { urls } from './sources'
import { stamp } from './engine'
import original from '../data/upcoming.json'
import type { Feed } from './contracts'

const records = z
  .array(
    z.looseObject({
      station: z.string(),
      equipment: z.string(),
      reason: z.string(),
      outagedate: z.string(),
      estimatedreturntoservice: z.string(),
      isupcomingoutage: z.string(),
      equipmenttype: z.string(),
    })
  )
  .max(2000)
export async function fetchFeed(
  kind: 'upcoming' | 'outages',
  get: typeof fetch = fetch
): Promise<Feed | null> {
  try {
    const response = await get(urls[kind], {
      cache: 'no-store',
      signal: AbortSignal.timeout(4800),
      redirect: 'error',
    })
    if (!response.ok) throw Error('Feed unavailable')
    const items = records.parse(await response.json())
    return { items, source: 'refresh', asOf: new Date().toISOString() }
  } catch {
    if (kind === 'outages') return null
    return { items: original, source: 'snapshot', asOf: stamp }
  }
}
