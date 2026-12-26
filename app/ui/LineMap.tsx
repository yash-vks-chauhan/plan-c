import { useState, useEffect, useEffectEvent } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Footprints,
  MapPin,
  Maximize2,
  Radio,
  TrainFront,
  X,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react'
import type { Arrival, Vehicle } from '../../src/arrivals'
import { itinerary, platforms } from '../../src/journey'
import { ForecastDeck, useForecast } from './Forecast'
import { byStop, direction, stops, stopIndex, where } from '../../src/corridor'
import { districts, primaryEntrance } from '../../src/district'
import { flyover, type Scene, type Visit } from '../../src/explore'
import { ageStatus } from '../../src/ticker'
import { fmtTime } from '../../src/engine'
import { Overlay } from './common'
import { StreetMap } from './CityView'
import { StationSelect } from './Platforms'

type Props = {
  reports: Vehicle[]
  now: number
  openStation: () => void
  arrive: (train: Arrival, report: number) => void
  pending: boolean
  available: boolean
  site: Scene
  visit: Visit
  day: boolean
  setDay: (day: boolean) => void
}
type Selection = { station: number; trip?: string }
function useTour() {
  const [active, open] = useState(false),
    [playing, run] = useState(false),
    [position, seek] = useState(0)
  useEffect(() => {
    if (!playing || !active) return
    let next = 0,
      last = performance.now()
    function tick(ms: number) {
      if (document.hidden) last = ms
      if (ms - last >= 32) {
        const elapsed = Math.min(120, ms - last)
        seek((t) => Math.min(1, t + elapsed / 76000))
        last = ms
      }
      next = requestAnimationFrame(tick)
    }
    next = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(next)
  }, [active, playing])
  useEffect(() => {
    if (position === 1) run(false)
  }, [position])
  return {
    frame: flyover(position),
    active,
    playing,
    start() {
      seek(0)
      open(true)
      run(true)
    },
    stop() {
      open(false)
      run(false)
    },
    go(t: number) {
      run(false)
      seek(t)
    },
    toggle() {
      if (position === 1) seek(0)
      run(!playing)
    },
  }
}
function TourBar({ tour, visit }: { tour: ReturnType<typeof useTour>; visit: (id: number) => void }) {
  const { playing, frame, toggle } = tour
  const i = frame.shown,
    done = frame.fraction === 1
  const here =
    !i || Math.abs(frame.distance - platforms[i]) < Math.abs(frame.distance - platforms[i - 1])
      ? i
      : i - 1
  return (
    <>
      <div className="ride-controls">
        <button
          className="ride-start"
          aria-label={playing ? 'Pause tour' : done ? 'Replay tour' : 'Play tour'}
          onClick={toggle}
        >
          {playing ? (
            <Pause size={16} />
          ) : done ? (
            <RotateCcw size={16} />
          ) : (
            <Play size={16} fill="currentColor" />
          )}
        </button>
        <div className="ride-seek">
          <div className="ride-stops" aria-hidden="true">
            <div style={{ width: frame.fraction * 100 + '%' }} />
            {platforms.map((d, n) => (
              <i
                key={n}
                style={{ left: (100 * d) / frame.target + '%' }}
                className={d <= frame.distance ? 'visited' : ''}
              />
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.0005}
            value={frame.fraction}
            onChange={(e) => tour.go(+e.target.value)}
            aria-label="Line tour position"
            aria-valuetext={stops[here].name}
          />
        </div>
        <button className="leave-tour" onClick={() => visit(here)}>
          Explore stop <ArrowRight size={15} />
        </button>
      </div>
      <div className="board-status site-detail">
        <div className="chain-data">
          <span className="vehicle-mark">
            <TrainFront size={20} />
          </span>
          <div>
            <b>{stops[here].name}</b>
            <span className="status-text">
              {districts[here].area} · {districts[here].type}
            </span>
          </div>
        </div>
        <div className="train-picker">
          <button
            aria-label="Previous stop on tour"
            disabled={here === 0}
            onClick={() => tour.go(platforms[here - 1] / frame.target)}
          >
            <ChevronLeft size={17} />
          </button>
          <span>{here + 1} / 24</span>
          <button
            aria-label="Next stop on tour"
            disabled={here === 23}
            onClick={() => tour.go(platforms[here + 1] / frame.target)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </>
  )
}
export function LineMap({
  reports,
  now,
  openStation,
  pending,
  available,
  arrive,
  site,
  visit,
  day,
  setDay,
}: Props) {
  const [wide, setWide] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(null)
  const player = useForecast()
  const { plan, frame: film, playing } = player
  const tour = useTour()
  const groups = byStop(reports)
  const selected = selection?.trip
    ? reports.find((v) => v.trip === selection.trip)
    : selection
      ? null
      : (reports.find((v) => itinerary(v, now)) ?? reports[0])
  const station = site?.index ?? (selected ? stopIndex(selected.stop) : (selection?.station ?? 1))
  const pick = (station: number) => {
    visit({ index: station, space: 'district', gate: 0 })
    setSelection({ station, trip: groups[station][0]?.trip })
  }
  const at = selected ? reports.findIndex((q) => selected.trip === q.trip) : -1
  const cycle = (dir: number) => {
    const v =
      reports[
        at < 0 ? (dir === -1 ? reports.length - 1 : 0) : (at + reports.length + dir) % reports.length
      ]
    if (v) setSelection({ station: stopIndex(v.stop), trip: v.trip })
  }
  const route = itinerary(selected, now)
  const inbound = route ? null : reports.find((v) => itinerary(v, now))
  function enter() {
    if (!plan) return
    setWide(false)
    arrive(plan.eta, plan.report)
  }
  const handoff = useEffectEvent(enter)
  useEffect(() => {
    if (!playing || film?.fraction !== 1) return
    const timer = setTimeout(() => handoff(), 710)
    return () => clearTimeout(timer)
  }, [playing, film?.fraction])
  const current = stops[station]
  const status = selected ? where(selected) : current.name
  const detail = selected
    ? direction(selected.stop) +
      ' · ' +
      fmtTime(selected.reportedAt) +
      ' ET' +
      (ageStatus(selected.reportedAt, now) === 'delayed' ? ' · Delayed' : '')
    : pending && !available
      ? 'Checking vehicle reports…'
      : !available
        ? 'Current vehicle reports unavailable'
        : selection?.trip
          ? 'This report is no longer current.'
          : 'No train currently reports this stop.'
  const district = districts[station]
  const mainDoor = primaryEntrance(district)
  const walk = site?.space === 'street'
  const local = !!site && !plan && !tour.active
  const count = district.gates.length
  const moveGate = (shift: number) =>
    site && visit({ ...site, gate: (site.gate + count + shift) % count })
  const action = (next: Scene) => {
    setWide(false)
    visit(next)
  }
  const exitTour = () => {
    tour.stop()
    if (site) visit(null)
  }
  const map = (
    <section
      className={'immersive-stage line-stage' + (wide ? ' expanded' : '')}
      aria-label="L line map"
    >
      <header className="station-top">
        {local ? (
          <button
            type="button"
            className="back-line"
            onClick={() => visit(walk ? { index: station, space: 'district', gate: 0 } : null)}
          >
            <ChevronLeft size={17} /> {walk ? 'Map' : 'L line'}
          </button>
        ) : (
          <div className="place">
            <span className="route-icon">
              <Radio size={18} />
            </span>
            <div>
              <strong>{tour.active ? 'Line tour' : plan ? 'Ride to 6 Av' : 'L line'}</strong>
              <span>
                {plan
                  ? 'Report · ' + fmtTime(plan.report) + ' ET'
                  : tour.active
                    ? '8 Av to Canarsie'
                    : 'New York · 24 stops'}
              </span>
            </div>
          </div>
        )}
        <div className="stage-actions">
          {plan ? (
            <button className="tool enter" type="button" onClick={() => player.start(null)}>
              <X size={15} /> End trip
            </button>
          ) : tour.active ? (
            <button className="tool enter" type="button" onClick={exitTour}>
              <X size={15} /> End tour
            </button>
          ) : local ? (
            <>
              {!walk && (
                <button
                  className="tool enter blocks-action"
                  type="button"
                  onClick={() => visit({ index: station, space: 'street', gate: mainDoor })}
                >
                  <Footprints size={16} />
                  Street
                </button>
              )}
              <button
                className="tool enter primary-entry"
                type="button"
                aria-label={station === 1 ? '6 Av station' : 'Enter ' + district.name + ' platform'}
                onClick={() => action({ index: station, space: 'platform', gate: 0 })}
              >
                <TrainFront size={16} />
                {station === 1 ? 'Station' : 'Platform'}
                <ArrowRight size={14} />
              </button>
            </>
          ) : (
            <>
              <button className="tool enter fly" type="button" onClick={tour.start}>
                <Play size={13} fill="currentColor" />
                Fly the line
              </button>
              <button
                className="tool enter blocks-action to-sixth"
                type="button"
                aria-label="6 Av station"
                onClick={() => {
                  setWide(false)
                  openStation()
                }}
              >
                <MapPin size={15} />
                <span>
                  6 Av<span className="long-name"> station</span>
                </span>
                <ArrowRight size={15} />
              </button>
            </>
          )}
          <button
            className="round-control expand"
            aria-label={wide ? 'Collapse line map' : 'Expand line map'}
            title={wide ? 'Collapse' : 'Expand'}
            onClick={() => setWide(!wide)}
          >
            <Maximize2 size={16} />
          </button>
        </div>
      </header>
      <StreetMap
        active={station}
        groups={groups}
        setStation={pick}
        wide={wide}
        film={tour.active ? tour.frame : film}
        factor={plan?.factor}
        site={site}
        visit={visit}
        tour={tour.active}
        day={day}
        setDay={setDay}
      />
      {tour.active ? (
        <TourBar
          tour={tour}
          visit={(i) => {
            tour.stop()
            pick(i)
          }}
        />
      ) : local ? (
        <>
          <StationSelect station={station} pick={pick} />
          <div className="board-status site-detail">
            <div className="chain-data">
              <span className="vehicle-mark">
                <MapPin size={20} />
              </span>
              <div>
                <b>
                  {walk
                    ? district.gates[site.gate].type + ' · ' + district.gates[site.gate].street
                    : district.name}
                </b>
                <span className="status-text">
                  {walk
                    ? 'Entrance ' + (site.gate + 1) + ' · ' + district.borough
                    : count +
                      ' mapped ' +
                      (count === 1 ? 'entrance or exit' : 'entrances & exits') +
                      ' · ' +
                      district.type}
                </span>
              </div>
            </div>
            {walk ? (
              <div className="train-picker">
                <button aria-label="Previous entrance" disabled={count < 2} onClick={() => moveGate(-1)}>
                  <ChevronLeft size={17} />
                </button>
                <span>
                  {site.gate + 1} / {count}
                </span>
                <button aria-label="Next entrance" disabled={count < 2} onClick={() => moveGate(1)}>
                  <ChevronRight size={17} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="street-start"
                onClick={() => visit({ index: station, gate: mainDoor, space: 'street' })}
              >
                <Footprints size={16} />
                Explore<span> streets</span>
              </button>
            )}
          </div>
        </>
      ) : plan ? (
        <ForecastDeck player={player} enter={enter} />
      ) : (
        <>
          <div className="line-controls">
            <label>
              <Crosshair size={16} />
              <select
                aria-label="Select L stop"
                value={station}
                onChange={(e) => pick(Number(e.target.value))}
              >
                {stops.map((s, i) => (
                  <option key={s.id} value={i}>
                    {s.name}
                    {groups[i].length ? ' (' + groups[i].length + ')' : ''}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="find-stop" onClick={() => pick(station)}>
              Explore stop <ArrowRight size={14} />
            </button>
            {route ? (
              <button type="button" className="board-train" onClick={() => player.start(route)}>
                <Play size={14} fill="currentColor" /> Ride to 6 Av
              </button>
            ) : inbound ? (
              <button
                type="button"
                className="board-train alternate"
                onClick={() => setSelection({ station: stopIndex(inbound.stop), trip: inbound.trip })}
              >
                Find inbound <ArrowRight size={15} />
              </button>
            ) : null}
          </div>
          <div className="board-status train-status">
            <span className="vehicle-mark">
              <TrainFront size={23} />
            </span>
            <div className="chain-data">
              <div>
                <b>{status}</b>
                <span className="status-text">{detail}</span>
              </div>
            </div>
            <div className="train-picker">
              <button
                disabled={reports.length < 1}
                type="button"
                aria-label="Previous train report"
                onClick={() => cycle(-1)}
              >
                <ChevronLeft size={17} />
              </button>
              <span>
                {at >= 0
                  ? String(at + 1) + ' / ' + reports.length
                  : available
                    ? reports.length + ' reports'
                    : '—'}
              </span>
              <button
                disabled={reports.length < 1}
                type="button"
                aria-label="Next train report"
                onClick={() => cycle(1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
  return wide ? (
    <Overlay
      title={site ? district.name + ' · ' + district.area : 'L line · Vehicle reports'}
      wide
      close={() => setWide(false)}
    >
      {map}
    </Overlay>
  ) : (
    map
  )
}
