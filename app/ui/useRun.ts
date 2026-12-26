import { useEffect, useRef, useState } from 'react'
import { type Analysis, type Ask, type Step } from '../../src/contracts'
import { initialState, cases, type Mode, type RequestState, type Fault } from '../../src/engine'

const storageKey = 'pc-history-v1'
export function past(): Analysis[] {
  try {
    const entries = JSON.parse(localStorage.getItem(storageKey) || '[]')
    return Array.isArray(entries)
      ? entries.filter((v) => v?.id && v?.state?.mode && Array.isArray(v.steps)).slice(0, 15)
      : []
  } catch {
    return []
  }
}
function remember(run: Analysis) {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify([run, ...past().filter((x) => x.id !== run.id)].slice(0, 15))
    )
  } catch {}
}
export function clearPast() {
  try {
    localStorage.removeItem(storageKey)
  } catch {}
}

async function execute(input: Ask, signal: AbortSignal, onStep: (s: Step) => void): Promise<Analysis> {
  const response = await fetch('/api/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body: JSON.stringify(input),
    signal,
  })
  if (!response.ok || !response.body) throw Error('Investigation unavailable')
  const reader = response.body.getReader(),
    decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const rows = buffer.split('\n')
    buffer = rows.pop() || ''
    for (const row of rows) {
      if (!row.trim()) continue
      const event = JSON.parse(row)
      if (event.type === 'step') onStep(event.step)
      if (event.type === 'result') return event.result
      if (event.type === 'error') throw Error(event.error)
    }
  }
  throw Error('No result')
}
export function useRun(mode: Mode) {
  const [input, setInput] = useState<RequestState>(initialState(mode))
  const [request, setRequest] = useState('')
  const [steps, setSteps] = useState<Step[]>([])
  const [result, setResult] = useState<Analysis | null>(null)
  const [choice, setChoice] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [live, setLive] = useState(true)
  const active = useRef<AbortController | null>(null)
  const [previous, setPrevious] = useState<Analysis | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  function stop() {
    active.current?.abort()
    active.current = null
    setLoading(false)
    setError('')
    setSteps([])
  }
  function clear() {
    stop()
    if (result?.solution) setPrevious(result)
    setChoice(0)
    setResult(null)
  }
  function update(next: RequestState) {
    clear()
    setInput(next)
  }
  function lock(id: number) {
    const locks = input.locks.includes(id) ? input.locks.filter((i) => i !== id) : [...input.locks, id]
    update({ ...input, locks: locks.sort() })
  }
  function fault(f: Fault) {
    const hit = (a: Fault) => a.id === f.id && a.night === f.night
    update({
      ...input,
      faults: input.faults.some(hit) ? input.faults.filter((i) => !hit(i)) : [...input.faults, f],
    })
  }
  function reset() {
    update(initialState(mode))
    setRequest('')
    setPrevious(null)
  }
  function view(run: Analysis, index = 0) {
    stop()
    setInput(run.state)
    setRequest('')
    setResult(run)
    setChoice(index)
  }
  async function run(note = request, settings = input) {
    clear()
    setInput(settings)
    const controller = new AbortController()
    active.current = controller
    setLoading(true)
    try {
      const value = await execute(
        { ...settings, request: note, live },
        AbortSignal.any([controller.signal, AbortSignal.timeout(36500)]),
        (s) => {
          if (!controller.signal.aborted) setSteps((prev) => [...prev, s])
        }
      )
      if (controller.signal.aborted) return
      setInput(value.state)
      setResult(value)
      remember(value)
      if (value.status !== 'clarify') setRequest('')
    } catch {
      if (!controller.signal.aborted)
        setError(
          'The connection stopped before verification. Your settings are intact. Retry, or turn off live review in settings.'
        )
    } finally {
      if (active.current === controller) {
        active.current = null
        setLoading(false)
      }
    }
  }
  const solution = result?.solution
  const proposals = solution?.proposal ? [solution.proposal, ...solution.alternatives] : []
  const proposal = proposals[choice] || null
  return {
    mode,
    input,
    request,
    setRequest,
    steps,
    result,
    previous,
    choice,
    setChoice,
    live,
    setLive,
    error,
    loading,
    clear,
    reset,
    update,
    lock,
    fault,
    run,
    stop,
    view,
    config: cases[mode],
    solution,
    proposal,
    proposals,
  }
}
export type Runner = ReturnType<typeof useRun>
