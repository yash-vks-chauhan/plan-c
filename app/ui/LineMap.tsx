import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Focus,
  MapPin,
  Maximize2,
  Minus,
  Plus,
  Radio,
  TrainFront,
  X,
  Play,
} from 'lucide-react'
import type { Arrival, Vehicle } from '../../src/arrivals'
import { itinerary, type TravelFrame } from '../../src/journey'
import { FlatTrain, ForecastDeck, useForecast } from './Forecast'
import {
  byStop,
  clamp,
  direction,
  extent,
  initialView,
  project,
  stopIndex,
  stops,
  where,
  type View,
} from '../../src/corridor'
import { ageStatus } from '../../src/ticker'
import { fmtTime } from '../../src/engine'
import type { buildCity } from '../scene/city'
import { Overlay } from './common'

type City = ReturnType<typeof buildCity>
type Props = {
  reports: Vehicle[]
  now: number
  openStation: () => void
  arrive: (train: Arrival, report: number) => void
  pending: boolean
  available: boolean
}
type Size = { w: number; h: number }
type Layout = ReturnType<typeof extent>
type Selection = { station: number; trip?: string }
function zoom(view: View, ratio: number) {
  return { ...view, zoom: clamp(view.zoom * ratio, 1, 5) }
}
function spin(view: View, dx: number, dy: number) {
  return { ...view, yaw: clamp(view.yaw - dx, -1.28, 0.51), pitch: clamp(view.pitch + dy, 0.47, 1.39) }
}
function regionLabels(layout: Layout) {
  const notes = [
    ['Manhattan', -73.985, 40.751],
    ['Brooklyn', -73.963, 40.674],
    ['Queens', -73.892, 40.742],
    ['East River', -73.9706, 40.7286],
  ] as const
  return notes.map(([name, x, y]) => ({ name, ...layout.toScreen(project(x, y)) }))
}

function placeLabels(size: Size, frame: Layout, groups: Vehicle[][], selected: number) {
  const { w, h } = size,
    small = w < 545
  const pins: {
    i: number
    title: string
    count: number
    x: number
    y: number
    w: number
    h: number
    toX: number
    toY: number
  }[] = []
  const order = [
    selected,
    1,
    ...groups.map((g, i) => (g.length ? i : -1)),
    0,
    23,
    5,
    17,
    13,
    2,
    4,
    7,
    10,
    14,
    16,
    18,
    20,
    22,
    3,
    6,
    8,
    9,
    11,
    12,
    15,
    19,
    21,
  ]
  for (const i of new Set(order)) {
    if (i < 0) continue
    const { x, y } = frame.nodes[i]
    if (x < 4 || y < 4 || x > w - 4 || y > h - 4) continue
    const count = groups[i].length
    const label = i === 23 ? 'Canarsie' : i === 13 ? 'Myrtle–Wyckoff' : stops[i].name
    const title = i === selected || i === 1 ? label : count ? '' : label
    if (i !== selected && !count && ![1, 23, 5, 17, 13, 0].includes(i) && frame.scale < 62) continue
    if (i !== selected && i !== 1 && !count && small && i !== 23 && i !== 5) continue
    const width =
      (title ? Math.min(145, Math.ceil(title.length * (small ? 6.4 : 7.4)) + 18) : 10) +
      (count ? (count > 1 ? 38 : 24) : 0)
    const height = small ? 27 : 32
    const prefer = i === 1 || i === 5 || i % 2 === 0 ? -1 : 1
    for (const [dx, dy] of [
      [0, prefer],
      [0, -prefer],
      [1, 0],
      [-1, 0],
      [0.78, prefer],
      [-0.78, -prefer],
      [0.86, -prefer],
      [-0.86, prefer],
      [0, prefer * 1.8],
      [0, -prefer * 1.8],
    ]) {
      const px = clamp(x + dx * (width / 2 + (small ? 15 : 23)), 5 + width / 2, w - 5 - width / 2)
      const py = y + dy * (small ? 29 : 39)
      if (py < height / 2 + 3 || py > h - height / 2 - 3) continue
      if (px + width / 2 > w - (small ? 45 : 68) && (small ? py < 131 : Math.abs(py - h * 0.5) < 94))
        continue
      if (
        pins.some(
          (a) =>
            Math.abs(a.toX - px) < (a.w + width) / 2 + 5 && Math.abs(a.toY - py) < (a.h + height) / 2 + 4
        )
      )
        continue
      if (
        frame.nodes.some(
          (v, k) => k !== i && Math.abs(v.x - px) < width / 2 + 2 && Math.abs(v.y - py) < height / 2 + 2
        )
      )
        continue
      pins.push({ i, title, count, x, y, w: width, h: height, toX: px, toY: py })
      break
    }
  }
  return pins
}

