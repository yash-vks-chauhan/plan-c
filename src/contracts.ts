import type { Certificate } from './certificate'
import { z } from 'zod'
import type { Solution, RequestState } from './engine'
import { validateState } from './engine'
export const requestSchema = z
  .object({
    mode: z.enum(['challenge', 'planner']),
    locks: z.array(z.number().int()).max(9),
    faults: z.array(z.object({ id: z.number().int(), night: z.number().int() }).strict()).max(27),
    request: z.string().trim().max(240).default(''),
    live: z.boolean().default(true),
  })
  .strict()
  .refine(
    (s) => {
      try {
        validateState(s)
        return true
      } catch {
        return false
      }
    },
    { message: 'Invalid scenario, job or closure.' }
  )
export type Ask = z.infer<typeof requestSchema>
export type Step = {
  tool: string
  detail: string
  ms: number
  status: 'ok' | 'review' | 'retry' | 'blocked'
}
export type Edge = { source: string; via: string[]; kind: 'Documented' | 'Inferred'; evidence: string }
export type Analysis = {
  id: string
  at: string
  dataset: string
  state: RequestState
  solution: Solution | null
  proof?: Certificate
  steps: Step[]
  edges: Edge[]
  outcome: string
  summary: string
  ms: number
  inference: 'Claude' | 'Gemma' | 'Replay' | 'Cache' | 'Rules'
  capturedAt?: string
  unknowns: string[]
  rejected: { id: number; reason: string }[]
  status: 'verified' | 'impossible' | 'clarify' | 'withheld'
  model?: string
  usage?: { input: number; output: number }
  stored?: boolean
}
export type Feed = {
  asOf: string
  items: {
    equipmenttype: string
    isupcomingoutage: string
    equipment: string
    station: string
    reason: string
    outagedate: string
    estimatedreturntoservice: string
  }[]
  source: 'refresh' | 'snapshot'
}
