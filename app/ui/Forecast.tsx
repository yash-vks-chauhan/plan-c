import { useEffect, useState } from 'react'
import { FastForward, Pause, Play, RotateCcw, TrainFront } from 'lucide-react'
import { fmtTime } from '../../src/engine'
import { stops, type extent } from '../../src/corridor'
import { carriage, previewRun, type Itinerary, type TravelFrame } from '../../src/journey'

export function useForecast() {
  const [plan, setPlan] = useState<Itinerary | null>(null)
  const [fraction, setFraction] = useState(0)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!plan || !playing) return
    let prev = performance.now(),
      handle = 0
    const tick = (ms: number) => {
      if (document.hidden) {
        prev = ms
      } else if (ms - prev >= 1000 / 45) {
        const elapsed = Math.min(120, ms - prev) / 1000
        setFraction((t) => Math.min(1, t + elapsed / plan.seconds))
        prev = ms
      }
      handle = requestAnimationFrame(tick)
    }
    const sync = () => {
      prev = performance.now()
    }
    document.addEventListener('visibilitychange', sync)
    handle = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(handle)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [playing, plan])
  function start(f: Itinerary | null) {
    setPlan(f)
    setFraction(0)
    setPlaying(!!f)
  }
  const frame = plan ? previewRun(plan, fraction) : undefined
  return {
    plan,
    frame,
    playing,
    start,
    seek(n: number) {
      setPlaying(false)
      setFraction(n)
    },
    toggle() {
      if (fraction === 1) setFraction(0)
      setPlaying(!playing)
    },
  }
}

// No-WebGL equivalent. Every car uses the same arc length as the 3D ride.
export function FlatTrain({ film, frame }: { film: TravelFrame; frame: ReturnType<typeof extent> }) {
  return (
    <g>
      {[4, 3, 2, 1, 0].map((i) => {
        const car = carriage(film, i, 0.222),
          a = frame.toScreen(car.a),
          b = frame.toScreen(car.b)
        return (
          <g key={i}>
            <line x1={a.x} x2={b.x} y1={a.y} y2={b.y} stroke="#081526" strokeWidth="16" />
            <line
              x1={a.x * 0.95 + b.x * 0.05}
              x2={b.x * 0.95 + a.x * 0.05}
              y1={a.y * 0.95 + b.y * 0.05}
              y2={b.y * 0.95 + a.y * 0.05}
              stroke={i === 0 ? '#ffd25a' : '#dae4f4'}
              strokeWidth="11"
            />
            <line
              x1={a.x * 0.8 + b.x * 0.2}
              x2={b.x * 0.8 + a.x * 0.2}
              y1={a.y * 0.8 + b.y * 0.2}
              y2={b.y * 0.8 + a.y * 0.2}
              stroke="#526c85"
              strokeWidth="5"
              strokeDasharray="4 2"
            />
          </g>
        )
      })}
    </g>
  )
}
export function ForecastDeck({
  player,
  enter,
}: {
  player: ReturnType<typeof useForecast>
  enter: () => void
}) {
  const { plan, frame, playing, toggle, seek } = player
  if (!plan || !frame) return null
  const label = (frame.stopped ? 'At ' : 'Next · ') + stops[frame.shown].name
  const t0 = plan.path[0].at,
    duration = plan.eta.at - t0
  return (
    <>
      <div className="ride-controls">
        <button
          type="button"
          className="ride-start"
          onClick={toggle}
          aria-label={playing ? 'Pause trip' : frame.fraction === 1 ? 'Replay trip' : 'Play trip'}
        >
          {playing ? (
            <Pause size={16} fill="currentColor" />
          ) : frame.fraction === 1 ? (
            <RotateCcw size={16} />
          ) : (
            <Play size={16} fill="currentColor" />
          )}
        </button>
        <div className="ride-seek">
          <div aria-hidden="true" className="ride-stops">
            <div style={{ width: frame.fraction * 100 + '%' }} />
            {plan.path.map(({ index, at }) => (
              <i
                key={index}
                className={frame.at >= at ? 'visited' : ''}
                style={{ left: ((at - t0) / duration) * 100 + '%' }}
              />
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={1}
            value={frame.fraction}
            step={0.001}
            aria-label="Trip position"
            aria-valuetext={label + ' at ' + fmtTime(frame.at) + ' New York time'}
            onChange={(e) => seek(Number(e.target.value))}
          />
        </div>
        <span className="forecast-time">{fmtTime(frame.at)} ET</span>
      </div>
      <div className="board-status train-status forecast-status">
        <span className="vehicle-mark">
          <TrainFront size={23} />
        </span>
        <div className="chain-data">
          <div>
            <b>{label}</b>
            <span className="status-text">6 Av ETA · {fmtTime(plan.eta.at)} ET</span>
          </div>
        </div>
        <button className="board-train" type="button" onClick={enter}>
          Enter station <FastForward size={15} />
        </button>
      </div>
    </>
  )
}
