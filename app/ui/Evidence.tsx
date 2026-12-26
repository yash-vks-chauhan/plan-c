import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Database,
  Download,
  ExternalLink,
  FileCheck,
  FolderGit2,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react'
import bench from '../../data/extraction-gemma.json'
import scheduled from '../../data/upcoming.json'
import {
  cases,
  fmtTime,
  initialState,
  jobs,
  label,
  nyDate,
  optimizeSchedule,
  sourceFor,
  stamp,
} from '../../src/engine'
import { reviewEdges } from '../../src/knowledge'
import { urls, assetLink } from '../../src/sources'
import { livoniaEvidence } from '../../src/livonia'
import type { Feed } from '../../src/contracts'
import { SourceLink, duration } from './common'
const base = optimizeSchedule(initialState('planner'))
const edges = reviewEdges('planner')
const fmt = (time: string) =>
  nyDate(time, { month: 'short', day: 'numeric', year: 'numeric' }) + ' · ' + fmtTime(time) + ' ET'
const match = (a: string[], b: string[] | null) => JSON.stringify(a) === JSON.stringify(b)
const describe = (data: string[] | null) =>
  data === null ? 'Timed out' : data.length ? data.join(' → ') : 'No supported lift'
function Metrics() {
  const [all, setAll] = useState(false)
  const failures = bench.rows.filter((x) => !match(x.expected, x.predicted))
  return (
    <div className="evidence-layout">
      <section className="panel notebook">
        <div className="eyebrow blue">
          <ShieldCheck size={16} /> EXACT SEARCH
        </div>
        <h2>Will a different schedule work?</h2>
        <p>
          Assign nine jobs to three nights while preserving the original counts. Each schedule has to
          satisfy three journey checks every night.
        </p>
        <div className="measure-row">
          {[
            [base.total.toLocaleString('en-US'), 'assignments'],
            [base.valid, 'pass all checks'],
            [base.moves, 'minimum moves'],
            [base.optima, 'tied optima'],
          ].map(([v, k]) => (
            <div key={k}>
              <b>{v}</b>
              <small>{k}</small>
            </div>
          ))}
        </div>
        <h3>All 512 lock combinations</h3>
        <p>
          A separate verifier checks schedule membership, dates, capacities, locks and direct outage
          predicates. A second search tested all 19,683 date assignments. Both searches agreed for all
          512 sets of locks, including every single additional elevator outage on each night.
        </p>
        <div className="segments" role="img" aria-label="172 feasible combinations and 340 infeasible">
          <span style={{ width: (172 / 512) * 100 + '%' }}>172</span>
          <span>340</span>
        </div>
        <div className="scale-legend">
          <span>Feasible</span>
          <span>No solution</span>
        </div>
        <div className="inset">
          <h3>Reproduce the result</h3>
          <code>npm run benchmark</code> <code>npm run stress</code>
          <p className="caption">
            The benchmark runs offline against the Dec 26 UTC snapshot. It does not establish real-world
            service or passenger impact.
          </p>
        </div>
        <h3>Which rules are assumptions?</h3>
        {cases.planner.rules.map((rule) => (
          <details key={rule.key}>
            <summary>
              <span>
                {rule.title} <small>{rule.kind}</small>
              </span>
              <ChevronDown size={17} />
            </summary>
            <p>{rule.detail}</p>
            {edges
              .filter((e) => rule.sources.map(label).includes(e.source))
              .map((e) => (
                <div key={e.source}>
                  <SourceLink url={assetLink(e.source)}>{e.source} notice</SourceLink>
                  <blockquote>{e.evidence}</blockquote>
                </div>
              ))}
          </details>
        ))}
        <p className="caption">
          Further unknowns include crew constraints, the EL613 and EL614 platforms, connecting trains and
          any alternatives outside these checks.
        </p>
      </section>
      <section className="panel notebook">
        <div className="eyebrow blue">
          <FileCheck size={16} /> FIRST-PASS EXTRACTION
        </div>
        <h2>Can a model read the backup?</h2>
        <p>
          32 labeled questions about local routes, including five with no supported answer. A match
          requires the exact ordered elevator list.
        </p>
        <div className="bench">
          {[
            [bench.exact, 'Gemma 4 · raw notices'],
            [bench.baselineExact, 'Literal EL-code matching'],
          ].map(([v, k]) => (
            <div key={k}>
              <div>
                <b>{k}</b>
                <span>
                  {v} / {bench.total}
                </span>
              </div>
              <div className="bench-track">
                <span style={{ width: (Number(v) / bench.total) * 100 + '%' }} />
              </div>
            </div>
          ))}
        </div>
        <p>
          The model missed {failures.length} cases, including{' '}
          {bench.rows.filter((r) => r.predicted === null).length} timeouts. The agent separately checks
          origins, chain completeness and direction before using a result.
        </p>
        <div className="notice">
          These are development examples labeled for this project. Some use the same source records as
          the planner. An independent operator review is still needed.
        </div>
        <div className="flex items-center justify-between gap-2">
          <h3>{all ? 'All questions' : 'Model misses'}</h3>
          <button className="text-link" onClick={() => setAll(!all)}>
            {all ? 'Only misses' : 'View all 32'}
          </button>
        </div>
        {(all ? bench.rows : failures).map((r) => (
          <details key={r.id}>
            <summary>
              <span className="evaluation-id">
                {match(r.expected, r.predicted) ? <Check size={16} /> : <X size={16} />} {r.asset}{' '}
                <small>· {r.origin}</small>
              </span>
              <ChevronDown size={16} />
            </summary>
            <p>Goal · {r.goal}</p>
            <dl className="facts">
              <div>
                <dt>Expected</dt>
                <dd>{describe(r.expected)}</dd>
              </div>
              <div>
                <dt>Gemma 4</dt>
                <dd>{describe(r.predicted)}</dd>
              </div>
              <div>
                <dt>Literal</dt>
                <dd>{describe(r.baseline)}</dd>
              </div>
              <div>
                <dt>Elapsed</dt>
                <dd>{duration(r.elapsedMs)}</dd>
              </div>
            </dl>
            <blockquote>{sourceFor(r.asset)?.alternative_route}</blockquote>
            <SourceLink url={assetLink(r.asset)}>Source record</SourceLink>
          </details>
        ))}
        <p className="caption">
          {bench.model} · {fmt(bench.at)}. One attempt per question with a 16-second timeout. The
          baseline collects unique explicit EL IDs in order of first mention.
        </p>
      </section>
    </div>
  )
}
function Data() {
  const [feed, setFeed] = useState<Feed>({ items: scheduled, asOf: stamp, source: 'snapshot' })
  const [kind, setKind] = useState<'upcoming' | 'outages'>('upcoming')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  async function refresh(k: 'upcoming' | 'outages') {
    setPending(true)
    setError('')
    try {
      const res = await fetch('/api/maintenance?kind=' + k, { signal: AbortSignal.timeout(8000) })
      if (!res.ok) throw Error()
      const value: Feed = await res.json()
      setFeed(value)
      setKind(k)
      setSearch('')
      if (value.source === 'snapshot')
        setError('The published feed could not be refreshed. Showing the dated snapshot.')
    } catch {
      setError('The feed did not respond. The previous view is unchanged.')
    } finally {
      setPending(false)
    }
  }
  const list = feed.items.filter((s) => kind === 'upcoming' || s.isupcomingoutage !== 'Y')
  const matched = jobs.filter((j) =>
    feed.items.some(
      (x) =>
        x.equipment === j.equipment &&
        x.outagedate === j.outagedate &&
        x.estimatedreturntoservice === j.estimatedreturntoservice
    )
  )
  const filtered = list.filter((s) =>
    (s.station + ' ' + s.equipment + ' ' + s.reason).toLowerCase().includes(search.trim().toLowerCase())
  )
  return (
    <div className="stack">
      <section className="panel notebook">
        <div className="section-head">
          <div>
            <div className="eyebrow blue">
              <Database size={15} /> {feed.source === 'snapshot' ? 'DATED SNAPSHOT' : 'REFRESHED FEED'}
            </div>
            <h2>{kind === 'outages' ? 'Current outage listings' : 'Upcoming work'}</h2>
            <p className="caption">Retrieved {fmt(feed.asOf)}. The source may be delayed.</p>
          </div>
          <div className="flex items-center gap-2 wrap">
            <button disabled={pending} className="btn secondary" onClick={() => refresh('outages')}>
              Check current outages
            </button>
            <button disabled={pending} className="btn secondary" onClick={() => refresh('upcoming')}>
              {pending ? <LoaderCircle size={16} className="spin" /> : <RefreshCw size={16} />}Refresh
              schedule
            </button>
          </div>
        </div>
        {error && (
          <p className="notice" role="status">
            {error}
          </p>
        )}
        {feed.source === 'refresh' && kind === 'upcoming' && (
          <div className="notice">
            {matched.length} of 9 original work windows still match by elevator and time. The simulation
            stays on its Dec 26 UTC snapshot.
          </div>
        )}
        {kind === 'outages' && (
          <div className="notice">
            Showing records without the upcoming flag. Absence from this feed cannot confirm service.
          </div>
        )}
        <div className="feed-search">
          <label>
            <Search size={17} />
            <input
              type="search"
              aria-label="Filter records"
              placeholder="Station, ID or reason"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <span>
            {filtered.length} of {list.length}
          </span>
        </div>
        <div className="feed-list">
          {filtered.map((s, i) => (
            <details key={s.equipment + s.outagedate + i}>
              <summary>
                <b>{s.equipment}</b>
                <span>
                  {s.station}
                  <small>{s.reason}</small>
                </span>
                <span className="date-small">{s.outagedate.split(' ')[0]}</span>
                <ChevronDown size={16} />
              </summary>
              <pre>{JSON.stringify(s, null, 2)}</pre>
            </details>
          ))}
          {!filtered.length && <p>No matching records. Try a different station or elevator number.</p>}
        </div>
        <div className="source-links">
          <SourceLink url={'/api/maintenance?kind=' + (feed.source === 'snapshot' ? 'snapshot' : kind)}>
            Source records on Plan C
          </SourceLink>
          {feed.source === 'refresh' && (
            <button
              className="text-link"
              onClick={() => {
                setFeed({ items: scheduled, asOf: stamp, source: 'snapshot' })
                setKind('upcoming')
                setSearch('')
                setError('')
              }}
            >
              Return to snapshot
            </button>
          )}
        </div>
      </section>
      <Sources />
    </div>
  )
}
function Sources() {
  return (
    <section className="panel notebook">
      <h2>Sources and limits</h2>
      <p>
        Plan C stores work windows obtained from the MTA on its own server. Information may be incomplete
        or delayed. Asset descriptions and alternative travel instructions come from the state inventory.
        The proposed moves are separate simulations produced by Plan C.
      </p>
      <div className="source-links">
        <SourceLink url="/api/maintenance?kind=snapshot">Dated MTA schedule</SourceLink>
        <SourceLink url={urls.inventory}>New York Open Data</SourceLink>
        <SourceLink url={urls.terms}>MTA terms</SourceLink>
      </div>
      <p>
        Historical excerpts use Transit Lab’s change feeds for MTA outages and equipment. Records are
        filtered to the selected times and elevators. Dates display in New York time.
      </p>
      <div className="source-links">
        <SourceLink url={urls.history}>Transit Lab outages</SourceLink>
        <SourceLink url={urls.archive}>Equipment history</SourceLink>
        <SourceLink url={urls.license}>CC BY 4.0</SourceLink>
      </div>
      <h3>Which trains are live?</h3>
      <p>
        <a className="text-link" href="#now">
          Live station
        </a>{' '}
        shows recent L stop reports and arrival estimates. The 3D city plays a regular weekday sample
        from 8 to 9 a.m. in New York. Speeds between stops, boarding, street traffic and lighting are
        simulated. Historical replays track elevator listings. The trains in those scenes illustrate the
        station.
      </p>
      <div className="source-links">
        <SourceLink url="https://api.mta.info/">MTA feeds</SourceLink>
        <SourceLink url="https://github.com/yash-vks-chauhan/plan-c/blob/main/docs/STATION.md#how-the-sample-works">
          Train sample and map layers
        </SourceLink>
      </div>
      <h3>Livonia Av</h3>
      <p>
        <a className="text-link" href="#city/livonia/access">
          Try closing a lift
        </a>{' '}
        to see why both paths depend on EL771. The case study and equipment records disagree about which
        direction uses the overpass. The trial labels the platforms by location and assumes other links
        are clear.
      </p>
      <div className="source-links">
        {livoniaEvidence.map((source) => (
          <SourceLink key={source.href} url={source.href}>
            {source.label}
          </SourceLink>
        ))}
      </div>
      <p className="caption">
        Independent demonstration. No affiliation with or endorsement by the MTA. Source data can be
        incomplete, delayed or inaccurate. Use official information for travel.
      </p>
      <div className="source-links">
        <SourceLink url="https://github.com/yash-vks-chauhan/plan-c">
          Source code and reproduction guide
        </SourceLink>
        <SourceLink url="/third-party.txt">Software and font licenses</SourceLink>
      </div>
    </section>
  )
}
export function Evidence() {
  const [sources, setSources] = useState(false)
  return (
    <div className="evidence-page">
      <div className="page-heading">
        <div>
          <h1>
            Evidence<span className="dot">.</span>
          </h1>
          <p>Inspect the checks, the missed cases and the original data.</p>
        </div>
        <div className="switcher" role="group" aria-label="Evidence view">
          <button aria-pressed={!sources} onClick={() => setSources(false)}>
            Evaluation
          </button>
          <button aria-pressed={sources} onClick={() => setSources(true)}>
            Source data
          </button>
        </div>
      </div>
      {sources ? <Data /> : <Metrics />}
    </div>
  )
}
