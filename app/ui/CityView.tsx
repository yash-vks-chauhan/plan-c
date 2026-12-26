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
  ChevronLeft,
  Link2,
  Focus,
  Footprints,
  Maximize2,
  Menu,
  Minus,
  Navigation,
  Orbit,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Moon,
  TrainFront,
  Layers,
  Move,
} from 'lucide-react'
import type { Vehicle } from '../../src/arrivals'
import { type TravelFrame } from '../../src/journey'
import { FlatTrain } from './Forecast'
import { clamp, extent, initialView, project, stops, viewport } from '../../src/corridor'
import { type Atlas, districts, nearestStop } from '../../src/district'
import {
  arc,
  clampMap,
  districtLens,
  overview,
  type Lens,
  type Scene,
  type Visit,
} from '../../src/explore'
import { CityCanvas } from './CityCanvas'
import { useWalk, Walking } from './Walking'
import { FlatStreets, MapLabels, mapTools, overlaps } from './MapLabels'
type Size = { w: number; h: number }
type Layout = ReturnType<typeof extent>
function regionLabels(layout: Layout) {
  const notes = [
    ['Manhattan', -73.985, 40.751],
    ['Brooklyn', -73.963, 40.674],
    ['Queens', -73.892, 40.742],
    ['East River', -73.9706, 40.7286],
  ] as const
  return notes.map(([name, x, y]) => ({ name, ...layout.toScreen(project(x, y)) }))
}

