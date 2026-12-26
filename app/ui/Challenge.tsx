import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Clapperboard,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Clock,
  Lock,
  RotateCcw,
  Split,
  TriangleAlert,
  X,
  Zap,
} from 'lucide-react'
import { motion } from 'motion/react'
import { cases, checkNight, conflicts, label, type Schedule } from '../../src/engine'
import { type LiftId } from '../../src/ride'
import { Stage, type Premiere } from './Stage'
import { ReportButton, ResultSummary, RunButton, SettingsButton, Working, settingsCount } from './common'
import type { Runner } from './useRun'

const routes: Record<number, string> = {
  609: 'L platform to east mezzanine',
  610: 'L platform to west mezzanine',
  611: 'East mezzanine to street',
}
const c = cases.challenge
type Props = {
  runner: Runner
  settings: () => void
  report: () => void
  inspect: (id: number) => void
  planner: () => void
  help: () => void
  feature?: Premiere
}
export function Challenge({ runner: r, settings, report, inspect, planner, help, feature }: Props) {
  const [guess, setGuess] = useState<number | null>(null)
  const [night, setNight] = useState(5)
  const [focus, setFocus] = useState<number | null>(null)
  const [before, setBefore] = useState(false)
  const [frozen, setFrozen] = useState<Schedule | null>(null)
  const picked = guess && !r.input.locks.includes(guess) ? guess : null
  const preview: Schedule = r.result
    ? before
      ? c.original
      : (r.proposal ?? c.original)
    : (frozen ?? (picked ? { ...c.original, [picked]: 6 } : c.original))
  const bad = conflicts(c, preview, r.input.faults)
  const reason = bad.length
    ? 'Neither pair works on Jan ' + bad[0].night + '.'
    : 'One complete pair works on each night.'
  const reset = () => {
    r.reset()
    setGuess(null)
    setNight(5)
    setFocus(null)
    setBefore(false)
    setFrozen(null)
  }
  const toggleOutage = (id: LiftId, n = night) => {
    if (r.loading) return
    if (r.proposal && !before) {
      const moved = c.ids.filter((i) => r.proposal?.[i] === 6)
      setGuess(moved.length === 1 ? moved[0] : null)
      setFrozen(moved.length > 1 ? r.proposal : null)
    } else if (r.result) {
      setFrozen(null)
      setGuess(null)
    }
    setBefore(false)
    r.fault({ id, night: n })
  }
  const configure = () => {
    if (r.result) setGuess(null)
    setFrozen(null)
    setBefore(false)
    settings()
  }
  return (
    <div className="simulation-page">
      <Stage
        feature={feature}
        schedule={feature ? c.original : preview}
        night={feature ? 5 : night}
        nights={c.nights}
        onNight={setNight}
        faults={feature ? [] : r.input.faults}
        comparison={
          feature
            ? { original: c.original, revised: { ...c.original, 610: 6 }, name: 'Move EL610' }
            : r.proposal || picked || frozen
              ? {
                  original: c.original,
                  revised: r.proposal ?? preview,
                  name: r.proposal ? 'Proposed' : 'Your move',
                }
              : undefined
        }
        focus={feature ? null : focus}
        inspect={inspect}
        onFailure={r.loading ? undefined : (id) => toggleOutage(id)}
      />
      <section className="mission" aria-label="Challenge controls">
        <div className="dispatch">
          <div className="mission-strap">
            <a href="#ride" className="muted-action replay-link">
              <Clapperboard size={15} /> Replay intro
            </a>
            <button type="button" className="muted-action" onClick={help}>
              <CircleHelp size={15} />
              How it works
            </button>
          </div>
          {r.loading ? (
            <Working runner={r} />
          ) : r.result ? (
            <div className="after-run">
              <ResultSummary runner={r} details={report} />
              {r.proposal && (
                <div className="compare-switch" role="group" aria-label="Compare schedules">
                  <button aria-pressed={before} onClick={() => setBefore(true)}>
                    Original
                  </button>
                  <button aria-pressed={!before} onClick={() => setBefore(false)}>
                    Proposed
                  </button>
                </div>
              )}
              <div className="night-summary">
                {c.nights.map((n) => {
                  const clear = checkNight(c, preview, n, r.input.faults)[0].clear
                  return (
                    <button
                      key={n}
                      className={clear.length ? 'safe' : 'risk'}
                      onClick={() => setNight(n)}
                      aria-pressed={night === n}
                    >
                      <span>Jan {n}</span>
                      <strong>{clear.length ? clear[0].map(label).join(' → ') : 'No clear pair'}</strong>
                      <ChevronRight size={16} />
                    </button>
                  )
                })}
              </div>
              {r.proposal && !before && (
                <div className="countertest">
                  <div>
                    <Zap size={15} />
                    <b>Break the backup</b>
                  </div>
                  <p>Try one more outage. Does the new plan hold?</p>
                  <div>
                    {(checkNight(c, preview, night, r.input.faults)[0].clear[0] ?? []).map((id) => (
                      <button type="button" key={id} onClick={() => toggleOutage(id as LiftId)}>
                        Fail {label(id)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="card-actions">
                <ReportButton open={report} />
                <button className="btn primary wide-btn" onClick={planner}>
                  Open full planner <ArrowRight size={17} className="end" />
                </button>
                <div className="flex items-center justify-between gap-2">
                  <SettingsButton runner={r} open={configure} />
                  <button className="btn ghost" onClick={reset}>
                    <RotateCcw size={15} />
                    Reset
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <h1>
                Keep an exit open<span>.</span>
              </h1>
              <p className="brief">
                Three elevators are scheduled for maintenance. Move one job to Jan 6 so a rider can reach
                the street on both nights.
              </p>
              <div className="work-window">
                <span>
                  <CalendarDays size={15} />
                  Jan 5, 2027
                </span>
                <i />
                <span>
                  <Clock size={14} />
                  10 PM – 6 AM ET
                </span>
              </div>
              <div className="question">
                <h2>{frozen ? 'Test the last proposal' : 'Which job would you move?'}</h2>
              </div>
              <div className="choices" role="group" aria-label="Move one elevator to January 6">
                {c.ids.map((id) => {
                  const locked = r.input.locks.includes(id)
                  const selected = frozen ? frozen[id] === 6 : picked === id
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={locked}
                      aria-pressed={selected}
                      onClick={() => {
                        setFrozen(null)
                        setGuess(selected && !frozen ? null : id)
                        setNight(5)
                      }}
                      onMouseEnter={() => setFocus(id)}
                      onMouseLeave={() => setFocus(null)}
                      onFocus={() => setFocus(id)}
                      onBlur={() => setFocus(null)}
                      className="choice"
                    >
                      <span className="choice-sign">
                        <LiftGlyph />
                      </span>
                      <span>
                        <strong>{label(id)}</strong>
                        <span>{routes[id]}</span>
                      </span>
                      {locked ? (
                        <Lock className="end" size={16} />
                      ) : (
                        <span className="radio end">
                          {selected && <Check size={14} strokeWidth={3} />}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              {r.input.faults.length > 0 && (
                <div className="interrupted">
                  {r.input.faults.map((f) => (
                    <button
                      type="button"
                      key={f.id + '-' + f.night}
                      aria-label={'Remove extra outage EL' + f.id + ' Jan ' + f.night}
                      onClick={() => toggleOutage(f.id as LiftId, f.night)}
                    >
                      <Zap size={13} />
                      {label(f.id)} out · Jan {f.night} <X size={13} />
                    </button>
                  ))}
                </div>
              )}
              <div className="feedback" aria-live="polite">
                {picked || frozen || r.input.faults.length ? (
                  <motion.div
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={reason}
                    className={bad.length ? 'bad' : 'good'}
                  >
                    {bad.length ? <TriangleAlert size={16} /> : <CircleCheck size={16} />}
                    <span>{reason}</span>
                  </motion.div>
                ) : (
                  <span>
                    {settingsCount(r)
                      ? 'Locks may require more than one change.'
                      : 'Jan 6 is a hypothetical work window.'}
                  </span>
                )}
              </div>
              <div className="card-actions">
                <RunButton runner={r} primary="Ask Plan C to solve" />
                <div className="flex items-center justify-between gap-2">
                  <SettingsButton runner={r} open={configure} />
                  <button
                    className="btn ghost"
                    onClick={reset}
                    disabled={!settingsCount(r) && !picked && !frozen}
                  >
                    <RotateCcw size={15} />
                    Reset
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
        {!r.result && !r.loading && (
          <button type="button" className="more-work" onClick={planner}>
            <span>
              <Split size={17} />
              Explore all 9 jobs
            </span>
            <ArrowUpRight size={17} />
          </button>
        )}
      </section>
    </div>
  )
}
function LiftGlyph() {
  return (
    <svg
      width="23"
      height="23"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 25V10a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v15M3.5 25h21M14 9v16M8 5.5l2.5-2.7L13 5.5m2.2-2.7 2.5 2.7L23 3" />
    </svg>
  )
}
