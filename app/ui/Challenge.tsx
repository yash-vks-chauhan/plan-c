import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Fullscreen,
  Lock,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react'
import { motion } from 'motion/react'
import { cases, checkNight, conflicts, label, type Schedule } from '../../src/engine'
import { Station } from './Station'
import {
  NYC,
  ReportButton,
  ResultSummary,
  RunButton,
  SettingsButton,
  Working,
  Overlay,
  settingsCount,
} from './common'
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
}
export function Challenge({ runner: r, settings, report, inspect, planner, help }: Props) {
  const [guess, setGuess] = useState<number | null>(null)
  const [night, setNight] = useState(5)
  const [focus, setFocus] = useState<number | null>(null)
  const [large, setLarge] = useState(false)
  const picked = guess && !r.input.locks.includes(guess) ? guess : null
  const preview: Schedule =
    r.proposal ?? (!r.result && picked ? { ...c.original, [picked]: 6 } : c.original)
  const bad = conflicts(c, preview, r.input.faults)
  const checks = checkNight(c, preview, night, r.input.faults)[0]
  const pass = checks.clear.length > 0
  const reason = bad.length
    ? 'Neither pair works on Jan ' + bad[0].night + '.'
    : 'One complete pair works on each night.'
  const reset = () => {
    r.reset()
    setGuess(null)
    setNight(5)
    setFocus(null)
  }
  const board = (
    <div className="board">
      <header className="board-top">
        <NYC short />
        <div className="flex items-center gap-3">
          <div className="night-tabs" role="group" aria-label="Preview a night">
            {c.nights.map((n) => (
              <button key={n} aria-pressed={night === n} onClick={() => setNight(n)}>
                Jan {n}
              </button>
            ))}
          </div>
          <button
            className="icon-button"
            title={large ? 'Collapse diagram' : 'Expand diagram'}
            aria-label={large ? 'Collapse diagram' : 'Expand diagram'}
            onClick={() => setLarge(!large)}
          >
            {large ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </header>
      <div className="station-frame">
        <Station
          schedule={preview}
          night={night}
          faults={r.input.faults}
          inspect={(id) => {
            setLarge(false)
            inspect(id)
          }}
          focus={focus}
          setFocus={setFocus}
        />
      </div>
      <div className="board-caption">
        <div className="legend">
          <span>
            <i className="out" />
            Affected
          </span>
          <span>
            <i />
            Outside work
          </span>
        </div>
        <span className="schematic">Schematic · Select a lift to inspect</span>
      </div>
      <div className={'board-status ' + (pass ? 'ok' : 'blocked')} role="status">
        <span className="state-icon">{pass ? <Check size={17} /> : <X size={17} />}</span>
        <span>
          <b>
            {pass
              ? checks.clear.length === 2
                ? 'Both exit pairs available'
                : 'One exit pair available'
              : 'Both exit pairs affected'}
          </b>
          <span className="status-text">
            {pass
              ? checks.clear.map((p) => p.map(label).join(' → ')).join('  ·  ')
              : 'No complete chain from the L platform'}
          </span>
        </span>
        <span className="pair-count" aria-label={checks.clear.length + ' of 2 exit pairs available'}>
          {checks.clear.length}
          <span> / 2</span>
        </span>
      </div>
    </div>
  )
  return (
    <div className="challenge-page">
      <div className="page-heading">
        <div>
          <h1>
            Keep an exit open<span className="dot">.</span>
          </h1>
          <p>Three elevators are due for maintenance. Two exit routes depend on them.</p>
        </div>
        <button className="btn secondary help-btn" onClick={help}>
          <CircleHelp size={17} />
          How it works
        </button>
      </div>
      <div className="challenge-layout">
        {large ? (
          <>
            <div className="board-placeholder" />
            <Overlay close={() => setLarge(false)} title="Station cross-section" wide>
              {board}
            </Overlay>
          </>
        ) : (
          board
        )}
        <section className="panel move-card">
          {r.loading ? (
            <Working runner={r} />
          ) : r.result ? (
            <div className="after-run">
              <ResultSummary runner={r} details={report} />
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
              <div className="card-actions">
                <ReportButton open={report} />
                <button className="btn primary wide-btn" onClick={planner}>
                  Open full planner <ArrowRight size={17} className="end" />
                </button>
                <div className="flex items-center justify-between gap-2">
                  <SettingsButton
                    runner={r}
                    open={() => {
                      setGuess(null)
                      settings()
                    }}
                  />
                  <button className="btn ghost" onClick={reset}>
                    <RotateCcw size={15} />
                    Reset
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div className="eyebrow blue">
                  <CalendarDays size={15} /> JAN 5, 2027
                </div>
                <span className="small-meta">10 PM – 6 AM ET</span>
              </div>
              <h2>{settingsCount(r) > 0 ? 'Test your constraints' : 'Move one job'}</h2>
              <p className="choice-hint">
                Which elevator would you move to Jan 6 to keep an exit on both nights?
              </p>
              <div className="choices" role="group" aria-label="Move one elevator to January 6">
                {c.ids.map((i) => {
                  const locked = r.input.locks.includes(i),
                    selected = picked === i
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={locked}
                      aria-pressed={selected}
                      onClick={() => {
                        setGuess(selected ? null : i)
                        setNight(5)
                      }}
                      onMouseEnter={() => setFocus(i)}
                      onMouseLeave={() => setFocus(null)}
                      onFocus={() => setFocus(i)}
                      onBlur={() => setFocus(null)}
                      className="choice"
                    >
                      <span className="choice-sign">
                        <LiftGlyph />
                      </span>
                      <span>
                        <strong>{label(i)}</strong>
                        <span>{routes[i]}</span>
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
              <div className="feedback" aria-live="polite">
                {picked ? (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={picked}
                    className={bad.length ? 'bad' : 'good'}
                  >
                    {bad.length ? <TriangleAlert size={17} /> : <CircleCheck size={17} />}
                    <span>{reason}</span>
                  </motion.div>
                ) : (
                  <span>
                    {settingsCount(r)
                      ? 'The agent may need to move multiple jobs.'
                      : 'Jan 6 is a hypothetical work window.'}
                  </span>
                )}
              </div>
              <div className="card-actions">
                <RunButton runner={r} primary="Ask Plan C to solve" />
                <div className="flex items-center justify-between gap-2">
                  <SettingsButton
                    runner={r}
                    open={() => {
                      settings()
                    }}
                  />
                  <button className="btn ghost" onClick={reset} disabled={!settingsCount(r) && !picked}>
                    <RotateCcw size={15} />
                    Reset
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
      <div className="challenge-footer">
        <p>
          Based on MTA work scheduled at 14 St / 6 Av. <span>Planning simulation only.</span>
        </p>
        <button className="text-link" onClick={planner}>
          Explore all 9 jobs <ArrowRight size={16} />
        </button>
      </div>
    </div>
  )
}
function LiftGlyph() {
  return (
    <svg
      width="25"
      height="25"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 25V10a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v15M3.5 25h21M14 9v16M8 5.5l2.5-2.7L13 5.5m2.2-2.7 2.5 2.7 2.5-2.7" />
    </svg>
  )
}
