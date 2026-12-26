import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Box,
  ArrowRight,
  ArrowLeftRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock3,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  TriangleAlert,
  Waypoints,
} from 'lucide-react'
import { fmtTime, nyDate } from '../../src/engine'
import { historyCases, intervals, overlap, replayAt } from '../../src/replay'
import { urls } from '../../src/sources'
import { SourceLink, Overlay } from './common'
import { incidentAt, reading, replayPath, type IncidentCamera } from '../../src/incident'
import { IncidentView } from './IncidentView'
import { Stage } from './Stage'
import { fromListings } from '../../src/ride'

const clock = (t: string | number) => nyDate(t, { hour: 'numeric', minute: '2-digit' })
const mins = (ms: number) => Math.round(ms / 60000)
export function Replay({ path = '' }: { path?: string }) {
  const initial = replayPath(path)
  const [index, setIndex] = useState(initial.index)
  const [time, setTime] = useState(() => overlap(historyCases[initial.index]).start + 60000)
  const [camera, setCamera] = useState<IncidentCamera>('station')
  const [play, setPlay] = useState(false)
  const [archive, setArchive] = useState(initial.archive)
  const [inspect, setInspect] = useState<number | null>(null)
  const story = historyCases[index],
    start = Date.parse(story.start),
    end = Date.parse(story.end),
    dur = end - start
  const pct = (time: number) => (100 * (time - start)) / dur + '%'
  const state = replayAt(story, time)
  const overlapTime = overlap(story)
  const report = inspect ? state.events.find((e) => e.id === 'EL' + inspect) : null
  const station = fromListings(state.out)
  const pair = incidentAt(story, time)
  const summary = pair ? reading(pair, camera) : null
  function openStation() {
    history.replaceState(history.state, '', '#replay/' + story.key + '/scene')
    setCamera('station')
    setInspect(null)
    setPlay(false)
    setArchive(true)
  }
  const steps = intervals(story)
  const allEvents = [
    ...new Set([
      start,
      ...story.events.map((e) => Date.parse(e.at)).filter((t) => t > start && t < end),
      end,
    ]),
  ].sort((a, b) => a - b)
  const times = story.key.startsWith('times')
  const single = story.key === 'sixth'
  function seek(t: number) {
    setTime(Math.max(start, Math.min(end, t)))
    setPlay(false)
  }
  function select(i: number) {
    history.replaceState(history.state, '', '#replay/' + historyCases[i].key)
    setIndex(i)
    setTime(overlap(historyCases[i]).start + 60000)
    setPlay(false)
  }
  useEffect(() => {
    if (!play) return
    let prev = performance.now(),
      frame = 0
    function advance(now: number) {
      const step = ((now - prev) * dur) / 19600
      prev = now
      setTime((t) => Math.min(t + step, end))
      frame = window.requestAnimationFrame(advance)
    }
    frame = window.requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [play, dur, end])
  useEffect(() => {
    if (time >= end) setPlay(false)
  }, [time, end])
  return (
    <div className="replay-page">
      {archive && (
        <Overlay
          title={single ? 'Oct 22, 2026 · L platform exits' : story.date + ', 2026 · ' + story.name}
          close={() => {
            setPlay(false)
            setArchive(false)
            history.replaceState(history.state, '', '#replay/' + story.key)
          }}
          wide
        >
          <div className="archive-screen">
            {pair ? (
              <IncidentView
                minutes={mins(overlapTime.ms)}
                value={pair}
                view={camera}
                select={setCamera}
              />
            ) : (
              <Stage
                schedule={{}}
                state={station}
                archive={{ time, pause: () => setPlay(false) }}
                title={'Archive · ' + fmtTime(time) + ' ET'}
                night={0}
                faults={[]}
                focus={inspect}
                inspect={(id) => {
                  setPlay(false)
                  setInspect(inspect === id ? null : id)
                }}
                operation
              />
            )}
            <div className="archive-deck">
              <div className="archive-readout">
                <strong>
                  {summary
                    ? summary.title
                    : inspect
                      ? 'EL' +
                        inspect +
                        (report ? ' · Listed · ' + report.reason : ' · No listing at this time')
                      : station.down.length + ' of 4 lifts listed out'}
                </strong>
                <span>
                  {summary
                    ? summary.body
                    : 'Archived reports · The passage to EL615 is outside this view.'}
                </span>
              </div>
              <div className="archive-time">
                <button
                  className="icon-button"
                  aria-label="Restart station replay"
                  onClick={() => seek(start)}
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  className="icon-button"
                  aria-label={play ? 'Pause station replay' : 'Play station replay'}
                  onClick={() => {
                    if (time >= end) setTime(start)
                    setPlay(!play)
                  }}
                >
                  {play ? <Pause size={17} /> : <Play size={17} fill="currentColor" />}
                </button>
                <div className="archive-bar">
                  <div aria-hidden className="archive-colors">
                    {steps.map((q) => (
                      <span
                        key={q.start}
                        style={{ width: ((q.end - q.start) / dur) * 100 + '%' }}
                        data-reports={q.out.length}
                        data-affected={q.affected}
                      />
                    ))}
                  </div>
                  <input
                    type="range"
                    min={start}
                    max={end}
                    step={1000}
                    aria-label="Historical station time"
                    aria-valuetext={fmtTime(time) + ' New York time'}
                    value={Math.round(time / 1000) * 1000}
                    onChange={(e) => seek(+e.target.value)}
                  />
                </div>
                <button
                  className="icon-button"
                  aria-label="Next station change"
                  onClick={() => seek(allEvents.find((e) => e > time + 100) ?? end)}
                >
                  <SkipForward size={17} />
                </button>
                <time>{fmtTime(time)}</time>
              </div>
            </div>
          </div>
        </Overlay>
      )}
      <div className="page-heading">
        <div>
          <h1>
            Outage replay<span className="dot">.</span>
          </h1>
          <p>Follow the backup instructions alongside archived MTA outage reports.</p>
        </div>
        <span className="tag">
          <Clock3 size={15} /> New York time · 2026
        </span>
      </div>
      <div className="story-tabs" role="group" aria-label="Choose a historical replay">
        {historyCases.map((s, i) => (
          <button key={s.key} aria-pressed={i === index} onClick={() => select(i)}>
            <span>
              <b>{s.name}</b>
              <small>
                {s.date} · {mins(overlap(s).ms)} min overlap
              </small>
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
      </div>
      <div className="replay-layout">
        <div className="stack">
          <section className="panel replay-board">
            <header className="section-head">
              <div>
                <div className="eyebrow blue">{story.date}, 2026</div>
                <h2>{story.name}</h2>
              </div>
              <button type="button" className="btn secondary archive-link" onClick={openStation}>
                <Box size={16} />
                {single ? 'Watch L exits in 3D' : times ? 'See entrances in 3D' : 'See platforms in 3D'}
              </button>
              <div className="replay-time">
                <Clock3 size={17} />
                {fmtTime(time)}
              </div>
            </header>
            <div className="replay-graph">
              <div className="graph-title">
                {single
                  ? 'Direct exit and named alternatives'
                  : times
                    ? 'Reciprocal street entrances'
                    : 'Opposite-direction platform alternatives'}
              </div>
              <div className={'flow-nodes' + (single ? ' multi' : '')}>
                {story.backup.map((group, i) => (
                  <div className="node-group" key={i}>
                    {i > 0 &&
                      (single ? (
                        <span className="alt-divider">or</span>
                      ) : (
                        <div className={'double-arrow ' + (state.affected ? 'fail' : '')}>
                          <ArrowLeftRight size={42} />
                          <span>backup</span>
                        </div>
                      ))}
                    <div className="lift-line">
                      {group.map((asset, j) => (
                        <div key={asset} className="flow-part">
                          {j > 0 && <ArrowRight size={17} />}
                          <div className={'flow-node ' + (state.out.includes(asset) ? 'listed' : '')}>
                            <i />
                            {asset}
                            <small>
                              {state.out.includes(asset) ? 'Reported out' : 'No active listing'}
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className={'graph-insight ' + (state.affected ? 'warn' : '')}>
                {state.affected && <AlertTriangle size={16} />}
                {state.affected
                  ? single
                    ? 'The route through the L platform is affected. EL615 is unconfirmed.'
                    : times
                      ? 'Each notice points to an elevator also reported out.'
                      : 'Both opposite-direction alternatives have outage listings.'
                  : 'The selected overlap is absent at this time. Conditions are unconfirmed.'}
              </div>
            </div>
            <div className="player">
              <div className="timeline">
                <div className="lane-names">
                  {story.ids.map((id) => (
                    <span key={id}>{id}</span>
                  ))}
                </div>
                <div className="track-body">
                  {story.ids.map((id) => (
                    <div className="lane" key={id}>
                      {steps
                        .filter((s) => s.out.includes(id))
                        .map((s) => (
                          <span
                            key={s.start}
                            style={{ left: pct(s.start), width: ((s.end - s.start) / dur) * 100 + '%' }}
                          />
                        ))}
                    </div>
                  ))}
                  <div className="track-tick" style={{ left: pct(time) }} />
                  <input
                    type="range"
                    aria-label="Historical time"
                    aria-valuetext={fmtTime(time) + ' New York time'}
                    min={start}
                    max={end}
                    step={1000}
                    value={Math.round(time / 1000) * 1000}
                    onChange={(e) => seek(+e.target.value)}
                  />
                </div>
              </div>
              <div className="track-ends">
                <span>{clock(start)}</span>
                <span>{clock(end)}</span>
              </div>
              <div className="player-controls">
                <button aria-label="Restart replay" className="icon-button" onClick={() => seek(start)}>
                  <RotateCcw size={17} />
                </button>
                <button
                  className="btn primary"
                  onClick={() => {
                    if (time >= end) setTime(start)
                    setPlay(!play)
                  }}
                >
                  {play ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
                  {play ? 'Pause' : 'Play'}
                </button>
                <button
                  aria-label="Next change"
                  className="icon-button"
                  onClick={() => seek(allEvents.find((e) => e > time + 100) ?? end)}
                >
                  <SkipForward size={17} />
                </button>
                <button className="btn secondary end" onClick={() => seek(overlapTime.start)}>
                  Jump to overlap
                </button>
              </div>
            </div>
          </section>
          <section className="panel event-panel">
            <h2>Archived changes</h2>
            <p>Choose a row to jump to that observation. Earlier events establish the starting state.</p>
            <div className="event-list">
              {story.events.map((e, i) => (
                <button
                  key={i}
                  className={Date.parse(e.at) <= time ? 'event-past' : ''}
                  onClick={() => seek(Date.parse(e.at))}
                >
                  <span className="event-time">
                    {fmtTime(e.at)}
                    {Date.parse(e.at) < start && <small> Before clip</small>}
                  </span>
                  <b>{e.id}</b>
                  <span>
                    {e.state === 'unlisted'
                      ? 'Removed from feed'
                      : e.event === 'changed'
                        ? 'Report updated'
                        : 'Reported out'}
                    <small>{e.reason}</small>
                  </span>
                  <ChevronRight className="end" size={16} />
                </button>
              ))}
            </div>
          </section>
        </div>
        <div className="stack right-col">
          <section className="panel event-summary">
            <div className="eyebrow blue">
              <Timer size={16} /> REPORT OVERLAP
            </div>
            <div className="big-count">
              ≈ {mins(overlapTime.ms)} <span>min</span>
            </div>
            <p className="time-span">
              {fmtTime(overlapTime.start)} – {fmtTime(overlapTime.end)} ET
            </p>
            <p>
              {times
                ? 'The backup for EL231X is EL619. EL619 sends people back to 231X. During this interval, the feed listed both elevators out.'
                : single
                  ? 'When EL612 is out, one exit instruction uses EL610, EL609 and EL611. All three appeared in the outage feed. A passageway to EL615 was also named.'
                  : 'Each notice points to the lift for the opposite direction. Both appeared in the feed during the same interval.'}
            </p>
            {story.planned.length > 0 && (
              <div className="inset">
                <h3>Scheduled for 8 hours</h3>
                <p>
                  Both maintenance notices listed Dec 4 at 10 PM through Dec 5 at 6 AM. The archive shows
                  about 30 minutes of simultaneous reports.
                </p>
                <details>
                  <summary>
                    See published windows <ChevronDown size={15} />
                  </summary>
                  {story.planned.map((x) => (
                    <p key={x.id}>
                      <b>{x.id}</b>
                      <br />
                      {x.start} – {x.end} ET
                    </p>
                  ))}
                </details>
              </div>
            )}
            <div className="notice">
              This interval measures overlapping listings. It cannot establish actual outage length, loss
              of all access or the time of repair.
            </div>
          </section>
          <section className="panel source-panel">
            <h2>Original instructions</h2>
            {story.ids.map((id) => {
              const d = story.directions[id]
              return (
                <details key={story.key + id}>
                  <summary>
                    {id} <ChevronDown size={16} />
                  </summary>
                  <blockquote>{d.instructions}</blockquote>
                  <small>
                    Observed {nyDate(d.observedAt, { month: 'short', day: 'numeric', year: 'numeric' })}{' '}
                    ET
                  </small>
                  <code className="row-id">{d.rowId}</code>
                </details>
              )
            })}
            <p className="caption">
              MTA via Transit Lab · <SourceLink url={urls.license}>CC BY 4.0</SourceLink>. Filtered by
              equipment and time. Times converted to New York.
            </p>
            <div className="source-links">
              <SourceLink url={story.source}>Outage archive</SourceLink>
              <SourceLink url={story.inventory}>Equipment archive</SourceLink>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