// Prefer the upcoming stop, keep labels off the train and controls and
// skip secondary labels when the map is viewed along the track.
function stopTags(frame: Layout, film: TravelFrame, w: number, h: number) {
  const compact = w < 700
  const labels: { index: number; x: number; y: number; width: number; below: boolean }[] = []
  const mid = frame.toScreen(film.anchor)
  const order = frame.nodes
    .map((_, i) => i)
    .sort((a, b) => Math.abs(a - film.shown) - Math.abs(b - film.shown))
  for (const i of order) {
    const p = frame.nodes[i]
    if (p.x < 16 || p.x > w - 16 || p.y < 14 || p.y > h - 14) continue
    const width = Math.min(
      compact ? 114 : 157,
      Math.ceil(stops[i].name.length * (compact ? 6.55 : 7.6)) + 22
    )
    const x = clamp(p.x, width / 2 + 5, w - width / 2 - 5)
    for (const below of [false, true]) {
      const y = p.y + (below ? 1 : -1) * (compact ? 54 : 61)
      if (y < 24 || y > h - 24) continue
      if (y < 72 && x - width / 2 < 212) continue
      if (x + width / 2 > w - 62 && (compact ? y < 136 : Math.abs(y - h / 2) < 105)) continue
      if (
        Math.abs(x - mid.x) < width / 2 + frame.scale * 0.53 &&
        Math.abs(y - mid.y) < (compact ? 43 : 51)
      )
        continue
      if (labels.some((q) => Math.abs(q.x - x) < (q.width + width) / 2 + 5 && Math.abs(q.y - y) < 43))
        continue
      if (
        frame.nodes.some(
          (q, k) => k !== i && Math.abs(q.x - x) < width / 2 + 8 && Math.abs(q.y - y) < 32
        )
      )
        continue
      labels.push({ index: i, x, y, width, below })
      break
    }
  }
  return labels
}
function Terrain({
  width,
  height,
  view,
  frame,
  ready,
  film,
}: {
  width: number
  height: number
  view: View
  frame: Layout
  film?: TravelFrame
  ready: (result: 'webgl' | 'map') => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const model = useRef<City | null>(null)
  const args = useRef({ width, height, view, frame, film })
  useLayoutEffect(() => {
    args.current = { width, height, view, frame, film }
    try {
      if (width > 8 && height > 8) model.current?.draw(width, height, frame, view, film)
    } catch {
      ready('map')
    }
  }, [width, height, view, frame, ready, film])
  useEffect(() => {
    const abort = new AbortController()
    const el = canvas.current!
    const lost = (e: Event) => {
      e.preventDefault()
      ready('map')
    }
    el.addEventListener('webglcontextlost', lost)
    void (async () => {
      try {
        const ctx = el.getContext('webgl2', { alpha: true, antialias: true })
        if (!ctx) {
          ready('map')
          return
        }
        const [kit, response] = await Promise.all([
          import('../scene/city'),
          fetch('/city-v1.bin', { signal: abort.signal }),
        ])
        if (!response.ok) throw Error('Map unavailable')
        const data = await response.arrayBuffer()
        if (abort.signal.aborted) return
        const city = kit.buildCity(el, ctx, data)
        model.current = city
        const current = args.current
        city.draw(current.width, current.height, current.frame, current.view, current.film)
        ready('webgl')
      } catch {
        if (!abort.signal.aborted) ready('map')
      }
    })()
    return () => {
      abort.abort()
      el.removeEventListener('webglcontextlost', lost)
      model.current?.dispose()
      model.current = null
    }
  }, [ready])
  return <canvas aria-hidden ref={canvas} />
}

function StreetMap({
  active,
  groups,
  setStation,
  wide,
  film,
  factor,
}: {
  film?: TravelFrame
  factor?: number
  active: number
  groups: Vehicle[][]
  setStation: (i: number) => void
  wide: boolean
}) {
  const area = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<'webgl' | 'map' | 'pending'>('pending')
  const [view, setView] = useState<View>(initialView)
  const [size, setSize] = useState<Size>({ w: 910, h: 575 })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const start = useRef({ x: 0, y: 0, d: 1, drag: false, view })
  const { w, h } = size
  const actual = useMemo(
    () =>
      film
        ? {
            ...view,
            pitch: Math.max(0.4, view.pitch - 0.21),
            yaw: view.yaw + 0.12 * Math.sin(film.fraction * Math.PI * 2),
          }
        : w < 560
          ? { ...view, yaw: view.yaw + 0.179, pitch: view.pitch + 0.071 }
          : view,
    [w, view, film]
  )
  const frame = useMemo(() => extent(w, h, actual, active, film?.focus), [w, h, actual, active, film])
  const pins = film ? [] : placeLabels(size, frame, groups, active)
  const dots = frame.nodes
  useLayoutEffect(() => {
    const el = area.current!
    const read = () => {
      if (el.clientWidth > 8 && el.clientHeight > 8) setSize({ w: el.clientWidth, h: el.clientHeight })
    }
    const resize = new ResizeObserver(read)
    resize.observe(el)
    read()
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      setView((v) => zoom(v, Math.exp(-e.deltaY * 0.008)))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      resize.disconnect()
      el.removeEventListener('wheel', wheel)
    }
  }, [])
  function gap() {
    const [a, b] = Array.from(pointers.current.values())
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as Element).closest('button') || e.button !== 0) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const multi = pointers.current.size > 1
    start.current = { x: e.clientX, y: e.clientY, d: multi ? gap() : 1, drag: multi, view }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return
    const a = start.current
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size > 1) {
      setView(zoom(a.view, gap() / a.d))
      return
    }
    const dx = e.clientX - a.x,
      dy = e.clientY - a.y
    if (!a.drag && Math.hypot(dx, dy) < 5) return
    a.drag = true
    setView(spin(a.view, dx / Math.max(212, w * 0.62), dy / Math.max(219, h)))
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(e.pointerId)) return
    const a = start.current
    const last = pointers.current.values().next().value
    if (last) {
      start.current = { ...last, view, drag: true, d: 1 }
      return
    }
    if (a.drag || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 5) return
    const rect = e.currentTarget.getBoundingClientRect()
    let near = 22,
      id = -1
    for (const [i, p] of dots.entries()) {
      const d = Math.hypot(p.x - e.clientX + rect.left, p.y - e.clientY + rect.top)
      if (d < near) {
        near = d
        id = i
      }
    }
    if (!film && id >= 0) setStation(id)
  }
  function keys(e: KeyboardEvent) {
    if (e.target !== area.current) return
    const k = e.key
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', '+', '=', '-'].includes(k)) return
    e.preventDefault()
    if (k === 'Home') setView(initialView)
    else if (k.startsWith('Arrow'))
      setView(
        spin(
          view,
          k === 'ArrowLeft' ? -0.105 : k === 'ArrowRight' ? 0.105 : 0,
          k === 'ArrowUp' ? 0.075 : k === 'ArrowDown' ? -0.075 : 0
        )
      )
    else setView(zoom(view, k === '-' ? 0.76 : 1.3))
  }
  return (
    <div
      className={'line-map' + (wide ? ' large-map' : '')}
      data-cartography={mode}
      tabIndex={0}
      aria-label="L line model. Drag or use the arrow keys to orbit. Pinch or use plus and minus to zoom. Home resets."
      ref={area}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => pointers.current.clear()}
      onKeyDown={keys}
    >
      {mode !== 'map' && (
        <Terrain width={w} height={h} frame={frame} view={actual} film={film} ready={setMode} />
      )}
      {film && (
        <>
          <div className="forecast-stamp">Simulated · {Math.round(factor! * 10) / 10}×</div>
          {stopTags(frame, film, w, h).map(({ index: i, x, y, below }) => (
            <span
              key={i}
              className={'calling-at' + (film.shown === i ? ' next' : '') + (below ? ' below' : '')}
              style={{ left: x, top: y }}
            >
              {stops[i].name}
            </span>
          ))}
        </>
      )}
      {mode === 'webgl' &&
        !film &&
        regionLabels(frame)
          .filter(
            (label) =>
              label.x > 48 &&
              label.x < w - 48 &&
              label.y > 8 &&
              label.y < h - 8 &&
              !pins.some(
                (a) =>
                  Math.abs(a.toX - label.x) < a.w / 2 + 51 && Math.abs(a.toY - label.y) < a.h / 2 + 11
              )
          )
          .map((label) => (
            <span
              className={'region-name' + (label.name === 'East River' ? ' water' : '')}
              key={label.name}
              style={{ left: label.x, top: label.y }}
            >
              {label.name}
            </span>
          ))}
      {(!film || mode !== 'webgl') && (
        <svg aria-hidden width={w} height={h} className="line-track">
          <g strokeLinecap="round" strokeLinejoin="round" fill="none">
            {[
              ['#041323', w < 560 ? 7 : 10],
              ['#36edc2', w < 560 ? 3 : 4.5],
            ].map(([tone, width]) => (
              <polyline
                key={tone}
                points={frame.pixels.map((a) => a.x.toFixed(1) + ',' + a.y.toFixed(1)).join(' ')}
                stroke={String(tone)}
                strokeWidth={width}
              />
            ))}
          </g>
          {pins.map((a) => (
            <line
              key={a.i}
              x1={a.x}
              y1={a.y}
              x2={a.toX}
              y2={a.toY}
              stroke={a.i === active ? '#ffd778' : a.count ? '#b1f4ec' : '#aec9e6'}
              strokeWidth={1.2}
            />
          ))}
          {dots.map((d, i) => (
            <g transform={'translate(' + d.x + ' ' + d.y + ')'} key={i}>
              {i === active && (
                <circle
                  r={w < 560 ? 10 : 14}
                  className="stop-pulse"
                  stroke="#ffcf52"
                  fill="#f3ab24"
                  fillOpacity=".29"
                />
              )}
              <circle
                r={i === active ? (w < 560 ? 5 : 7) : w < 560 ? 3.25 : 4.75}
                strokeWidth={w < 560 ? 1.6 : 2.35}
                stroke="#071423"
                fill={i === active ? '#ffd059' : groups[i].length ? '#70ffdb' : '#f3f6fb'}
              />
            </g>
          ))}
          {film && <FlatTrain film={film} frame={frame} />}
        </svg>
      )}
      {pins.map((a) => (
        <button
          key={a.i}
          type="button"
          className={'location-tag' + (a.count ? ' train' : '')}
          aria-label={'Select ' + stops[a.i].name + (a.count ? ', ' + a.count + ' train reports' : '')}
          aria-pressed={active === a.i}
          onClick={() => setStation(a.i)}
          style={{ left: a.toX, top: a.toY, maxWidth: a.w + 3 }}
        >
          {a.count > 0 && (
            <>
              <TrainFront size={14} />
              {a.count > 1 && <small>{a.count}</small>}
            </>
          )}{' '}
          {a.title && <span>{a.title}</span>}
        </button>
      ))}
      <div className="lens-tools">
        <button
          aria-label="Zoom into line"
          title="Zoom in"
          disabled={view.zoom >= 5}
          onClick={() => setView(zoom(view, 1.4))}
        >
          <Plus size={16} />
        </button>
        <button aria-label="Reset line view" title="Reset view" onClick={() => setView(initialView)}>
          <Focus size={16} />
        </button>
        <button
          aria-label="Zoom out of line"
          title="Zoom out"
          disabled={view.zoom === 1}
          onClick={() => setView(zoom(view, 0.714))}
        >
          <Minus size={16} />
        </button>
      </div>
    </div>
  )
}
export function LineMap({ reports, now, openStation, pending, available, arrive }: Props) {
  const [wide, setWide] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(null)
  const player = useForecast()
  const { plan, frame: film, playing } = player
  const groups = byStop(reports)
  const selected = selection?.trip
    ? reports.find((v) => v.trip === selection.trip)
    : selection
      ? null
      : (reports.find((v) => itinerary(v, now)) ?? reports[0])
  const station = selected ? stopIndex(selected.stop) : (selection?.station ?? 1)
  const pick = (station: number) => setSelection({ station, trip: groups[station][0]?.trip })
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
  const map = (
    <section
      className={'immersive-stage line-stage' + (wide ? ' expanded' : '')}
      aria-label="L line map"
    >
      <header className="station-top">
        <div className="place">
          <span className="route-icon">
            <Radio size={18} />
          </span>
          <div>
            <strong>{plan ? 'Ride to 6 Av' : 'L line'}</strong>
            <span>{plan ? 'Report · ' + fmtTime(plan.report) + ' ET' : 'New York · 24 stops'}</span>
          </div>
        </div>
        <div className="stage-actions">
          {plan ? (
            <button className="tool enter" type="button" onClick={() => player.start(null)}>
              <X size={15} /> End trip
            </button>
          ) : (
            <button
              className="tool enter"
              onClick={() => {
                setWide(false)
                openStation()
              }}
            >
              <MapPin size={15} />6 Av station <ArrowRight size={15} />
            </button>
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
        film={film}
        factor={plan?.factor}
      />
      {plan ? (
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
            <span>Reported stops · No GPS tracking</span>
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
    <Overlay title="L line · Vehicle reports" wide close={() => setWide(false)}>
      {map}
    </Overlay>
  ) : (
    map
  )
}
