import { type ReactNode, useRef, useEffect, useState } from 'react'
import { motion } from 'motion/react'
import {
  TrainFront,
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  CalendarDays,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  Database,
  ExternalLink,
  LoaderCircle,
  Lock,
  LockOpen,
  Plus,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
  TriangleAlert,
  X,
  FileText,
  Waypoints,
  ScanSearch,
  ListChecks,
  Route,
  Table2,
  ShieldCheck,
  ClipboardList,
} from 'lucide-react'
import {
  assetNames,
  allAssets,
  label,
  jobs,
  sourceFor,
  cases,
  stamp,
  nyDate,
  type Mode,
} from '../../src/engine'
import { assetLink, urls } from '../../src/sources'
import type { Analysis, Step } from '../../src/contracts'
import { optionSummary } from '../../src/report'
import type { Runner } from './useRun'

export function SourceLink({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="text-link">
      {children}
      <ArrowUpRight size={15} />
    </a>
  )
}
export const duration = (n: number) =>
  n >= 1000 ? (n / 1000).toFixed(2) + ' s' : n < 1 ? '<1 ms' : Math.round(n) + ' ms'
export function NYC({ short = false }: { short?: boolean }) {
  return (
    <span className="nyc">
      <span className="train-token">
        <TrainFront size={18} aria-hidden="true" />
      </span>
      14 St / 6 Av{!short && <span>Manhattan</span>}
    </span>
  )
}
export const modes = { challenge: 'Challenge', planner: 'Planner' }
export function Overlay({
  title,
  subtitle,
  close,
  children,
  wide = false,
}: {
  title: string
  subtitle?: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    const prev = document.activeElement as HTMLElement | null
    dialog?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
      dialog?.close()
      prev?.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={'overlay' + (wide ? ' wide' : '')}
      aria-labelledby="overlay-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-inner">
        <header className="modal-head">
          <div>
            {subtitle && <div className="eyebrow">{subtitle}</div>}
            <h2 id="overlay-title">{title}</h2>
          </div>
          <button type="button" className="icon-button" aria-label="Close dialog" onClick={close}>
            <X size={21} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </dialog>
  )
}
export function AssetInfo({ id, runner }: { id: number; runner: Runner }) {
  const item = sourceFor(id)
  const original = jobs.find((j) => j.equipment === label(id))
  const relevant = runner.config.rules.filter((r) => r.paths.flat().includes(id))
  return (
    <div className="stack">
      <p className="lead">{item?.notes}</p>
      {original && (
        <div className="inset">
          <h3>
            <CalendarDays size={17} /> Published work window
          </h3>
          <p>
            {original.outagedate} – {original.estimatedreturntoservice} ET
          </p>
          <small>Scheduled work · MTA snapshot from Dec 26, 2026 UTC</small>
        </div>
      )}
      {relevant.map((r) => (
        <div key={r.key}>
          <div className="flex items-center gap-2 wrap">
            <h3>{r.title}</h3>
            <span className="tag">{r.kind}</span>
          </div>
          <p>{r.detail}</p>
        </div>
      ))}
      {!relevant.length && (
        <p className="notice">
          This job counts toward the nightly workload. Its platform alternatives are outside the current
          journey checks.
        </p>
      )}
      <div>
        <h3>Alternative instructions</h3>
        <blockquote>{item?.alternative_route}</blockquote>
        <SourceLink url={assetLink(label(id))}>View the MTA equipment record</SourceLink>
      </div>
      <p className="caption">
        Source text may change. This planning simulation gives no travel guidance.
      </p>
    </div>
  )
}
const meta: Record<string, [typeof Database, string]> = {
  getMaintenance: [Database, 'Read maintenance schedule'],
  inspectEquipment: [ScanSearch, 'Inspect the equipment'],
  extractDependencies: [Waypoints, 'Trace backup routes'],
  simulateOutages: [Route, 'Simulate simultaneous outages'],
  optimizeSchedule: [Table2, 'Search possible schedules'],
  verifyProposal: [ShieldCheck, 'Verify independently'],
  generateReport: [ClipboardList, 'Write the report'],
}
export function Trace({
  steps,
  full = false,
  waiting = false,
}: {
  steps: Step[]
  full?: boolean
  waiting?: boolean
}) {
  return (
    <ol className={'trace' + (full ? ' full' : '')}>
      {steps.map((s, i) => {
        const [Icon, title] = meta[s.tool] || [ListChecks, s.tool]
        return (
          <li key={s.tool + i} className={s.status}>
            <div className="step-dot">
              <Icon size={16} />
            </div>
            <div>
              <div className="step-title">
                <strong>{title}</strong>
                <small>{duration(s.ms)}</small>
              </div>
              {full && <code>{s.tool}()</code>}
              <p>{s.detail}</p>
            </div>
          </li>
        )
      })}
      {waiting && (
        <li className="waiting">
          <div className="step-dot">
            <LoaderCircle className="spin" size={16} />
          </div>
          <p>{steps.length ? 'Reviewing the evidence…' : 'Starting investigation…'}</p>
        </li>
      )}
    </ol>
  )
}
export function RunButton({
  runner,
  primary = 'Run Plan C',
  submit = false,
}: {
  runner: Runner
  primary?: string
  submit?: boolean
}) {
  return (
    <>
      {runner.loading ? (
        <button type="button" className="btn secondary wide-btn" key="stop" onClick={runner.stop}>
          <Square size={15} /> Stop investigation
        </button>
      ) : (
        <button
          type={submit ? 'submit' : 'button'}
          className="btn primary wide-btn"
          key="run"
          onClick={submit ? undefined : () => runner.run()}
        >
          <span className="run-symbol">
            <Play size={15} fill="currentColor" />
          </span>
          {primary}
          <ArrowRight className="end" size={18} />
        </button>
      )}
      {runner.error && (
        <p role="alert" className="notice bad">
          {runner.error}
        </p>
      )}
    </>
  )
}
export function Working({ runner }: { runner: Runner }) {
  return (
    <section className="working stack" aria-live="polite" aria-atomic="false">
      <h2>
        <LoaderCircle size={21} className="spin" /> Investigating
      </h2>
      <Trace steps={runner.steps} waiting />
      <RunButton runner={runner} />
    </section>
  )
}
export function ResultSummary({ runner, details }: { runner: Runner; details: () => void }) {
  const { result, previous } = runner
  if (!result) return null
  const valid = result.status === 'verified'
  const Icon = valid ? ShieldCheck : result.status === 'clarify' ? CircleAlert : TriangleAlert
  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      className="result-summary"
      role="status"
    >
      <div className={'result-status ' + (valid ? 'good' : 'bad')}>
        <Icon size={19} />
        {valid
          ? 'Verified proposal'
          : result.status === 'impossible'
            ? 'Operator review'
            : 'Review needed'}
      </div>
      <h2>{result.outcome}</h2>
      <p>{optionSummary(result, runner.choice)}</p>
      {previous?.solution &&
        previous.id !== result.id &&
        previous.solution.moves !== result.solution?.moves && (
          <p className="caption">
            Previous result ·{' '}
            {previous.solution.moves === null ? 'No solution' : previous.solution.moves + ' moves'}
          </p>
        )}
      <button className="trace-link" onClick={details}>
        <span>
          <Route size={16} />
          {inferenceLabel(result)} <span>· {duration(result.ms)}</span>
        </span>
        <ChevronRight size={16} />
      </button>
    </motion.div>
  )
}
export function inferenceLabel(r: Analysis) {
  const name = r.model?.includes('gemma')
    ? 'Gemma 4'
    : r.model?.includes('claude')
      ? 'Claude'
      : r.model || 'Local'
  return r.inference === 'Replay'
    ? name + ' replay'
    : r.inference === 'Cache'
      ? name + ' cached'
      : r.inference === 'Rules'
        ? 'Local rules'
        : name + ' live'
}
export function Constraints({ runner, done }: { runner: Runner; done: () => void }) {
  const { input, config } = runner
  const ids = allAssets(runner.mode)
  const [id, setId] = useState(612),
    [night, setNight] = useState(config.nights[0])
  const duplicate = input.faults.some((f) => f.id === id && f.night === night)
  return (
    <div className="stack">
      <div>
        <h3>Lock jobs to their original night</h3>
        <p>Locked jobs must stay put. The solver may find no solution.</p>
        <div className="lock-list">
          {config.ids.map((i) => {
            const on = input.locks.includes(i)
            return (
              <button
                key={i}
                aria-pressed={on}
                className={'lock-card' + (on ? ' selected' : '')}
                onClick={() => runner.lock(i)}
              >
                {on ? <Lock size={16} /> : <LockOpen size={16} />}
                <strong>{label(i)}</strong>
                <small>Jan {config.original[i]}</small>
              </button>
            )
          })}
        </div>
      </div>
      <div>
        <h3>Simulate an extra outage</h3>
        <p>Mark an elevator unavailable for a whole night, even if its maintenance moves.</p>
        <div className="fault-form">
          <label>
            Elevator
            <select value={id} onChange={(e) => setId(+e.target.value)}>
              {ids.map((i) => (
                <option key={i} value={i}>
                  {label(i)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Night
            <select value={night} onChange={(e) => setNight(+e.target.value)}>
              {config.nights.map((n) => (
                <option key={n} value={n}>
                  Jan {n}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={duplicate}
            className="btn secondary"
            onClick={() => runner.fault({ id, night })}
          >
            <Plus size={17} /> Add
          </button>
        </div>
        <Faults runner={runner} />
      </div>
      <div className="inset">
        <label className="check-label">
          <input
            type="checkbox"
            checked={runner.live}
            onChange={(e) => runner.setLive(e.target.checked)}
          />{' '}
          Request live model review when available
        </label>
        <p className="caption">
          If off or unavailable, Plan C rechecks recorded routes and solves your current constraints
          locally on the server. No model can override a lock.
        </p>
      </div>
      <div className="flex items-center justify-between gap-2">
        <button className="btn ghost" onClick={runner.reset}>
          <RotateCcw size={16} /> Reset all
        </button>
        <button className="btn primary" onClick={done}>
          Done <Check size={17} />
        </button>
      </div>
    </div>
  )
}
export function Faults({ runner }: { runner: Runner }) {
  if (!runner.input.faults.length) return null
  return (
    <div className="faults">
      {runner.input.faults.map((f) => (
        <button
          type="button"
          key={f.night + '-' + f.id}
          className="fault"
          aria-label={'Remove extra outage EL' + f.id + ' Jan ' + f.night}
          onClick={() => runner.fault(f)}
        >
          {label(f.id)} · Jan {f.night}
          <X size={13} />
        </button>
      ))}
    </div>
  )
}
export function settingsCount(r: Runner) {
  return r.input.locks.length + r.input.faults.length
}
export function SettingsButton({
  runner,
  open,
  compact = false,
}: {
  runner: Runner
  open: () => void
  compact?: boolean
}) {
  const n = settingsCount(runner)
  return (
    <button
      className={'btn ' + (compact ? 'icon-button' : 'ghost')}
      onClick={open}
      aria-label={'Change constraints' + (n ? ', ' + n + ' active' : '')}
      title="Locks, outages and model settings"
    >
      <SlidersHorizontal size={17} />
      {!compact && 'Change constraints'}
      {n > 0 && <span className="counter">{n}</span>}
    </button>
  )
}
export function ReportButton({ open }: { open: () => void }) {
  return (
    <button className="btn secondary wide-btn" onClick={open}>
      <FileText size={17} />
      View report & trace
      <ArrowUpRight size={16} className="end" />
    </button>
  )
}
export function ModelNote({ result }: { result: Analysis }) {
  return (
    <p className="caption">
      {result.inference === 'Replay'
        ? 'Recorded route extraction from ' +
          nyDate(result.capturedAt!, { month: 'short', day: 'numeric', year: 'numeric' }) +
          '. Locks, failure simulation, search and verification run on your current inputs.'
        : result.inference === 'Cache'
          ? 'A cached model response was revalidated for matching inputs. The search ran again.'
          : result.inference === 'Rules'
            ? 'Local rules only. No model output was used.'
            : 'Live model response. A separate checker inspects every recommended schedule.'}
    </p>
  )
}
export function Badge({ n }: { n: number }) {
  return (
    <span className="tag">
      {n} {n === 1 ? 'change' : 'changes'}
    </span>
  )
}
export function HowTo({ mode }: { mode: Mode }) {
  return (
    <div className="stack">
      <p className="lead">What happens when your backup plan fails?</p>
      <p>
        Plan C checks whether scheduled maintenance also affects the elevators named in the backup
        instructions. You’re planning work at 14 St / 6 Av in Manhattan.
      </p>
      <div className="inset">
        <h3>
          <Waypoints size={18} /> Follow two chains from the L platform
        </h3>
        <div className="mini-paths">
          {cases.challenge.rules[0].paths.map((pair, i) => (
            <div key={i}>
              <span>{i ? 'West' : 'East'}</span>
              <b>{label(pair[0])}</b>
              <ArrowRight size={16} />
              <b>{label(pair[1])}</b>
              <ArrowRight size={16} />
              Street
            </div>
          ))}
        </div>
      </div>
      <div>
        <h3>1. Try one move</h3>
        <p>
          Pick one of three scheduled jobs and move it to a hypothetical second night. A complete chain
          needs both elevators outside maintenance. Use Follow a rider to ride each elevator, or Compare
          rides to watch your change alongside the original. Try the other exit or scrub to any point in
          the trip.{' '}
          <a href="#ride" target="_blank" rel="noopener">
            Watch a 21-second example in a new tab
          </a>
          .
        </p>
      </div>
      <div>
        <h3>2. Ask Plan C</h3>
        <p>
          Run the agent to check every possible assignment. Change the locks or add an outage to see if a
          different schedule still works.
        </p>
      </div>
      <div>
        <h3>3. Investigate the full schedule</h3>
        <p>
          In Planner, all nine jobs have to fit the three published windows. Check the report, then
          explore historical outage listings in Replay.
        </p>
      </div>
      <div>
        <h3>Explore the station</h3>
        <p>
          Drag to orbit or focus the model and use the arrow keys. Pinch to zoom, or use plus and minus.
          Home resets the camera. Choose a level to cut away the floors above it. Each lift opens its
          source record. Select 2D for a simpler view. The station is a stylized model of two exit
          routes. The layout and travel times are illustrative.
        </p>
        <p>
          Live station shows train reports at stops and current elevator listings. Choose a train with
          predictions and use Ride to 6 Av to watch its estimated trip. Motion between stops is
          simulated. Preview skips to an expected arrival. The January jobs always use the saved
          schedule.
        </p>
      </div>
      <div className="notice">
        Independent planning demonstration. No connection to dispatch. Always check{' '}
        <SourceLink url={urls.mta}>official MTA status</SourceLink> for travel.
      </div>
      <small>
        Using {modes[mode].toLowerCase()} data captured{' '}
        {nyDate(stamp, { month: 'long', day: 'numeric', year: 'numeric' })} ET. New York local time
        throughout.
      </small>
    </div>
  )
}
