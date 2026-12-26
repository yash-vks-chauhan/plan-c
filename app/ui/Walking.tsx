import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Move3d,
} from 'lucide-react'
import { clamp, type Point } from '../../src/corridor'
import { districts, distance, nearestRoad, type Atlas } from '../../src/district'
import { moveEye, streetStart, type Eye, type Site } from '../../src/explore'

const codes = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyQ',
  'KeyE',
  'ArrowUp',
  'ArrowDown',
  'ArrowRight',
  'ArrowLeft',
  'ShiftLeft',
  'ShiftRight',
]
export function useWalk(site: Site | null, atlas: Atlas | null) {
  const [eye, setEye] = useState<Eye>()
  const keys = useRef(new Set<string>())
  const raf = useRef(0)
  function home() {
    if (!site || !atlas) return
    setEye(streetStart(districts[site.index].gates[site.gate], atlas))
  }
  function stop() {
    keys.current.clear()
    cancelAnimationFrame(raf.current)
    raf.current = 0
  }
  function look(base: Eye, dx: number, dy: number) {
    setEye({ ...base, yaw: base.yaw - dx, pitch: clamp(base.pitch + dy, -1.31, 1.09) })
  }
  function input(code: string, on: boolean) {
    const held = keys.current
    if (!on) {
      held.delete(code)
      return
    }
    if (!atlas || !site) return
    const reset = !held.size
    held.add(code)
    if (!reset) return
    let at = performance.now() - 48
    const apply = (ms: number) => {
      const dt = clamp((ms - at) * 0.001, 0, 0.071)
      at = ms
      if (!held.size || document.hidden) {
        stop()
        return
      }
      const press = (code: string) => (held.has(code) ? 1 : 0)
      const speed = press('ShiftLeft') || press('ShiftRight') ? 2.6 : 1
      const forward = press('KeyW') + press('ArrowUp') - press('ArrowDown') - press('KeyS')
      const side = press('KeyD') - press('KeyA')
      const lift = press('KeyE') - press('KeyQ')
      const yaw = press('ArrowRight') - press('ArrowLeft')
      setEye((q) => {
        if (!q) return q
        const motion = dt * speed * Math.min(33, 6.12 + q.height * 0.49)
        const next = moveEye(q, atlas, motion * forward, motion * side, dt * speed * lift * 16)
        return { ...next, yaw: q.yaw + dt * yaw * 1.48 }
      })
      raf.current = requestAnimationFrame(apply)
    }
    cancelAnimationFrame(raf.current)
    apply(performance.now())
  }
  function key(e: React.KeyboardEvent, down: boolean) {
    if (!site || !atlas) return
    if (e.code === 'Home') {
      e.preventDefault()
      if (down) home()
    }
    if (!codes.includes(e.code)) return
    e.preventDefault()
    input(e.code, down)
  }
  useLayoutEffect(() => {
    stop()
    if (!site || !atlas) {
      setEye(undefined)
      return
    }
    home()
    const up = (e: KeyboardEvent) => input(e.code, false)
    document.addEventListener('keyup', up)
    window.addEventListener('blur', stop)
    return () => {
      stop()
      window.removeEventListener('blur', stop)
      document.removeEventListener('keyup', up)
    }
  }, [atlas, site])
  return { eye: site ? eye : undefined, home, stop, input, key, look }
}
export function Walking({
  atlas,
  eye,
  site,
  control,
}: {
  atlas: Atlas
  eye: Eye
  site: Site
  control: ReturnType<typeof useWalk>
}) {
  const station = districts[site.index]
  const gate = station.gates[site.gate]
  const x = eye.x * 500,
    z = eye.z * 500
  const streets = atlas.around(x, z, 150).flatMap((c) => c.roads)
  const name = nearestRoad(streets, x, z)?.road.name
  const dx = gate.x * 500 - x,
    dz = gate.z * 500 - z
  const bearing = Math.atan2(dz, dx) - eye.yaw
  const label = distance(eye, gate)
  const moves = [
    ['KeyW', 'Move forward', ArrowUp],
    ['KeyS', 'Move back', ArrowDown],
    ['ArrowLeft', 'Turn left', ArrowLeft],
    ['ArrowRight', 'Turn right', ArrowRight],
    ['KeyE', 'Fly up', ChevronUp],
    ['KeyQ', 'Fly down', ChevronDown],
  ] as const
  function down(e: PointerEvent<HTMLButtonElement>, code: string) {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    control.input(code, true)
  }
  return (
    <>
      <div className="walk-hud">
        <span>
          <Move3d size={16} /> {name ?? station.name}
        </span>
        <small>
          Drag to look · <span>WASD to move · Q/E to fly · </span>
          {Math.round(eye.height)} m up
        </small>
        <small className="traffic-label">Traffic simulated</small>
      </div>
      <div className="on-foot">
        <button
          className="radar"
          type="button"
          onClick={control.home}
          aria-label="Return to the entrance"
          title="Return to entrance"
        >
          <svg viewBox="-85 -85 170 170" aria-hidden>
            {streets.map((s, i) => (
              <polyline
                key={i}
                stroke="#556578"
                strokeWidth={clamp(s.width * 0.63, 2.5, 7)}
                fill="none"
                points={poly(s.points, { x, z })}
              />
            ))}
            {station.gates.map((g) => (
              <circle
                key={g.number}
                cx={g.x * 500 - x}
                cy={g.z * 500 - z}
                r={g === gate ? 5 : 3.3}
                stroke="#131e2c"
                strokeWidth={1.5}
                fill={g === gate ? '#ffd05d' : '#75ffde'}
              />
            ))}
            <g transform={`rotate(${(eye.yaw * 180) / Math.PI})`}>
              <path d="M0 0 56 -41 A69 69 0 0 1 56 41Z" fill="#b9f8ff" opacity=".19" />
              <path d="M12 0 -8 9 -4 0 -8 -9Z" fill="white" stroke="#1d3046" strokeWidth="1.5" />
            </g>
          </svg>
          <b>N</b>
        </button>
        <div className="gate-bearing">
          <ArrowUp style={{ transform: `rotate(${bearing}rad)` }} size={14} />
          {Math.round(label)} m
        </div>
      </div>
      <div className="walk-pad" role="group" aria-label="Street navigation">
        {moves.map(([code, title, Icon]) => (
          <button
            key={code}
            data-walk={code}
            title={title}
            aria-label={title}
            onPointerDown={(e) => down(e, code)}
            onPointerUp={() => control.input(code, false)}
            onLostPointerCapture={() => control.input(code, false)}
            onPointerCancel={() => control.input(code, false)}
            onClick={(e) => {
              if (e.detail === 0) {
                control.input(code, true)
                window.setTimeout(() => control.input(code, false), 225)
              }
            }}
            type="button"
          >
            <Icon size={17} />
            {(code === 'KeyE' || code === 'KeyQ') && <span>{code === 'KeyE' ? 'Up' : 'Down'}</span>}
          </button>
        ))}
        <button
          aria-label="Center on entrance"
          title="Center on entrance"
          type="button"
          onClick={control.home}
        >
          <Crosshair size={16} />
        </button>
      </div>
    </>
  )
}
function poly(p: Int16Array, center: Point) {
  let s = ''
  for (let i = 0; i < p.length; i += 2)
    s += (p[i] * 0.5 - center.x).toFixed(1) + ',' + (p[i + 1] * 0.5 - center.z).toFixed(1) + ' '
  return s
}