function placeLabels(
  size: Size,
  frame: Layout,
  groups: Vehicle[][],
  selected: number,
  reserved: ReturnType<typeof mapTools>
) {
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
      [1.5, prefer],
      [1.5, -prefer],
      [-1.5, prefer],
      [-1.5, -prefer],
    ]) {
      const px = clamp(x + dx * (width / 2 + (small ? 15 : 23)), 5 + width / 2, w - 5 - width / 2)
      const py = y + dy * (small ? 29 : 39)
      if (py < height / 2 + 3 || py > h - height / 2 - 3) continue
      if (overlaps({ x: px, y: py, w: width, h: height }, reserved)) continue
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
export function StreetMap({
  active,
  groups,
  setStation,
  wide,
  film,
  factor,
  site,
  visit,
  tour,
  day,
  setDay,
}: {
  film?: TravelFrame
  factor?: number
  active: number
  groups: Vehicle[][]
  setStation: (i: number) => void
  wide: boolean
  site: Scene
  visit: Visit
  tour: boolean
  day: boolean
  setDay: (next: boolean) => void
}) {
  const area = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<'webgl' | 'map' | 'pending'>('pending')
  const [atlas, setAtlas] = useState<Atlas | null>(null)
  const [size, setSize] = useState<Size>({ w: 910, h: 575 })
  const { w, h } = size
  const [orbit, setOrbit] = useState(false)
  const [motion, setMotion] = useState(false)
  const [elevators, setElevators] = useState(false)
  const [pose, setPose] = useState<Lens | null>(null)
  const [onTrain, setOnTrain] = useState(initialView)
  const flight = useRef(0)
  const base = useMemo(() => overview(w, h), [w, h])
  const view = pose ?? base
  const moving = site?.space === 'street' && mode === 'webgl' && !!atlas
  const walk = useWalk(moving ? site : null, atlas)
  const eye = walk.eye
  const actual = useMemo(() => {
    if (!film) return view
    return {
      ...onTrain,
      pitch: Math.max(0.38, onTrain.pitch - (tour ? 0.24 : 0.21)),
      yaw: onTrain.yaw + (tour ? 0.31 : 0.12) * Math.sin(film.fraction * Math.PI * 2),
    }
  }, [film, view, onTrain, tour])
  const frame = useMemo(
    () => (film ? extent(w, h, actual, active, film.focus) : viewport(w, h, actual, view)),
    [film, w, h, actual, active, view]
  )
  const dots = frame.nodes
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const start = useRef({ x: 0, y: 0, d: 1, drag: false, view, rot: false, eye, train: onTrain })
  const [cruising, setCruising] = useState(false)
  const land = () => {
    cancelAnimationFrame(flight.current)
    setCruising(false)
    flight.current = 0
  }
  function fly(next: Lens | null, ms = 1100) {
    land()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !ms) {
      setPose(next)
      return
    }
    const origin = performance.now()
    const goal = next ?? base
    setCruising(true)
    function tick(t: number) {
      const progress = clamp((t - origin) / ms, 0, 1)
      if (progress >= 1) {
        setPose(next)
        land()
        return
      }
      setPose(arc(view, goal, progress))
      flight.current = requestAnimationFrame(tick)
    }
    flight.current = requestAnimationFrame(tick)
  }
  function center(ms = 690) {
    if (eye) return walk.home()
    if (film) {
      setOnTrain(initialView)
      return
    }
    if (site?.space === 'street' && mode === 'map') {
      const { x, z } = districts[site.index].gates[site.gate]
      fly(
        {
          ...districtLens(site.index, w, h),
          x,
          z,
          scale: Math.max(1290, Math.min(w, h) * 2.4),
          pitch: Math.PI / 2 - 0.001,
          yaw: 0,
        },
        ms
      )
    } else fly(site ? districtLens(site.index, w, h) : null, ms)
  }
  const changed = useEffectEvent((initial: boolean) => {
    if (!site && !pose) return
    if (moving) {
      land()
      area.current?.focus({ preventScroll: true })
      return
    }
    if (!film) center(initial ? 0 : 1150)
  })
  const mounted = useRef(false)
  useEffect(() => {
    changed(!mounted.current)
    mounted.current = true
    setElevators(false)
    return () => cancelAnimationFrame(flight.current)
  }, [site, moving, mode === 'map'])
  useEffect(() => {
    if (!film) setOnTrain(initialView)
  }, [!!film])
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    function setting() {
      setMotion(!media.matches)
    }
    setting()
    media.addEventListener('change', setting)
    return () => media.removeEventListener('change', setting)
  }, [])
  function pan(q: Lens, dx: number, dy: number) {
    const c = Math.cos(q.yaw),
      s = Math.sin(q.yaw),
      y = dy / Math.sin(q.pitch)
    return clampMap({ ...q, x: q.x - (c * dx + s * y) / q.scale, z: q.z + (s * dx - c * y) / q.scale })
  }
  function turn(q: Lens, dx: number, dy: number) {
    return clampMap({ ...q, yaw: q.yaw - dx, pitch: q.pitch + dy })
  }
  function zoom(ratio: number, x = w / 2, y = h / 2, q = view, t = onTrain) {
    land()
    if (film) {
      setOnTrain({ ...t, zoom: clamp(t.zoom * ratio, 0.65, 4) })
      return
    }
    if (eye) return
    const scale = clamp(q.scale * ratio, base.scale * 0.74, 4400)
    const diff = scale / q.scale - 1
    setPose(pan({ ...q, scale }, -(x - w / 2) * diff, -(y - h / 2) * diff))
  }
  const onWheel = useEffectEvent((e: WheelEvent) => {
    if (eye) return
    if (
      !wide &&
      !e.ctrlKey &&
      !e.metaKey &&
      !site &&
      document.documentElement.scrollHeight > window.innerHeight + 120
    )
      return
    const bounds = area.current!.getBoundingClientRect()
    e.preventDefault()
    zoom(
      Math.exp(clamp(-e.deltaY * (e.ctrlKey ? 0.007 : 0.0018), -0.65, 0.65)),
      e.clientX - bounds.left,
      e.clientY - bounds.top
    )
  })
  useLayoutEffect(() => {
    const el = area.current!
    const read = () => {
      const w = el.clientWidth,
        h = el.clientHeight
      if (w > 8 && h > 8) setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }))
    }
    const observer = new ResizeObserver(read)
    observer.observe(el)
    read()
    const wheel = (e: WheelEvent) => onWheel(e)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      observer.disconnect()
      el.removeEventListener('wheel', wheel)
    }
  }, [])
  function gap() {
    const [a, b] = Array.from(pointers.current.values())
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as Element).closest('button') || ![0, 2].includes(e.button)) return
    land()
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const multi = pointers.current.size > 1
    area.current?.focus({ preventScroll: true })
    start.current = {
      x: e.clientX,
      y: e.clientY,
      d: multi ? gap() : 1,
      drag: multi,
      view,
      rot: orbit || e.shiftKey || e.button === 2,
      eye,
      train: onTrain,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return
    const a = start.current
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size > 1) {
      zoom(gap() / a.d, w * 0.5, h * 0.5, a.view, a.train)
      return
    }
    const dx = e.clientX - a.x,
      dy = e.clientY - a.y
    if (!a.drag && Math.hypot(dx, dy) < 5) return
    a.drag = true
    if (eye && a.eye) walk.look(a.eye, dx / Math.max(181, w * 0.46), dy / Math.max(178, h * 0.63))
    else if (film)
      setOnTrain({
        ...a.train,
        yaw: a.train.yaw - dx / Math.max(180, w * 0.4),
        pitch: clamp(a.train.pitch + dy / h, 0.61, 1.47),
      })
    else if (a.rot) setPose(turn(a.view, dx / Math.max(124, w * 0.31), dy / Math.max(170, h * 0.81)))
    else setPose(pan(a.view, dx, dy))
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(e.pointerId)) return
    const a = start.current
    const last = pointers.current.values().next().value
    if (last) {
      start.current = { ...a, ...last, view, eye, drag: true, d: 1, train: onTrain }
      return
    }
    if (film || eye || a.drag || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 5) return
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
    if (id >= 0) setStation(id)
  }
  function keys(e: KeyboardEvent<HTMLDivElement>) {
    if (e.target !== area.current) return
    if (eye) {
      if (e.key === 'Escape' && !wide && site) visit({ ...site, space: 'district' })
      else walk.key(e, true)
      return
    }
    const k = e.key
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', '+', '=', '-'].includes(k)) return
    e.preventDefault()
    land()
    if (k === 'Home') center()
    else if (k.startsWith('Arrow')) {
      const x = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0
      const y = k === 'ArrowUp' ? 1 : k === 'ArrowDown' ? -1 : 0
      if (film)
        setOnTrain({
          ...onTrain,
          yaw: onTrain.yaw - x * 0.117,
          pitch: clamp(onTrain.pitch + y * 0.11, 0.61, 1.47),
        })
      else setPose(orbit || e.shiftKey ? turn(view, x * 0.117, y * 0.11) : pan(view, -x * 52, y * 52))
    } else zoom(k === '-' ? 0.76 : 1.3)
  }
  const nearby = nearestStop(frame)
  const showLabels = atlas && !eye && !film && !cruising && frame.scale > 136
  const reserved = mapTools(w, h, site, mode === 'map', !!showLabels && nearby !== site?.index)
  const pins = film || eye ? [] : placeLabels(size, frame, groups, active, reserved)
  const sizeMeter =
    [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000]
      .filter((a) => (a * frame.scale) / 500 <= Math.min(w * 0.22, 97))
      .at(-1) ?? 1
  return (
    <div
      className={
        'line-map' +
        (wide ? ' large-map' : '') +
        (day ? ' daylight' : '') +
        (eye ? ' street-mode' : '') +
        (site ? ' local' : '')
      }
      data-cartography={mode}
      data-camera={eye ? 'street' : cruising ? 'flight' : site ? 'district' : film ? 'rail' : 'line'}
      data-geometry={atlas ? 'streets' : 'coarse'}
      tabIndex={0}
      aria-label={
        eye
          ? 'Street model. Drag to look around. Use W A S D or arrow keys to move, E or Q for altitude. Home returns to the entrance.'
          : 'L line model. Drag or use arrow keys to move. Shift drag to orbit. Pinch or use plus and minus to zoom. Home centers the view.'
      }
      ref={area}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => pointers.current.clear()}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={keys}
    >
      {mode !== 'map' ? (
        <CityCanvas
          width={w}
          height={h}
          frame={frame}
          view={actual}
          film={film}
          station={site ? districts[site.index].id : ''}
          ready={setMode}
          loaded={setAtlas}
          day={day}
          animate={motion}
          eye={eye}
        />
      ) : atlas && view.scale >= 60 ? (
        <FlatStreets atlas={atlas} frame={frame} w={w} h={h} />
      ) : null}
      {mode === 'pending' && (
        <span className="making-map" role="status">
          Loading city…
        </span>
      )}
      {eye && atlas && site && <Walking site={site} atlas={atlas} eye={eye} control={walk} />}
      {showLabels && (
        <MapLabels
          frame={frame}
          atlas={atlas}
          w={w}
          h={h}
          pins={pins}
          reserved={reserved}
          site={site}
          visit={visit}
          elevatorsOnly={elevators}
        />
      )}
      {!eye && (
        <>
          {film && (
            <>
              <div className="forecast-stamp">
                {tour ? 'L line tour · Simulated' : 'Simulated · ' + Math.round(factor! * 10) / 10 + '×'}
              </div>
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
            frame.scale < 136 &&
            regionLabels(frame)
              .filter(
                (label) =>
                  label.x > 48 &&
                  label.x < w - 48 &&
                  label.y > 8 &&
                  label.y < h - 8 &&
                  !pins.some(
                    (a) =>
                      Math.abs(a.toX - label.x) < a.w / 2 + 51 &&
                      Math.abs(a.toY - label.y) < a.h / 2 + 11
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
            <svg aria-hidden width={w} height={h} className={'line-track' + (site ? ' close-line' : '')}>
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
              aria-label={
                'Select ' +
                (a.title || stops[a.i].name) +
                (a.count ? ', ' + a.count + (a.count === 1 ? ' train report' : ' train reports') : '')
              }
              title={a.title === stops[a.i].name ? undefined : stops[a.i].name}
              aria-pressed={active === a.i}
              onClick={() => setStation(a.i)}
              style={{ left: a.toX, top: a.toY, maxWidth: a.w + 3 }}
            >
              {a.title && <span>{a.title}</span>}{' '}
              {a.count > 0 && (
                <>
                  <TrainFront aria-hidden="true" size={14} />
                  {a.count > 1 && <small>{a.count}</small>}
                </>
              )}
            </button>
          ))}
          {!film && (
            <>
              <div className="compass-tools">
                <button
                  title="Point north"
                  aria-label="Point north"
                  type="button"
                  onClick={() => fly({ ...view, yaw: 0 }, 480)}
                >
                  <Navigation
                    size={15}
                    fill="currentColor"
                    style={{
                      transform: `rotate(${Math.atan2(-Math.cos(actual.yaw) * Math.sin(actual.pitch), Math.sin(actual.yaw)) + 0.7854}rad)`,
                    }}
                  />{' '}
                  N
                </button>
                {mode === 'webgl' && (
                  <>
                    <button
                      aria-label={day ? 'Switch to night' : 'Switch to daylight'}
                      title={day ? 'Night' : 'Daylight'}
                      onClick={() => setDay(!day)}
                    >
                      {day ? <Moon size={15} /> : <Sun size={16} />}
                    </button>
                    <button
                      aria-label={motion ? 'Pause street motion' : 'Play street motion'}
                      title={motion ? 'Pause street motion' : 'Play street motion'}
                      onClick={() => setMotion(!motion)}
                    >
                      {motion ? <Pause size={14} /> : <Play size={14} />}
                    </button>
                    {site && <span className="traffic-label">Traffic simulated</span>}
                  </>
                )}
              </div>
              {showLabels &&
                site &&
                districts[site.index].gates.some((g) => g.type === 'Elevator') &&
                w > 550 && (
                  <button
                    className="gate-filter"
                    aria-pressed={elevators}
                    onClick={() => setElevators(!elevators)}
                  >
                    <Layers size={14} />
                    {elevators ? 'All entrances' : 'Elevators only'}
                  </button>
                )}
              {!cruising && (
                <div className="human-scale">
                  <span style={{ width: (sizeMeter * frame.scale) / 500 }} />
                  {sizeMeter >= 1000 ? sizeMeter / 1000 + ' km' : sizeMeter + ' m'}
                </div>
              )}
              {showLabels && nearby !== site?.index && (
                <button type="button" className="open-nearest" onClick={() => setStation(nearby)}>
                  <TrainFront size={14} /> {districts[nearby].name}
                </button>
              )}
              {mode === 'map' && (
                <div className="map-limit">
                  {site?.space === 'street' ? 'Entrance ' + (site.gate + 1) + ' · ' : ''}2D · WebGL
                  unavailable
                </div>
              )}
              {mode === 'map' && site?.space === 'street' && (
                <span
                  className="map-gate"
                  aria-hidden="true"
                  style={(() => {
                    const p = frame.toScreen(districts[site.index].gates[site.gate])
                    return { left: p.x, top: p.y }
                  })()}
                >
                  {site.gate + 1}
                </span>
              )}
            </>
          )}
          <div className="lens-tools">
            <button
              aria-label="Zoom into line"
              title="Zoom in"
              disabled={film ? onTrain.zoom >= 4 : view.scale >= 4400}
              onClick={() => zoom(1.65)}
            >
              <Plus size={16} />
            </button>
            {!film && (
              <button
                aria-label="Orbit map"
                title={orbit ? 'Drag to pan' : 'Drag to orbit'}
                aria-pressed={orbit}
                onClick={() => setOrbit(!orbit)}
              >
                {orbit ? <Move size={17} /> : <Orbit size={17} />}
              </button>
            )}
            <button aria-label="Reset line view" title="Center view" onClick={() => center()}>
              <Focus size={16} />
            </button>
            <button
              aria-label="Zoom out of line"
              title="Zoom out"
              disabled={film ? onTrain.zoom <= 0.65 : view.scale <= base.scale * 0.74}
              onClick={() => zoom(1 / 1.65)}
            >
              <Minus size={16} />
            </button>
          </div>
        </>
      )}
      {eye && (
        <div className="compass-tools walking-tools">
          <button
            aria-label={day ? 'Switch to night' : 'Switch to daylight'}
            title={day ? 'Night' : 'Daylight'}
            onClick={() => setDay(!day)}
          >
            {day ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <button
            aria-label={motion ? 'Pause street motion' : 'Play street motion'}
            onClick={() => setMotion(!motion)}
          >
            {motion ? <Pause size={14} /> : <Play size={14} />}
          </button>
        </div>
      )}
    </div>
  )
}
