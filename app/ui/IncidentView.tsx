import {
  useEffect,
  useRef,
  useState,
  useLayoutEffect,
  type PointerEvent,
  type KeyboardEvent,
} from 'react'
import { Focus, Minus, Plus, TrainFront, Box, ArrowLeftRight, MapPin, ArrowRight } from 'lucide-react'
import type { Incident, IncidentCamera } from '../../src/incident'
import { clamp } from '../../src/corridor'
import type { buildArchive, Angle } from '../scene/archive'

const origin = { yaw: 0, pitch: 0, zoom: 1 }
type Props = {
  minutes: number
  value: Incident
  view: IncidentCamera
  select: (camera: IncidentCamera) => void
}
function Diagram({ value, select }: Props) {
  const times = value.kind === 'times'
  return (
    <div className="incident-diagram" aria-label="Station diagram">
      <div className="incident-pair">
        {value.lifts.map((l, i) => (
          <button
            type="button"
            data-out={l.listed}
            key={l.id}
            onClick={() => select(i ? 'right' : 'left')}
          >
            <MapPin size={19} />
            <b>{l.id}</b>
            <small>{l.near}</small>
            <span>{l.listed ? 'Reported out' : 'No listing'}</span>
          </button>
        ))}
        <ArrowLeftRight size={22} aria-label="Named alternatives" />
      </div>
      <div>{times ? 'Street to mezzanine' : 'Mezzanine to platforms'}</div>
      <div className="incident-line">
        <TrainFront size={19} />
        {times ? '7 · Times Sq–42 St' : 'A · 181 St'}
      </div>
    </div>
  )
}
export function IncidentView(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const settings = useRef(props)
  const dragging = useRef<{ id: number; x: number; y: number; start: Angle } | null>(null)
  const angle = useRef(origin)
  const draw = useRef<() => void>(null)
  const [engine, setEngine] = useState<'loading' | 'webgl' | 'diagram'>('loading')
  const { value, view, select } = props
  useLayoutEffect(() => {
    if (settings.current.view !== props.view) angle.current = origin
    settings.current = props
    draw.current?.()
  }, [props])
  useEffect(() => {
    const el = canvas.current!
    let model: ReturnType<typeof buildArchive> | undefined
    let frame = 0,
      active = true,
      rendered = false
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    function refresh() {
      if (active && model && !frame && !document.hidden) frame = requestAnimationFrame(paint)
    }
    function loss(e?: Event) {
      e?.preventDefault()
      if (!active) return
      active = false
      cancelAnimationFrame(frame)
      model?.dispose()
      model = undefined
      setEngine('diagram')
    }
    function paint(now: number) {
      frame = 0
      if (!active || !model || document.hidden || !el.clientHeight || !el.clientWidth) return
      const { value, view } = settings.current
      try {
        const more = model.draw(
          el.clientWidth,
          el.clientHeight,
          value,
          view,
          angle.current,
          motion.matches,
          now
        )
        if (!rendered) {
          rendered = true
          setEngine('webgl')
        }
        if (more) refresh()
      } catch {
        loss()
      }
    }
    draw.current = refresh
    const size = new ResizeObserver(refresh)
    size.observe(el)
    el.addEventListener('webglcontextlost', loss)
    document.addEventListener('visibilitychange', refresh)
    motion.addEventListener('change', refresh)
    void (async () => {
      try {
        const ctx = el.getContext('webgl2', { antialias: true, alpha: true })
        if (!ctx) {
          loss()
          return
        }
        const code = await import('../scene/archive')
        if (!active) return
        model = code.buildArchive(el, ctx, value.kind)
        refresh()
      } catch {
        loss()
      }
    })()
    return () => {
      active = false
      draw.current = null
      cancelAnimationFrame(frame)
      size.disconnect()
      el.removeEventListener('webglcontextlost', loss)
      document.removeEventListener('visibilitychange', refresh)
      motion.removeEventListener('change', refresh)
      model?.dispose()
    }
  }, [value.kind])
  function change(next: Angle) {
    angle.current = {
      pitch: clamp(next.pitch, -0.283, 0.514),
      yaw: clamp(next.yaw, -1.33, 1.33),
      zoom: clamp(next.zoom, 0.73, 2.14),
    }
    draw.current?.()
  }
  function choose(mode: IncidentCamera) {
    change(origin)
    select(mode)
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (e.button !== 0 || dragging.current) return
    dragging.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: angle.current }
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const d = dragging.current
    if (!d || d.id !== e.pointerId) return
    change({
      ...d.start,
      yaw: d.start.yaw - (e.clientX - d.x) / Math.max(227, e.currentTarget.clientWidth * 0.47),
      pitch: d.start.pitch + (e.clientY - d.y) / Math.max(256, e.currentTarget.clientHeight * 0.87),
    })
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    if (dragging.current?.id === e.pointerId) dragging.current = null
  }
  const zoom = (k: number) => change({ ...angle.current, zoom: angle.current.zoom * k })
  function key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const a = angle.current
    if (e.key === 'Home') choose('station')
    else if (e.key === '+' || e.key === '=') zoom(1.18)
    else if (e.key === '-') zoom(1 / 1.18)
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
      change({ ...a, yaw: a.yaw + (e.key === 'ArrowLeft' ? 0.092 : -0.092) })
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp')
      change({ ...a, pitch: a.pitch + (e.key === 'ArrowDown' ? -0.062 : 0.062) })
    else return
    e.preventDefault()
  }
  return (
    <section className="incident" data-illustration={engine} aria-label="Historical elevator comparison">
      <div className="incident-toolbar" role="group" aria-label="Station cameras">
        <button type="button" aria-pressed={view === 'station'} onClick={() => choose('station')}>
          <Box size={16} />
          Station
        </button>
        {value.lifts.map((l, i) => {
          const id = i ? 'right' : 'left'
          return (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => choose(id)}
              data-out={l.listed}
              aria-label={l.id + (l.listed ? ' reported out' : ' no active listing')}
            >
              <i />
              {l.id}
            </button>
          )
        })}
        <button type="button" aria-pressed={view === 'train'} onClick={() => choose('train')}>
          <TrainFront size={16} />
          {value.route} train
        </button>
      </div>
      <div className="incident-stage">
        <canvas
          ref={canvas}
          tabIndex={engine === 'webgl' ? 0 : -1}
          aria-hidden={engine !== 'webgl'}
          aria-label="Schematic station. Drag or use arrows to rotate, plus and minus to zoom. Home resets the view."
          onPointerDown={start}
          onPointerMove={move}
          onPointerCancel={finish}
          onPointerUp={finish}
          onLostPointerCapture={finish}
          onKeyDown={key}
          onDoubleClick={() => choose('station')}
        />
        {engine === 'loading' && <div role="status">Preparing station…</div>}
        {engine === 'diagram' && <Diagram {...props} />}
        {engine === 'webgl' && (
          <div className="incident-tools">
            <button aria-label="Zoom in" onClick={() => zoom(1.18)}>
              <Plus size={16} />
            </button>
            <button aria-label="Reset camera" onClick={() => choose('station')}>
              <Focus size={16} />
            </button>
            <button aria-label="Zoom out" onClick={() => zoom(1 / 1.18)}>
              <Minus size={16} />
            </button>
          </div>
        )}
      </div>
      <div className="incident-legend">
        <span>
          <i /> Listed out
        </span>
        <span>
          <i /> No listing
        </span>
        <span>{engine === 'diagram' ? '2D station diagram' : 'Illustrative layout and trains'}</span>
        <span className="incident-overlap">{props.minutes} min overlap</span>
        {value.kind === 'times' && (
          <a href="#city/times-square">
            Street view <ArrowRight size={14} />
          </a>
        )}
      </div>
    </section>
  )
}
