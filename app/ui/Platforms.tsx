import {
  useLayoutEffect,
  useState,
  useEffect,
  useRef,
  useEffectEvent,
  type KeyboardEvent,
  type PointerEvent,
  type CSSProperties,
} from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Footprints,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Sun,
  Moon,
  Pause,
  Play,
  RotateCcw,
  TrainFront,
  Video,
} from 'lucide-react'
import {
  centered,
  cycleSeconds,
  phase,
  platformMotion,
  platformDesign,
  loopTime,
  type CameraMode,
} from '../../src/platform'
import { districts, type District } from '../../src/district'
import { clamp } from '../../src/corridor'
import { type Site, type Visit } from '../../src/explore'
import type { StationCall } from '../../src/arrivals'
import { fmtTime } from '../../src/engine'
import { Overlay } from './common'
import type { buildPlatform, PlatformFrame } from '../scene/platforms'

type Props = {
  site: Site
  day: boolean
  setDay: (day: boolean) => void
  visit: Visit
  estimates: (StationCall | undefined)[]
}
type Mode = 'pending' | 'webgl' | 'plan'
const cameras: { id: CameraMode; name: string }[] = [
  { id: 'wide', name: 'Wide' },
  { id: 'platform', name: 'Platform' },
  { id: 'trackside', name: 'Trackside' },
]
export function StationSelect({ station, pick }: { station: number; pick: (i: number) => void }) {
  const district = districts[station]
  return (
    <div className="line-controls neighborhood-switch">
      <button
        type="button"
        aria-label="Previous station"
        disabled={station === 0}
        onClick={() => pick(station - 1)}
      >
        <ChevronLeft size={18} />
      </button>
      <label>
        <Crosshair size={16} />
        <select
          aria-label="Select L stop"
          value={station}
          onChange={(e) => pick(Number(e.target.value))}
        >
          {districts.map((s) => (
            <option value={s.index} key={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        aria-label="Next station"
        disabled={station === 23}
        onClick={() => pick(station + 1)}
      >
        <ChevronRight size={18} />
      </button>
      <span>
        {district.area} · {district.borough}
      </span>
      <b>{String(station + 1).padStart(2, '0')} / 24</b>
    </div>
  )
}
function Plan({ st, seconds, west }: { st: District; seconds: number; west: boolean }) {
  const d = platformDesign(st),
    motion = platformMotion(st, seconds, west)
  const y = d.paired ? 167 : 104
  const platform = (v: number) => (
    <g transform={`translate(0 ${v})`}>
      <rect width="670" height="64" rx="5" fill="#bbc6cb" />
      <rect width="670" height="6" fill="#fec143" />
      <rect y="56" width="670" height="6" fill={d.island ? '#fec143' : st.accent} />
      <rect x="192" y="15" width="286" height="34" fill="#0b1421" rx="4" />
      <text x="335" y="38" fontSize="20" fontWeight="650" fill="#fafbfd" textAnchor="middle">
        {st.name}
      </text>
      {[34, 67, 133, 178, 543, 578, 596, 635].map((x, i) => (
        <circle key={x} cx={x} cy={i % 2 ? 19 : 38} r="6" fill={i % 3 === 2 ? d.trim : '#34495e'} />
      ))}
    </g>
  )
  const track = (v: number) => (
    <g transform={`translate(0 ${v})`}>
      {Array.from({ length: 47 }, (_, n) => (
        <rect key={n} fill="#4f5863" x={n * 14.3} y="2" height="37" width="7" />
      ))}
      <path d="M0 9H670M0 31H670" stroke="#829198" strokeWidth="4" />
    </g>
  )
  return (
    <svg
      className="plan-render"
      viewBox="0 0 670 280"
      role="img"
      aria-label={d.st.name + ' · schematic view'}
    >
      {platform(y)}
      {d.paired && platform(11)}
      {track(y - 43)}
      {d.paired && track(y - 87)}
      {d.island && track(y + 66)}
      {motion && (
        <g transform={`translate(${motion.x * 16 + 96} ${y - 43})`}>
          {[0, 242].map((i) => (
            <g key={i} transform={`translate(${i} 0)`}>
              <rect y="1" width="235" height="39" fill="#dce5ed" rx="7" stroke="#274863" />
              <rect x="6" y="8" width="223" height="22" rx="3" fill="#36495b" />
              {[44, 117, 191].map((u) => (
                <g key={u}>
                  <rect x={u - 13} y="6" width="26" height="34" fill="#17202d" />
                  {[-1, 1].map((k) => (
                    <rect
                      key={k}
                      x={u - 6 + k * (6.5 + motion.opened * 12)}
                      y="6"
                      width="12"
                      height="34"
                      fill="#bbc3cb"
                    />
                  ))}
                </g>
              ))}
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}
function useModel(st: District, settings: Omit<PlatformFrame, 'clock'>, play: boolean, wide: boolean) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const clock = useRef(7.5)
  const [time, publish] = useState(clock.current)
  const [mode, ready] = useState<Mode>('pending')
  const paint = useRef<() => void>(null)
  const config = useRef({ ...settings, play })
  useLayoutEffect(() => {
    config.current = { ...settings, play }
    paint.current?.()
  }, [settings.camera, settings.day, settings.offset, settings.west, settings.reduced, play])
  function seek(t: number) {
    clock.current = t
    publish(t)
    paint.current?.()
  }
  useEffect(() => {
    const view = canvas.current!
    let model: ReturnType<typeof buildPlatform> | undefined
    let active = true,
      visible = true,
      raf = 0,
      prev = 0,
      published = -1,
      drawn = false,
      flat = false
    ready('pending')
    const wake = () => {
      if (!raf && active && visible && !document.hidden && (flat || model))
        raf = requestAnimationFrame(draw)
    }
    const fallback = (e?: Event) => {
      e?.preventDefault()
      if (!active) return
      flat = true
      ready('plan')
      wake()
    }
    const draw = (t: number) => {
      raf = 0
      if (!active || !visible || document.hidden) return
      const w = view.clientWidth,
        h = view.clientHeight
      if (!w || !h) return
      const opt = config.current
      if (prev && opt.play) clock.current += Math.min(0.104, (t - prev) * 0.001)
      prev = t
      let cameraMoving = false
      if (model && !flat) {
        try {
          cameraMoving = model.draw(w, h, { ...opt, clock: clock.current }, t)
          if (!drawn) {
            ready('webgl')
            drawn = true
          }
        } catch {
          fallback()
        }
      }
      if (t - published > (flat ? 40 : 91)) {
        published = t
        publish(clock.current)
      }
      if (opt.play || cameraMoving) wake()
    }
    const restart = () => {
      prev = 0
      wake()
    }
    paint.current = restart
    const resize = new ResizeObserver(restart)
    resize.observe(view)
    const watcher = new IntersectionObserver((entries) => {
      visible = !!entries.at(-1)?.isIntersecting
      restart()
    })
    watcher.observe(view)
    document.addEventListener('visibilitychange', restart)
    view.addEventListener('webglcontextlost', fallback)
    void (async () => {
      try {
        const gl = view.getContext('webgl2', { antialias: true, alpha: true })
        if (!gl) return fallback()
        const { buildPlatform } = await import('../scene/platforms')
        if (!active) return
        model = buildPlatform(view, gl, st)
        wake()
      } catch {
        fallback()
      }
    })()
    return () => {
      active = false
      paint.current = null
      cancelAnimationFrame(raf)
      resize.disconnect()
      watcher.disconnect()
      view.removeEventListener('webglcontextlost', fallback)
      document.removeEventListener('visibilitychange', restart)
      model?.dispose()
    }
  }, [st, wide])
  return { time, mode, seek, canvas }
}
export function Platforms({ site, visit, day, setDay, estimates }: Props) {
  const { index } = site
  const st = districts[index]
  const [camera, setCamera] = useState<CameraMode>('wide')
  const [offset, set] = useState(centered)
  const [wide, expand] = useState(false)
  const [reduced, reduce] = useState(true)
  const [play, resume] = useState(false)
  const [take, preview] = useState<StationCall | null>(null)
  const west = take ? take.stop.endsWith('N') : index !== 23
  const { time, mode, seek, canvas } = useModel(st, { camera, offset, day, reduced, west }, play, wide)
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef({ x: 0, y: 0, id: -1, offset })
  const next = estimates
    .filter((q): q is StationCall => !!q && q.type === 'arrival')
    .sort((a, b) => a.at - b.at)[0]
  const hasPreview = !!next && index !== 0 && index !== 23
  const pick = (i: number) => {
    if (i === 1) expand(false)
    visit({ index: i, space: 'platform', gate: 0 })
  }
  const go = (space: 'district' | 'street') => {
    expand(false)
    visit({ index, space, gate: 0 })
  }
  const sceneChange = useEffectEvent(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    preview(null)
    seek(still ? 7.5 : 1.08)
    set(centered)
    resume(!still)
    reduce(still)
  })
  useLayoutEffect(() => {
    sceneChange()
  }, [index])
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    function update() {
      reduce(media.matches)
      if (media.matches) resume(false)
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (take && time > cycleSeconds - 0.33) preview(null)
  }, [time, take])
  function zoom(r: number) {
    set((o) => ({ ...o, zoom: clamp(o.zoom * r, 0.72, 1.87) }))
  }
  useEffect(() => {
    const el = frame.current!
    const wheel = (e: WheelEvent) => {
      if (!wide && !e.ctrlKey && document.activeElement !== el) return
      e.preventDefault()
      zoom(Math.exp(clamp(-e.deltaY * 0.002, -0.55, 0.55)))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [wide])
  function start(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as Element).closest('button') || mode !== 'webgl') return
    e.currentTarget.focus({ preventScroll: true })
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, offset }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const a = drag.current
    if (a.id !== e.pointerId || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const { clientWidth: w, clientHeight: h } = e.currentTarget
    set({
      ...offset,
      yaw: clamp(a.offset.yaw - (e.clientX - a.x) / Math.max(156, w * 0.36), -2.5, 1.79),
      pitch: clamp(a.offset.pitch + (e.clientY - a.y) / Math.max(180, h * 0.72), -0.38, 1.25),
    })
  }
  function keys(e: KeyboardEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return
    const k = e.key
    if (!['ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown', '+', '=', '-', ' ', 'Home'].includes(k))
      return
    e.preventDefault()
    if (k === 'Home') set(centered)
    else if (k === ' ') resume(!play)
    else if (k === '=' || k === '+' || k === '-') zoom(k === '-' ? 0.81 : 1.25)
    else
      set({
        ...offset,
        yaw: clamp(
          offset.yaw + (k === 'ArrowRight' ? 0.128 : k === 'ArrowLeft' ? -0.128 : 0),
          -2.5,
          1.79
        ),
        pitch: clamp(
          offset.pitch + (k === 'ArrowUp' ? 0.092 : k === 'ArrowDown' ? -0.092 : 0),
          -0.38,
          1.25
        ),
      })
  }
  function switchTo(id: CameraMode) {
    set(centered)
    setCamera(id)
  }
  const stage = (
    <section
      className={'immersive-stage platform-stage' + (wide ? ' expanded' : '')}
      style={{ '--local': st.accent } as CSSProperties}
      aria-label={st.name + ' platform model'}
      data-renderer={mode}
    >
      <header className="station-top">
        <button type="button" className="back-line" onClick={() => go('district')}>
          <ArrowLeft size={16} />
          Map
        </button>
        <div className="stage-actions">
          <button type="button" className="tool enter blocks-action" onClick={() => go('street')}>
            <Footprints size={16} />
            Street
          </button>
          {st.type !== 'Subway' && (
            <button
              type="button"
              className="round-control"
              aria-label={day ? 'Switch to night' : 'Switch to daylight'}
              onClick={() => setDay(!day)}
            >
              {day ? <Moon size={17} /> : <Sun size={17} />}
            </button>
          )}
          <button
            className="round-control"
            aria-label={wide ? 'Collapse platform' : 'Expand platform'}
            onClick={() => expand(!wide)}
          >
            {wide ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </header>
      <div
        ref={frame}
        className={'platform-image' + (day && st.type !== 'Subway' ? ' sunlit' : '')}
        tabIndex={0}
        onKeyDown={keys}
        onPointerDown={start}
        onPointerMove={move}
        role="group"
        aria-label="Station model. Drag or use arrow keys to rotate. Plus or minus to zoom. Home centers the view. Space pauses the train."
      >
        <canvas ref={canvas} aria-hidden />
        {mode === 'plan' && <Plan st={st} seconds={time} west={west} />}
        <div key={st.id} className="stop-slate">
          <span className="local-line">L</span>
          <div>
            <b>{st.name}</b>
            <small>
              {mode === 'plan' ? '2D plan' : 'Illustration'} ·{' '}
              {st.type === 'Subway' ? 'Underground' : st.type} · {st.platform}
            </small>
          </div>
        </div>
        {mode === 'pending' && (
          <div className="platform-placeholder" role="status">
            Building platform…
          </div>
        )}
        {mode === 'webgl' && (
          <>
            <div className="lens-tools">
              <button type="button" aria-label="Zoom into platform" onClick={() => zoom(1.21)}>
                <Plus size={18} />
              </button>
              <button type="button" aria-label="Center platform" onClick={() => set(centered)}>
                <Crosshair size={17} />
              </button>
              <button type="button" aria-label="Zoom out of platform" onClick={() => zoom(0.825)}>
                <Minus size={18} />
              </button>
            </div>
            <div className="camera-picks" role="group" aria-label="Camera views">
              {cameras.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  aria-pressed={camera === q.id}
                  onClick={() => switchTo(q.id)}
                >
                  {q.id === camera && <Video size={14} />}
                  {q.name}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="track-strip">
        <button
          type="button"
          className="ride-start"
          aria-label={play ? 'Pause station train' : 'Play station train'}
          onClick={() => resume(!play)}
        >
          {play ? <Pause size={16} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
        </button>
        <div className="train-action">
          <b>{phase(time)}</b>
          <small>{take ? 'Preview · ' + fmtTime(take.at) + ' ET' : 'Illustrative loop'}</small>
        </div>
        <input
          aria-label="Station train position"
          value={loopTime(time)}
          min={0}
          max={19.99}
          step={0.01}
          type="range"
          onChange={(e) => {
            resume(false)
            seek(Number(e.target.value))
          }}
        />
        <button
          type="button"
          className="round-control"
          aria-label="Replay station arrival"
          onClick={() => {
            preview(null)
            seek(0)
            resume(true)
          }}
        >
          <RotateCcw size={15} />
        </button>
        {hasPreview && (
          <button
            type="button"
            className="call-preview"
            onClick={() => {
              preview(next)
              seek(0.4)
              resume(true)
            }}
          >
            <TrainFront size={15} />
            <span>Preview </span>
            {fmtTime(next.at)} ET
          </button>
        )}
      </div>
      <StationSelect station={index} pick={pick} />
    </section>
  )
  return wide ? (
    <Overlay title={st.name + ' platform'} close={() => expand(false)} wide>
      {stage}
    </Overlay>
  ) : (
    stage
  )
}
