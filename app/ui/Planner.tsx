import { Stage } from './Stage'
import { Resilience } from './Resilience'
import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  ChevronDown,
  Check,
  ChevronRight,
  CalendarDays,
  Clock3,
  Lock,
  LockOpen,
  Plus,
  RotateCcw,
  Settings2,
  ShieldCheck,
  TriangleAlert,
  Waypoints,
  X,
} from 'lucide-react'
import {
  assetNames,
  cases,
  changes,
  checkNight,
  conflicts,
  label,
  verifyProposal,
  type Schedule,
} from '../../src/engine'
import { type Runner } from './useRun'
import {
  Overlay,
  RunButton,
  SettingsButton,
  Working,
  ResultSummary,
  Faults,
  ReportButton,
  NYC,
  ModelNote,
} from './common'

const c = cases.planner
type Props = { runner: Runner; settings: () => void; report: () => void; inspect: (id: number) => void }
export function Planner({ runner: r, settings, report, inspect }: Props) {
  const [before, setBefore] = useState(false)
  const [view, setView] = useState(false)
  const [night, setNight] = useState(c.nights[0])
  const shown = before ? null : r.proposal
  const schedule = shown || c.original
  const flags = conflicts(c, schedule, r.input.faults)
  const start = conflicts(c, c.original, r.input.faults)
  const moved = changes(c, schedule)
  const ok = shown && verifyProposal(r.input, shown).ok
  const run = (text: string) => {
    setBefore(false)
    void r.run(text)
  }
  const reset = () => {
    setBefore(false)
    r.reset()
  }
  return (
    <div className="planner-page">
      <div className="page-heading">
        <div>
          <h1>
            Maintenance planner<span className="dot">.</span>
          </h1>
          <p>
            Keep nine jobs across three nights. Find the fewest changes that protect the modeled
            journeys.
          </p>
        </div>
        <div className="planner-tools">
          <button type="button" className="btn secondary" onClick={() => setView(true)}>
            <Box size={17} />
            View L exits in 3D
          </button>
          <button className="btn secondary" onClick={reset}>
            <RotateCcw size={16} />
            Reset plan
          </button>
        </div>
        {view && (
          <Overlay
            title={'L exits · ' + (shown ? 'Proposed' : 'Original') + ' schedule'}
            wide
            close={() => setView(false)}
          >
            <Stage
              schedule={schedule}
              night={night}
              nights={c.nights}
              onNight={setNight}
              faults={r.input.faults}
              inspect={(id) => {
                setView(false)
                inspect(id)
              }}
              operation
              comparison={
                r.proposal ? { original: c.original, revised: r.proposal, name: 'Proposed' } : undefined
              }
              switchPlan={r.proposal ? () => setBefore((value) => !value) : undefined}
            />
          </Overlay>
        )}
      </div>
      <div className="planner-layout">
        <div className="stack">
          <section className="panel schedule-panel">
            <header className="section-head">
              <div>
                <NYC />
                <div className="section-meta">Jan 2027 · 10 PM – 6 AM ET</div>
              </div>
              {r.proposal ? (
                <div className="switcher" role="group" aria-label="Schedule view">
                  <button aria-pressed={before} onClick={() => setBefore(true)}>
                    Original
                  </button>
                  <button aria-pressed={!before} onClick={() => setBefore(false)}>
                    Proposed
                  </button>
                </div>
              ) : (
                <span className="tag">
                  <CalendarDays size={14} /> MTA schedule
                </span>
              )}
            </header>
            <div className="quick-stats">
              <div>
                <span>Journey conflicts</span>
                <b className={flags.length ? 'risk-fg' : 'safe-fg'}>
                  {shown && (
                    <>
                      <span>{start.length}</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                  {flags.length}
                </b>
              </div>
              <div>
                <span>Jobs moved</span>
                <b>
                  {moved.length}
                  <span> / 9</span>
                </b>
              </div>
              <div>
                <span>Jobs locked</span>
                <b>
                  {r.input.locks.length}
                  <span> / 9</span>
                </b>
              </div>
            </div>
            <table className="schedule-table">
              <caption className="sr-only">
                Nine elevator jobs. Choose a lift to read its instructions or lock its original night.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Elevator</th>
                  {c.nights.map((n, i) => (
                    <th scope="col" key={n}>
                      Jan {n}
                      <small>{c.capacities![i]} jobs</small>
                    </th>
                  ))}
                  <th scope="col">Lock</th>
                </tr>
              </thead>
              <tbody>
                {c.ids.map((id) => {
                  const lock = r.input.locks.includes(id),
                    changed = moved.includes(id),
                    LockIcon = lock ? Lock : LockOpen
                  return (
                    <tr key={id} className={changed ? 'moved' : ''}>
                      <th scope="row">
                        <button className="job-name" onClick={() => inspect(id)}>
                          <b>{label(id)}</b>
                          <span>{assetNames[id]}</span>
                          <ChevronRight size={14} />
                        </button>
                      </th>
                      {c.nights.map((n) => {
                        const original = c.original[id] === n
                        const on = schedule[id] === n
                        const fault = r.input.faults.some((f) => f.id === id && f.night === n)
                        return (
                          <td key={n}>
                            <span className="date-cell">
                              {on ? (
                                <span
                                  className={
                                    'job-chip ' + (changed ? 'new' : original && lock ? 'locked' : '')
                                  }
                                >
                                  {lock ? (
                                    <Lock size={13} />
                                  ) : changed ? (
                                    <ArrowRight size={15} />
                                  ) : (
                                    <i />
                                  )}
                                  {changed ? 'Moved' : 'Work'}
                                </span>
                              ) : original ? (
                                <span className="old-chip">Work</span>
                              ) : (
                                <span className="dash">–</span>
                              )}
                              {fault && (
                                <b title="Extra outage" className="outage-mark">
                                  <TriangleAlert size={14} />
                                  <span className="sr-only">Simulated outage</span>
                                </b>
                              )}
                            </span>
                          </td>
                        )
                      })}
                      <td>
                        <button
                          className="icon-button lock-btn"
                          aria-label={(lock ? 'Unlock ' : 'Lock ') + label(id)}
                          title={(lock ? 'Unlock ' : 'Lock ') + label(id) + ' on Jan ' + c.original[id]}
                          aria-pressed={lock}
                          onClick={() => {
                            setBefore(false)
                            r.lock(id)
                          }}
                        >
                          <LockIcon size={17} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className="board-tail">
              {shown && ok ? (
                <span className="verified">
                  <ShieldCheck size={17} /> All constraints checked
                </span>
              ) : (
                <span>Select an elevator for its source text.</span>
              )}
              {shown && ok && (
                <button
                  className="text-link test-link"
                  onClick={() => {
                    const t = document.getElementById('stress-test')
                    t?.focus({ preventScroll: true })
                    t?.scrollIntoView({ block: 'start' })
                  }}
                >
                  Test another failure <ArrowRight size={14} />
                </button>
              )}
              {r.proposals.length > 1 && (
                <label className="alt-picker">
                  Tied plans
                  <select
                    aria-label="Choose an equally minimal plan"
                    value={r.choice}
                    onChange={(e) => {
                      r.setChoice(+e.target.value)
                      setBefore(false)
                    }}
                  >
                    {r.proposals.map((_, i) => (
                      <option key={i} value={i}>
                        Option {i + 1}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </section>
          {shown && ok && <Resilience key={r.result!.id} runner={r} onReplan={() => setBefore(false)} />}
          <Checks runner={r} schedule={schedule} inspect={inspect} />
        </div>
        <div className="stack right-col">
          <section className="panel agent-card" id="agent-panel">
            <div className="flex items-center justify-between gap-3">
              <div className="agent-label">
                <span className="agent-icon">
                  <Waypoints size={20} />
                </span>{' '}
                Plan C agent
              </div>
              <SettingsButton runner={r} open={settings} compact />
            </div>
            {r.loading ? (
              <Working runner={r} />
            ) : (
              <>
                {r.result && (
                  <>
                    <ResultSummary runner={r} details={report} />
                    {r.solution && <ReportButton open={report} />}
                    {r.result.inference === 'Replay' && <ModelNote result={r.result} />}
                    <hr />
                  </>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    run(r.request)
                  }}
                >
                  <label htmlFor="operator">
                    {r.result ? 'Revise the plan' : 'Operator instruction'} <span>Optional</span>
                  </label>
                  <textarea
                    id="operator"
                    placeholder="Keep EL610 on January 5. Find another solution."
                    rows={3}
                    maxLength={240}
                    value={r.request}
                    onChange={(e) => r.setRequest(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault()
                        run(r.request)
                      }
                    }}
                  />
                  <div className="examples">
                    <button type="button" onClick={() => r.setRequest('Keep EL610 on January 5.')}>
                      Lock EL610
                    </button>
                    <button
                      type="button"
                      onClick={() => r.setRequest('Keep EL609 and EL610 on January 5.')}
                    >
                      Lock both L lifts
                    </button>
                    {!r.result && (
                      <button
                        type="button"
                        onClick={() => r.setRequest('Keep the uptown 1/2/3 elevator fixed.')}
                      >
                        Use a direction
                      </button>
                    )}
                  </div>
                  {r.input.locks.length > 0 && (
                    <div className="constraint-chips">
                      <span className="caption">Active locks</span>
                      {r.input.locks.map((id) => (
                        <button
                          type="button"
                          key={id}
                          onClick={() => r.lock(id)}
                          aria-label={'Remove lock on ' + label(id)}
                        >
                          <Lock size={12} />
                          {label(id)}
                          <X size={13} />
                        </button>
                      ))}
                    </div>
                  )}
                  <Faults runner={r} />
                  <button type="button" className="btn ghost add-outage" onClick={settings}>
                    <Plus size={16} /> Simulate an outage
                  </button>
                  <RunButton runner={r} primary={r.result ? 'Replan' : 'Run Plan C'} submit />
                  <p className="caption">
                    Lock jobs by ID or 1/2/3 direction. Don’t include personal data. Model review uses
                    public notices and your instruction when enabled.
                  </p>
                </form>
              </>
            )}
          </section>
          <details className="panel rules-card" open={!r.result}>
            <summary>
              Planning rules <ChevronDown size={18} />
            </summary>
            <ul>
              <li>Keep the nightly job counts at 3, 2 and 4.</li>
              <li>Respect every lock and simulated outage.</li>
              <li>Preserve at least one alternative for each of the three checks on every night.</li>
              <li>Minimize jobs moved, then total calendar days shifted.</li>
            </ul>
            <p className="caption">
              A human must confirm the inferred transfer and operational feasibility. No work order is
              sent.
            </p>
          </details>
        </div>
      </div>
    </div>
  )
}
function Checks({
  runner: r,
  schedule,
  inspect,
}: {
  runner: Runner
  schedule: Schedule
  inspect: (id: number) => void
}) {
  return (
    <section className="panel checks-panel">
      <h2>Journey checks</h2>
      <p>Open a check to inspect the remaining elevator pairs on each night.</p>
      {c.rules.map((rule, i) => {
        const nights = c.nights.map((n) => ({ n, check: checkNight(c, schedule, n, r.input.faults)[i] }))
        const failed = nights.filter((d) => !d.check.clear.length)
        return (
          <details key={rule.key}>
            <summary>
              <span className={'rule-status ' + (failed.length ? 'bad' : 'good')}>
                {failed.length ? <TriangleAlert size={17} /> : <Check size={18} />}
              </span>
              <span>
                <b>{rule.title}</b>
                <small>
                  {rule.kind} ·{' '}
                  {failed.length
                    ? 'Affected on Jan ' + failed.map((x) => x.n).join(', ')
                    : 'Passes all three nights'}
                </small>
              </span>
              <ChevronDown size={18} className="end" />
            </summary>
            <p>{rule.detail}</p>
            <div className="check-detail">
              {nights.map(({ n, check }) => (
                <div key={n}>
                  <b>Jan {n}</b>
                  <span>
                    {check.clear.length
                      ? check.clear.map((p) => p.map(label).join(' → ')).join(' or ')
                      : 'All modeled alternatives affected'}
                  </span>
                </div>
              ))}
            </div>
            <div className="examples">
              {rule.sources.map((i) => (
                <button key={i} onClick={() => inspect(i)}>
                  {label(i)} notice <ArrowUpRight size={13} />
                </button>
              ))}
            </div>
          </details>
        )
      })}
      <p className="caption">
        EL613 and EL614 count as jobs. Their platform alternatives remain unverified.
      </p>
    </section>
  )
}
