import { useEffect, useState } from 'react'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Clock,
  LoaderCircle,
  Play,
  RefreshCw,
  TrainFront,
  Zap,
} from 'lucide-react'
import type { Arrival, Arrivals } from '../../src/arrivals'
import type { Feed } from '../../src/contracts'
import { direction } from '../../src/corridor'
import { fmtTime, label } from '../../src/engine'
import { stationNow, departures } from '../../src/ticker'
import { liftIds } from '../../src/ride'
import { urls } from '../../src/sources'
import { Stage } from './Stage'
import { LineMap } from './LineMap'
import { readScene, linkTo, type Scene } from '../../src/explore'
import { districts } from '../../src/district'
import { CitySceneLink, StopInfo } from './StopInfo'
import { Platforms } from './Platforms'

async function read<T>(path: string, s: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch(path, { signal: AbortSignal.any([s, AbortSignal.timeout(10500)]) })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}
function remaining(t: number) {
  const v = Math.ceil(t / 1000)
  if (v < 1) return 'Now'
  if (v < 60) return v + ' sec'
  return Math.floor(v / 60) + 'm ' + String(v % 60).padStart(2, '0') + 's'
}
export function Now({
  inspect,
  challenge,
  path,
}: {
  inspect: (id: number) => void
  challenge: () => void
  path: string
}) {
  const [now, setNow] = useState(() => Date.now())
  const [feed, setFeed] = useState<Feed | null>(null)
  const [data, setData] = useState<Arrivals | null>(null)
  const [refresh, setRefresh] = useState(0)
  const [checking, setChecking] = useState(true)
  const [preview, setPreview] = useState<{ train: Arrival; target: number; report?: number } | null>(
    null
  )
  const [loaded, setLoaded] = useState(false)
  const [stationReady, setStationReady] = useState(false)
  const [site, setSite] = useState<Scene>(() => readScene(path))
  const [day, setDay] = useState(false)
  const station = site?.space === 'platform' && site.index === 1
  function visit(next: Scene) {
    setSite(next)
    setPreview(null)
    setStationReady(false)
    history.replaceState(history.state, '', linkTo(next))
  }
  const openStation = () => visit({ index: 1, space: 'platform', gate: 0 })
  useEffect(() => {
    const abort = new AbortController()
    let fetching = false,
      retried = false,
      retry = 0
    const run = async () => {
      if (fetching || document.hidden || abort.signal.aborted) return
      fetching = true
      setChecking(true)
      const trains = async () => {
        const result = await read<Arrivals>('/api/arrivals', abort.signal)
        if (abort.signal.aborted) return
        const valid = result && Array.isArray(result.trains)
        setData(valid ? result : null)
        setLoaded(true)
        setNow(Date.now())
        return !!valid
      }
      const lifts = async () => {
        const result = await read<Feed>('/api/maintenance?kind=outages', abort.signal)
        if (abort.signal.aborted) return
        const valid = result && Array.isArray(result.items) && result.items.length > 0
        setFeed(valid ? result : null)
        setNow(Date.now())
        return !!valid
      }
      const [rail, assets] = await Promise.all([trains(), lifts()])
      if (abort.signal.aborted) return
      if ((!rail || !assets) && !retried && !document.hidden) {
        retried = true
        retry = window.setTimeout(() => {
          void run()
        }, 2200)
      }
      setChecking(false)
      setNow(Date.now())
      fetching = false
    }
    void run()
    const timer = setInterval(run, 30000)
    const tick = setInterval(() => {
      if (!document.hidden) setNow(Date.now())
    }, 1000)
    document.addEventListener('visibilitychange', run)
    return () => {
      clearTimeout(retry)
      clearInterval(timer)
      clearInterval(tick)
      abort.abort()
      document.removeEventListener('visibilitychange', run)
    }
  }, [refresh])
  const { board, moment, next, snapshot, trainAge, listAge, items, vehicles } = stationNow(
    data,
    feed,
    now
  )
  const late = trainAge === 'delayed' || listAge === 'delayed'
  const demo = preview && (!preview.target || now < preview.target + 11500) ? preview : null
  const eta = demo?.target
    ? { at: demo.target, west: demo.train.stop === 'L02N' }
    : moment
      ? { at: moment.at, west: moment.stop === 'L02N' }
      : null
  function ready() {
    setStationReady(true)
    setPreview((p) => (p && !p.target ? { ...p, target: Date.now() + 5950 } : p))
  }
  const take = (train: Arrival, report?: number) => {
    openStation()
    setPreview({ train, report, target: stationReady ? Date.now() + 5950 : 0 })
    if (window.innerWidth <= 900) window.scrollTo({ top: 0, behavior: 'instant' })
  }
  return (
    <div
      className="simulation-page now-page"
      data-site={site ? districts[site.index].id : undefined}
      data-level={site?.space}
    >
      {station ? (
        <Stage
          schedule={{}}
          state={snapshot}
          eta={eta}
          advance={demo?.target}
          onReady={ready}
          onRide={() => setPreview(null)}
          title={demo ? 'Preview · ' + direction(demo.train.stop) : 'Current reports · L platform'}
          night={5}
          faults={[]}
          inspect={inspect}
          line={() => {
            setStationReady(false)
            visit(null)
            setPreview(null)
          }}
        />
      ) : site?.space === 'platform' ? (
        <Platforms
          site={site}
          day={day}
          setDay={setDay}
          visit={visit}
          estimates={departures(data, districts[site.index].id, now)}
        />
      ) : (
        <LineMap
          reports={vehicles}
          now={now}
          pending={!loaded || checking}
          available={trainAge === 'recent' || trainAge === 'delayed'}
          site={site}
          visit={visit}
          day={day}
          setDay={setDay}
          openStation={openStation}
          arrive={take}
        />
      )}

      <section className="mission now-side" aria-label="Current station reports">
        <div className="dispatch">
          <div className="mission-strap">
            <span className="mission-name">
              <Activity size={16} />
              Station feed
            </span>
            <button
              type="button"
              className="muted-action"
              aria-label="Refresh station feeds"
              onClick={() => {
                setChecking(true)
                setRefresh((x) => x + 1)
              }}
              disabled={checking}
            >
              {checking ? <LoaderCircle className="spin" size={15} /> : <RefreshCw size={14} />}Refresh
            </button>
          </div>
          {site && site.index !== 1 ? (
            <StopInfo
              site={site}
              visit={visit}
              data={data}
              now={now}
              items={items}
              loaded={loaded}
              asOf={feed?.asOf}
            />
          ) : (
            <>
              <h1>
                6 Av now<span>.</span>
              </h1>
              <p className="brief">
                L train estimates and elevator listings at 14 St. Checked every 30 seconds.
              </p>
              {!site && <CitySceneLink id="line" />}
              <div className="signal-title">
                <h2>Next trains</h2>
                <span>New York time</span>
              </div>
              <div className="departure-panel">
                {board.map((item, i) => (
                  <div key={i} className="departure">
                    <span className="train-glyph">
                      <TrainFront size={17} />
                    </span>
                    <div>
                      <b>{i === 0 ? '8 Av bound' : 'Brooklyn bound'}</b>
                      <small>
                        {item
                          ? (item.type === 'departure' ? 'Departs ' : 'Expected ') + fmtTime(item.at)
                          : loaded
                            ? 'No estimate'
                            : 'Checking feed…'}
                      </small>
                    </div>
                    <strong>{item ? remaining(item.at - now) : '–'}</strong>
                  </div>
                ))}
              </div>
              {data && (
                <p className="feed-time">
                  Train feed · {fmtTime(data.timestamp)} ET
                  {trainAge === 'expired' || trainAge === 'unknown'
                    ? ' · Too old to show'
                    : ' · ' + vehicles.length + ' train reports'}
                </p>
              )}
              {demo ? (
                <>
                  <button type="button" className="preview-arrival" onClick={() => setPreview(null)}>
                    <Clock size={16} />
                    End preview · return to now
                  </button>
                  <p className="feed-time">
                    Simulating the {fmtTime(demo.train.at)} {direction(demo.train.stop)} train.
                    {demo.report ? ' Based on the ' + fmtTime(demo.report) + ' report.' : ''}
                  </p>
                </>
              ) : (
                next && (
                  <button type="button" className="preview-arrival" onClick={() => take(next)}>
                    <Play size={14} fill="currentColor" />
                    Preview the next arrival <ArrowRight size={15} />
                  </button>
                )
              )}
              <div className="signal-title">
                <h2>Exit elevators</h2>
                <span>{items ? snapshot.down.length + ' listed out' : 'Status unknown'}</span>
              </div>
              <div className="live-lifts">
                {liftIds.map((id) => {
                  const hit = items?.find((q) => q.equipment === label(id))
                  return (
                    <button
                      type="button"
                      key={id}
                      onClick={() => inspect(id)}
                      className={hit ? 'listed-out' : items ? 'unlisted' : 'missing'}
                    >
                      <span>
                        <i />
                        {label(id)}
                      </span>
                      <small>{hit ? 'Listed out' : items ? 'Unlisted' : 'Unknown'}</small>
                    </button>
                  )
                })}
              </div>
              {snapshot.down.map((id) => (
                <p className="feed-failure" key={id}>
                  <Zap size={14} />
                  {label(id)} · {items?.find((q) => q.equipment === label(id))?.reason}
                </p>
              ))}
              {feed && <p className="feed-time">Outage list retrieved · {fmtTime(feed.asOf)} ET</p>}
              {site && site.space !== 'platform' && (
                <details className="gate-list">
                  <summary>Complex entrances & exits · {districts[1].gates.length}</summary>
                  {districts[1].gates.map((g) => (
                    <button
                      type="button"
                      key={g.number}
                      onClick={() => visit({ index: 1, space: 'street', gate: g.number - 1 })}
                    >
                      <span>{g.number}</span>
                      <b>{g.street}</b>
                      <small>{g.type}</small>
                    </button>
                  ))}
                </details>
              )}
            </>
          )}
          {late && (
            <p role="status" className="late">
              Feed over one minute old. Information may be delayed.
            </p>
          )}
          <p className="live-note">
            Markers show reported stops. 3D trains, traffic and rider paths are simulated. Only current
            outage records are shown. Unlisted lifts may still be unavailable. Data obtained from MTA and
            served by Plan C may be delayed or incomplete.{' '}
            <a href={urls.mta} target="_blank" rel="noreferrer">
              Official status <ArrowUpRight size={13} />
            </a>
          </p>
        </div>
        <button type="button" className="more-work" onClick={challenge}>
          <span>Try the January challenge</span>
          <ArrowRight size={16} />
        </button>
      </section>
    </div>
  )
}
