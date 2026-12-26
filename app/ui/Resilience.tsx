import { useState } from 'react'
import { ArrowRight, Check, Minus, TriangleAlert, X } from 'lucide-react'
import { cases, label } from '../../src/engine'
import { stressPlan, comparePlans, type Cell } from '../../src/resilience'
import type { Runner } from './useRun'

const names = {
  breaks: 'A journey check fails',
  holds: 'Every check still passes',
  work: 'In the proposed work window',
  out: 'Already modeled as out',
}
export function Resilience({ runner: r, onReplan }: { runner: Runner; onReplan: () => void }) {
  const [selected, setSelected] = useState<Cell | null>(null)
  const here = stressPlan(r.input, r.proposal!)
  const scores = comparePlans(r.input, r.proposals)
  const pick = here.cells.find(
    (cell) =>
      cell.id === selected?.id &&
      cell.night === selected?.night &&
      ['holds', 'breaks'].includes(cell.status)
  )
  const current =
    pick ??
    here.cells.find((cell) => cell.status === 'breaks') ??
    here.cells.find((cell) => cell.status === 'holds')
  const best = Math.min(...scores.map((s) => s.breaks))
  function tryOutage() {
    if (!current || r.request.trim()) return
    const faults = [...r.input.faults, { id: current.id, night: current.night }]
    onReplan()
    void r.run('', { ...r.input, faults })
    document.getElementById('agent-panel')?.scrollIntoView({ block: 'start' })
  }
  return (
    <section className="panel checks-panel resilience" id="stress-test" tabIndex={-1}>
      <div className="flex items-center justify-between gap-2 wrap">
        <h2>What if one more lift fails?</h2>
        <span className="tag">Option {r.choice + 1}</span>
      </div>
      <p>
        In{' '}
        <strong>
          {here.breaks} of {here.tested}
        </strong>{' '}
        tests, one extra outage breaks a journey check. Each test takes a different lift out for one
        night. Select a cell to see why.
      </p>
      <table className="stress-table">
        <caption className="sr-only">
          Additional failures for option {r.choice + 1}. Dates in January 2027.
        </caption>
        <thead>
          <tr>
            <th scope="col">Jan</th>
            {here.ids.map((id) => (
              <th key={id} scope="col">
                <span>EL</span>
                {id}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cases.planner.nights.map((n) => (
            <tr key={n}>
              <th scope="row">{n}</th>
              {here.cells
                .filter((x) => x.night === n)
                .map((cell) => {
                  const disabled = cell.status === 'work' || cell.status === 'out'
                  const active = current?.id === cell.id && current?.night === n
                  const title = label(cell.id) + ' on Jan ' + n + ' · ' + names[cell.status]
                  return (
                    <td key={cell.id}>
                      {disabled ? (
                        <span className="unavailable" title={title}>
                          <Minus size={15} />
                          <span className="sr-only">{title}</span>
                        </span>
                      ) : (
                        <button
                          className={cell.status}
                          type="button"
                          title={title}
                          aria-label={title}
                          aria-pressed={active}
                          onClick={() => setSelected(cell)}
                        >
                          {cell.status === 'breaks' ? <X size={17} /> : <Check size={17} />}
                        </button>
                      )}
                    </td>
                  )
                })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="test-legend">
        <span className="risk-fg">
          <X size={14} /> Breaks a check
        </span>
        <span className="safe-fg">
          <Check size={14} /> Passes
        </span>
        <span>
          <Minus size={14} /> Work or outage
        </span>
      </div>
      {current && (
        <div className="test-choice">
          <div aria-live="polite">
            <h3>
              {label(current.id)} out on Jan {current.night}
            </h3>
            <p>
              {current.status === 'breaks'
                ? 'Fails · ' + current.journeys.join(' and ')
                : 'All modeled alternatives still have a path.'}
            </p>
          </div>
          <button
            type="button"
            className="btn secondary"
            onClick={tryOutage}
            disabled={!!r.request.trim()}
          >
            Replan with outage <ArrowRight size={15} />
          </button>
        </div>
      )}
      {r.request.trim() && (
        <p className="caption">Run or clear your pending instruction before testing an outage.</p>
      )}
      {scores.length > 1 && (
        <div className="compare-plans">
          <h3>Compare tied plans</h3>
          <p>
            Choose an option to see its schedule.{' '}
            {best < here.breaks
              ? 'Another option has fewer failing tests.'
              : 'This option has the fewest failing tests among the plans shown.'}
          </p>
          <div className="test-options">
            {scores.map((s) => (
              <button
                type="button"
                key={s.choice}
                aria-pressed={s.choice === r.choice + 1}
                onClick={() => r.setChoice(s.choice - 1)}
              >
                <span>Option {s.choice}</span>
                <b>
                  {s.breaks} / {s.tested}
                </b>
                <small>fail</small>
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="caption">
        This is a count of scenarios, with no estimate of their likelihood. EL613 and EL614 have no
        journey rule, so their outages are excluded. Already unavailable lifts are skipped.
      </p>
    </section>
  )
}
