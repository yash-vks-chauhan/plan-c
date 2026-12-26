import { useEffect, useLayoutEffect, useEffectEvent, useState, useRef } from 'react'
import {
  Accessibility,
  ArrowRight,
  Box,
  CircleCheck,
  Columns2,
  Focus,
  Layers,
  Map,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Rotate3D,
  TrainFront,
  TriangleAlert,
  Video,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react'
import type { Fault, Schedule } from '../../src/engine'
import { label } from '../../src/engine'
import {
  planRide,
  sampleRide,
  viewAt,
  type LiftId,
  type Projection,
  type StationView,
  type Side,
  type RidePoint,
} from '../../src/ride'
import type { Frame } from '../scene/render'
import { createRoom, type Room } from '../scene/sound'
import { World, origin, scaled, type Camera } from './World'
import { Station } from './Station'
import { Overlay } from './common'
import { OpeningDesk, TitleBar, type Premiere } from './Opening'
export type { Premiere } from './Opening'

const views = [
  ['whole', 'All levels'],
  ['street', 'Street'],
  ['concourse', 'Mezzanine'],
  ['platform', 'Platform'],
] as const
type Props = {
  schedule: Schedule
  night: number
  nights?: number[]
  onNight?: (n: number) => void
  faults: Fault[]
  inspect: (id: number) => void
  onFailure?: (id: LiftId) => void
  focus?: number | null
  state?: StationView
  eta?: Frame['eta']
  title?: string
  operation?: boolean
  line?: () => void
  onReady?: () => void
  archive?: { time: number; pause: () => void }
  onRide?: () => void
  feature?: Premiere
  switchPlan?: () => void
  comparison?: { original: Schedule; revised: Schedule; name: string }
  advance?: number
}
type Playback = { context: string; side: Side; running: boolean; time: number; paired: boolean }
function ShotLabel({ name, point, date }: { name: string; point: RidePoint; date?: string }) {
  const Icon = point.blocked ? TriangleAlert : point.finished ? CircleCheck : Accessibility
  return (
    <div className={'shot-label' + (point.blocked ? ' stopped' : point.finished ? ' arrived' : '')}>
      <b>
        <span>{name}</span>
        {date && <small>{date}</small>}
      </b>
      <div>
        <Icon size={18} />
        {point.label}
      </div>
    </div>
  )
}
function elapsed(t: number) {
  return '0:' + String(Math.floor(t)).padStart(2, '0')
}
export function Stage({
  schedule,
  night,
  nights,
  onNight,
  faults,
  inspect,
  onFailure,
  focus,
  state,
  eta,
  title,
  operation,
  advance,
  comparison,
  switchPlan,
  line,
  onReady,
  archive,
  onRide,
  feature,
}: Props) {
  const live = !!state
  const exhibit = useRef<HTMLDivElement>(null)
  const lastBounds = useRef<DOMRect | null>(null)
  const [depart, setDepart] = useState<number | null>(null)
  const [manual, setManual] = useState(false)
  const leaving = depart !== null && !!feature
  const [wide, setWide] = useState(false)
  const [renderer, setRenderer] = useState<'pending' | 'webgl' | 'map' | 'fallback'>('pending')
  const [hot, setHot] = useState<number | null>(null)
  const [ambient, setAmbient] = useState(false)
  const [room, setRoom] = useState<Room | null>(null)
  const activeRoom = useRef<Room | null>(null)
  const [mutedByDevice, setMutedByDevice] = useState(false)
  useEffect(
    () => () => {
      if (activeRoom.current === room) activeRoom.current = null
      room?.close()
    },
    [room]
  )
  function toggleSound() {
    if (room) {
      activeRoom.current = null
      setRoom(null)
      return
    }
    try {
      const audio = createRoom()
      activeRoom.current = audio
      setRoom(audio)
      void audio.resume().catch(() => {
        if (activeRoom.current !== audio) return
        setMutedByDevice(true)
        setRoom(null)
      })
      if (!current) setAmbient(true)
    } catch {
      setMutedByDevice(true)
    }
  }
  const [reduced, setReduced] = useState(false)
  const [level, setLevel] = useState<Projection>('whole')
  const [camera, setCamera] = useState<Camera>(origin)
  const [breakMode, setBreakMode] = useState(false)
  const [follow, setFollow] = useState(true)
  const [speed, setSpeed] = useState(1)
  const diagram = renderer === 'map' || renderer === 'fallback'
  const selection = state ?? viewAt(schedule, night, faults)
  const alternative = comparison ? viewAt(comparison.revised, night, faults) : null
  const original = comparison ? viewAt(comparison.original, night, faults) : null
  const key = [
    archive?.time ?? (live ? 'live' : night),
    selection.unknown,
    selection.down.join('/'),
    alternative?.down.join('/'),
  ].join('-')
  const [player, setPlayer] = useState<Playback | null>(() =>
    feature
      ? {
          context: key,
          side: 1,
          time: 0,
          paired: true,
          running: false,
        }
      : null
  )
  const current = player?.context === key && !(depart !== null && !feature) ? player : null
  const paired = !!current?.paired && !!comparison
  const scene = paired && alternative ? alternative : selection
  const ride = current ? planRide(scene, current.side) : null
  const first = paired && original ? planRide(original, current.side) : null
  const firstPos = first && current ? sampleRide(first, current.time) : null
  const playing = !!current?.running
  const pos = current && ride ? sampleRide(ride, current.time) : null
  const duration = Math.max(ride?.duration ?? 0, first?.duration ?? 0)
  const ended = !!current && current.time >= duration
  const runningFaults = faults.filter((f) => f.night === night).map((f) => f.id)
  const awaiting = renderer === 'pending'
  const auto = !!feature?.auto && !manual && !reduced
  // The opening is a shot in this stage. Keep the GPU scene and its primary
  // camera alive while the comparison gives way to the dashboard.
  const opening = !!feature
  const wasOpening = useRef(false)
  useLayoutEffect(() => {
    if (opening) {
      wasOpening.current = true
      setCamera(origin)
      setFollow(true)
      setBreakMode(false)
      setWide(false)
      setHot(null)
      setSpeed(1)
      setManual(false)
      setLevel('whole')
      setPlayer({
        context: key,
        side: 1,
        time: 0,
        paired: true,
        running: !matchMedia('(prefers-reduced-motion: reduce)').matches,
      })
    } else if (wasOpening.current) {
      wasOpening.current = false
      setPlayer(null)
      setCamera(origin)
      setLevel('whole')
      setSpeed(1)
      setDepart(null)
    }
  }, [opening])
  useLayoutEffect(() => {
    if (opening || current || !lastBounds.current || !exhibit.current) return
    const prev = lastBounds.current
    lastBounds.current = null
    const model = exhibit.current.querySelector<HTMLElement>('.world')
    if (!model || reduced || !model.animate) return
    const next = model.getBoundingClientRect()
    const unit = (r: DOMRect) => Math.min(r.width / 34.18, r.height / 23.32)
    const scale = unit(prev) / Math.max(1, unit(next))
    const dx = prev.x + prev.width * 0.5 - next.x - next.width * 0.5
    const dy = prev.y + prev.height * 0.5 - next.y - next.height * 0.5
    model.animate(
      [{ transform: `translate3d(${dx}px,${dy}px,0) scale(${scale})` }, { transform: 'none' }],
      { duration: 780, easing: 'cubic-bezier(.18,.77,.17,1)' }
    )
  }, [opening, current, reduced])
  function enter() {
    if (!feature || leaving) return
    if (awaiting || reduced || diagram || document.hidden) {
      feature.enter()
      return
    }
    setPlayer((p) => (p ? { ...p, running: false } : p))
    setDepart(performance.now())
  }
  const finish = useEffectEvent(() => {
    if (!feature) return
    if (!diagram && !reduced) lastBounds.current = exhibit.current?.getBoundingClientRect() ?? null
    feature.enter()
  })
  const leave = useEffectEvent(enter)
  const onToggle = useEffectEvent(() => {
    if (!leaving) {
      setManual(true)
      toggle()
    }
  })
  useEffect(() => {
    if (!opening) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        leave()
      }
      if (e.key === ' ' && !(e.target as Element)?.closest('input,button,a')) {
        e.preventDefault()
        if (!e.repeat) onToggle()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [opening])
  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(() => finish(), reduced || diagram ? 0 : 1090)
    return () => clearTimeout(timer)
  }, [leaving, reduced, diagram])
  useEffect(() => {
    if (!auto || !ended || leaving) return
    let timer = 0
    const resume = () => {
      clearTimeout(timer)
      if (!document.hidden) timer = window.setTimeout(() => leave(), 3200)
    }
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [auto, ended, leaving])
  useEffect(() => {
    if (!advance) return
    const previous = ambient
    setPlayer(null)
    setAmbient(true)
    setLevel('platform')
    setCamera({ ...origin, zoom: 1.31 })
    return () => {
      setLevel('whole')
      setCamera(origin)
      setAmbient(previous)
    }
  }, [advance])
  useEffect(() => {
    if (!awaiting) onReady?.()
  }, [awaiting])
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setReduced(media.matches)
      setAmbient(!media.matches)
      if (media.matches) setPlayer((p) => (p?.running ? { ...p, running: false } : p))
    }
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    setPlayer((current) => (current?.context === key ? current : null))
  }, [key])
  useEffect(() => {
    if (!playing || awaiting) return
    let handle = 0,
      prev = performance.now()
    const frame = (now: number) => {
      if (document.hidden || document.querySelector('dialog[open]:not(:has(.immersive-stage))')) {
        prev = now
        handle = requestAnimationFrame(frame)
        return
      }
      const step = (now - prev) / 1000
      if (step >= 0.031) {
        prev = now
        setPlayer((p) => {
          if (!p || !p.running || p.context !== key) return p
          const time = Math.min(duration, p.time + Math.min(step, 0.24) * speed)
          return { ...p, time, running: time < duration }
        })
      }
      handle = requestAnimationFrame(frame)
    }
    handle = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(handle)
  }, [playing, speed, duration, key, awaiting])
  function aim(c: Camera) {
    setCamera({ rotation: c.rotation, tilt: c.tilt, zoom: c.zoom })
  }
  function resetView() {
    aim(origin)
    setLevel('whole')
    setHot(null)
  }
  function closeRide() {
    if (feature) return enter()
    setPlayer(null)
    resetView()
  }
  function start(side?: Side, together = false) {
    archive?.pause()
    onRide?.()
    const plan = planRide(together && alternative ? alternative : scene, side)
    if (!plan) return
    if (together && !wide && !operation && !feature) resize()
    setPlayer({ context: key, side: plan.side, running: true, time: 0, paired: together })
    setFollow(true)
    setBreakMode(false)
    resetView()
  }
  function toggle() {
    if (!current || !ride) return
    setPlayer({ ...current, time: ended ? 0 : current.time, running: !playing })
  }
  function seek(t: number) {
    if (current) setPlayer({ ...current, time: t, running: false })
  }
  function choose(id: LiftId) {
    if (feature) return
    setHot(null)
    if (breakMode && onFailure) {
      setBreakMode(false)
      closeRide()
      onFailure(id)
      return
    }
    if (player) setPlayer({ ...player, running: false })
    if (wide) setWide(false)
    inspect(id)
  }
  const hasClear = scene.clear.length > 0
  const pathText = scene.unknown
    ? 'No current status inferred'
    : hasClear
      ? scene.clear.map((p) => p.map(label).join(' → ')).join('   ·   ')
      : live
        ? 'Both modeled pairs have listings'
        : 'No complete chain from the L platform'
  const status = scene.unknown
    ? 'Listing unavailable'
    : live
      ? scene.clear.length + ' of 2 pairs unlisted'
      : hasClear
        ? scene.clear.length === 2
          ? 'Both exit pairs available'
          : 'One exit pair available'
        : 'Both exit pairs affected'
  const switchMap = () => {
    setRoom(null)
    setRenderer(diagram ? 'pending' : 'map')
    resetView()
  }
  function resize() {
    if (wide && paired) closeRide()
    setWide(!wide)
    if (!diagram) setRenderer('pending')
  }
  const diagramView = (jobs: Schedule, point: RidePoint | null) => (
    <div className="atlas">
      {scene.unknown ? (
        <div className="missing">Waiting for current outage listings.</div>
      ) : (
        <Station
          schedule={live ? {} : jobs}
          night={night}
          faults={live ? scene.down.map((id) => ({ id, night })) : faults}
          focus={focus ?? hot}
          setFocus={setHot}
          inspect={(i) => choose(i as LiftId)}
          position={point}
          eta={live ? (eta ?? null) : undefined}
          seconds={current?.time}
          preview={!!advance}
          breaking={breakMode}
          passive={paired}
        />
      )}
    </div>
  )
  const stage = (
    <section
      aria-label="Station simulation"
      className={
        'immersive-stage' +
        (wide || operation ? ' expanded' : '') +
        (current ? ' riding' : '') +
        (paired ? ' comparing' : '') +
        (breakMode ? ' arming' : '') +
        (opening ? ' premiere' : '') +
        (leaving ? ' departing' : '')
      }
      data-engine={renderer}
    >
      {feature ? (
        <TitleBar
          city={feature.city}
          audio={!!room}
          onSound={diagram ? undefined : toggleSound}
          muted={mutedByDevice}
        />
      ) : (
        <header className="station-top">
          <div className="place">
            <span className="route-icon">
              <TrainFront size={18} />
            </span>
            <div>
              <strong>14 St / 6 Av</strong>
              <span>{paired ? 'L platform · Same exit' : (title ?? 'Manhattan · L platform')}</span>
            </div>
          </div>
          <div className="stage-actions">
            {nights && onNight && (
              <div className="dates" role="group" aria-label="Preview a night">
                {nights.map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={night === n}
                    onClick={() => {
                      closeRide()
                      setBreakMode(false)
                      onNight(n)
                    }}
                  >
                    Jan {n}
                  </button>
                ))}
              </div>
            )}
            {line && (
              <button type="button" className="tool enter" onClick={line}>
                <Map size={16} />
                Line view
              </button>
            )}
            {!diagram && (
              <button
                className="round-control sound"
                type="button"
                aria-pressed={!!room}
                disabled={mutedByDevice}
                aria-label={
                  mutedByDevice
                    ? 'Station sound unavailable'
                    : room
                      ? 'Mute station sound'
                      : 'Enable station sound'
                }
                onClick={toggleSound}
                title={
                  mutedByDevice
                    ? 'Station sound unavailable'
                    : room
                      ? 'Mute station sound'
                      : 'Enable station sound'
                }
              >
                {room ? <Volume2 size={17} /> : <VolumeX size={17} />}
              </button>
            )}
            {!operation && (
              <button
                className="round-control expand"
                aria-label={wide ? 'Collapse diagram' : 'Expand diagram'}
                title={wide ? 'Collapse' : 'Expand'}
                onClick={resize}
              >
                {wide ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </button>
            )}
          </div>
        </header>
      )}
      <div className="exhibit" ref={exhibit}>
        {diagram ? (
          paired ? (
            <div className="split-maps">
              {diagramView(comparison.original, firstPos)}
              {diagramView(comparison.revised, pos)}
            </div>
          ) : (
            diagramView(schedule, pos)
          )
        ) : (
          <World
            frame={{
              ...camera,
              view: scene,
              focus: focus ?? hot,
              level,
              travel: ride,
              seconds: current?.time ?? null,
              follow,
              reduced,
              departure: leaving ? depart : null,
              eta: live ? (eta ?? null) : undefined,
              comparison: first && original ? { view: original, travel: first } : undefined,
            }}
            ready={(ok) => setRenderer(ok ? 'webgl' : 'fallback')}
            ambient={ambient}
            playing={playing}
            sound={room}
            camera={aim}
            hot={setHot}
            choose={choose}
            breaking={breakMode}
            faults={runningFaults}
          />
        )}
        {renderer === 'pending' && (
          <div className="scene-loading" role="status">
            {feature ? (
              <>
                <span className="sr-only">Loading the ride simulation…</span>
                <i aria-hidden="true" />
                <i aria-hidden="true" />
              </>
            ) : (
              <>
                <Box size={20} /> Assembling station…
              </>
            )}
          </div>
        )}
        {breakMode && (
          <div className="stage-instruction" role="status">
            <Zap size={15} /> Select a lift to add or clear an outage on Jan {night}.{' '}
            <button onClick={() => setBreakMode(false)} aria-label="Cancel outage selection">
              <X size={16} />
            </button>
          </div>
        )}
        {paired && pos && firstPos && (
          <div className="shot-labels" aria-live="polite">
            <ShotLabel name="Original" date={feature ? 'Jan 5' : undefined} point={firstPos} />
            <ShotLabel name={comparison.name} date={feature ? 'to Jan 6' : undefined} point={pos} />
          </div>
        )}
        {current && pos && ride && !paired && (
          <div className="film-meta" aria-live="polite">
            <span className="tour-chip">
              {pos.blocked ? (
                <TriangleAlert size={15} />
              ) : pos.finished ? (
                <CircleCheck size={16} />
              ) : (
                <Accessibility size={17} />
              )}
              {pos.label}
            </span>
            <div className="switch-cam">
              {!diagram && (
                <button
                  type="button"
                  title="Change camera"
                  onClick={() => {
                    setFollow(!follow)
                    resetView()
                  }}
                >
                  {follow ? <Box size={15} /> : <Video size={15} />}
                  {follow ? 'Wide view' : 'Rider view'}
                </button>
              )}
              <button type="button" onClick={closeRide} aria-label="End ride">
                <X size={17} />
              </button>
            </div>
          </div>
        )}
        {!diagram && !current && (
          <div className="lens-tools">
            <button
              aria-label="Zoom in"
              title="Zoom in"
              disabled={camera.zoom >= 2.45}
              onClick={() => aim({ ...camera, zoom: scaled(camera.zoom * 1.21) })}
            >
              <Plus size={16} />
            </button>
            <button aria-label="Reset camera" title="Reset camera" onClick={resetView}>
              <Focus size={16} />
            </button>
            <button
              aria-label="Zoom out"
              title="Zoom out"
              disabled={camera.zoom <= 0.8}
              onClick={() => aim({ ...camera, zoom: scaled(camera.zoom / 1.21) })}
            >
              <Minus size={16} />
            </button>
          </div>
        )}
        {!diagram && !current && (
          <span className="orbit-hint">
            <Rotate3D size={15} /> Drag to orbit
          </span>
        )}
      </div>
      {feature && current && ride && pos ? (
        <OpeningDesk
          playing={playing}
          auto={auto}
          time={current.time}
          side={current.side}
          duration={duration}
          step={pos.label}
          speed={speed}
          play={() => {
            setManual(true)
            toggle()
          }}
          seek={(t) => {
            setManual(true)
            seek(t)
          }}
          rate={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 0.5 : 1)}
          hold={() => setManual(true)}
          change={() => {
            setManual(true)
            start(ride.side === 1 ? -1 : 1, true)
          }}
          enter={enter}
        />
      ) : current && ride && pos ? (
        <div className="tour-footer">
          <div className="tour-time">
            <button
              type="button"
              aria-label={playing ? 'Pause ride' : ended ? 'Replay ride' : 'Play ride'}
              onClick={toggle}
            >
              {playing ? (
                <Pause size={17} />
              ) : ended ? (
                <RotateCcw size={17} />
              ) : (
                <Play size={17} fill="currentColor" />
              )}
            </button>
            <span>{elapsed(current.time)}</span>
            <input
              type="range"
              min={0}
              max={duration}
              step={0.05}
              value={current.time}
              aria-label="Ride position"
              aria-valuetext={pos.label + ' at ' + elapsed(current.time)}
              onChange={(e) => seek(+e.target.value)}
            />
            <span>{elapsed(duration)}</span>
            <button
              type="button"
              className="pace"
              aria-label={'Ride speed ' + speed + ' times'}
              onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 0.5 : 1)}
            >
              {speed}×
            </button>
          </div>
          <div className="tour-flow">
            <div className="stops" aria-label="Route under test">
              {paired && <span className="exit-scope">{ride.side === -1 ? 'East' : 'West'} exit</span>}
              <b>L platform</b>
              <ArrowRight size={14} />
              {ride.lifts.map((id, i) => (
                <span
                  key={id}
                  className={scene.down.includes(id) ? 'out' : pos.phase >= i * 2 + 1 ? 'on' : ''}
                >
                  {label(id)}
                  <ArrowRight size={14} />
                </span>
              ))}
              <b className={pos.finished && !ride.barrier ? 'on' : ''}>Street</b>
            </div>
            <div className="tour-actions">
              <button
                type="button"
                onClick={() => start(ride.side === -1 ? 1 : -1, paired)}
                className="alt-exit"
              >
                Try {ride.side === -1 ? 'west' : 'east'} exit <ArrowRight size={14} />
              </button>
              {paired && (
                <button
                  type="button"
                  className="leave-split"
                  onClick={() => (wide ? resize() : closeRide())}
                >
                  End comparison <X size={14} />
                </button>
              )}
            </div>
          </div>
          <span className="film-note">
            {paired
              ? 'One route tested on both schedules. Timings are illustrative.'
              : live
                ? archive
                  ? 'Hypothetical ride at this archive time. No actual journey is recorded.'
                  : 'Hypothetical ride using the outage list. Train timing is paused.'
                : pos.blocked
                  ? 'This test stops at the barrier. Change a job or try the other exit.'
                  : 'Illustrative timing · Both lifts must be clear.'}
          </span>
        </div>
      ) : (
        <>
          <div className="station-tools">
            <div className="tool-group">
              <button
                className="tool"
                onClick={switchMap}
                title={diagram ? 'Try 3D station' : 'Use 2D diagram'}
                aria-label={diagram ? 'Switch to 3D' : 'Switch to 2D'}
              >
                {diagram ? <Box size={16} /> : <Layers size={16} />}
                {diagram ? '3D' : '2D'}
              </button>
              {!diagram && (
                <button
                  className="tool pause"
                  onClick={() => setAmbient(!ambient)}
                  aria-label={ambient ? 'Pause city motion' : 'Play city motion'}
                  title={ambient ? 'Pause motion' : 'Play motion'}
                >
                  {ambient ? <Pause size={15} /> : <Play size={15} />}
                </button>
              )}
            </div>
            {!diagram ? (
              <div role="group" aria-label="Camera level" className="levels">
                {views.map(([v, text]) => (
                  <button
                    type="button"
                    key={v}
                    aria-pressed={level === v}
                    onClick={() => {
                      aim(origin)
                      setLevel(v)
                    }}
                  >
                    {text}
                  </button>
                ))}
              </div>
            ) : (
              <span className="map-text">
                {renderer === 'fallback' ? '2D · WebGL unavailable' : 'Station diagram'}
              </span>
            )}
            {onFailure ? (
              <button
                className="tool fail"
                onClick={() => {
                  setBreakMode(!breakMode)
                  resetView()
                }}
                aria-pressed={breakMode}
                title="Simulate a full-night outage"
                aria-label="Fail a lift"
              >
                <Zap size={15} />
                <span>{breakMode ? 'Cancel' : 'Fail a lift'}</span>
              </button>
            ) : switchPlan ? (
              <button
                type="button"
                className="tool fail switch-plan"
                aria-label={schedule === comparison?.original ? 'See proposal' : 'See original'}
                title={schedule === comparison?.original ? 'See proposal' : 'See original'}
                onClick={() => {
                  resetView()
                  switchPlan()
                }}
              >
                <RotateCcw size={15} />
                <span>{schedule === comparison?.original ? 'See proposal' : 'See original'}</span>
              </button>
            ) : (
              <span className="map-text">{operation ? 'L exits only' : 'Model'}</span>
            )}
          </div>
          <div className="board-status" role="status">
            <div
              className={'chain-data' + (scene.unknown ? ' uncertain' : hasClear ? ' clear' : ' broken')}
            >
              <span className="count">
                {scene.unknown ? '–' : scene.clear.length}
                <span>/2</span>
              </span>
              <div>
                <b>{status}</b>
                <span className="status-text">{pathText}</span>
              </div>
            </div>
            <div className={'ride-buttons' + (comparison ? ' has-pair' : '')}>
              <button type="button" className="watch" disabled={scene.unknown} onClick={() => start()}>
                <Accessibility size={19} />
                <span>Follow a rider</span>
                {!comparison && <Play size={12} fill="currentColor" />}
              </button>
              {comparison && (
                <button
                  type="button"
                  className="watch compare-rides"
                  onClick={() => start(undefined, true)}
                >
                  <Columns2 size={17} />
                  Compare rides
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  )
  return wide ? (
    <Overlay title={paired ? 'Same trip, two schedules' : 'Station cross-section'} close={resize} wide>
      {stage}
    </Overlay>
  ) : (
    stage
  )
}
