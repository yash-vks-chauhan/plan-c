import {
  ArrowRight,
  ArrowLeftRight,
  Check,
  CirclePause,
  Map,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { type CSSProperties } from 'react'
import { maps } from '../../src/map-files'
import type { Side } from '../../src/ride'

export type Premiere = { auto: boolean; enter: () => void; city: () => void }
type Controls = {
  playing: boolean
  duration: number
  time: number
  side: Side
  step: string
  auto: boolean
  speed: number
  play: () => void
  seek: (t: number) => void
  change: () => void
  rate: () => void
  hold: () => void
  enter: () => void
}
function clock(n: number) {
  return '0:' + String(Math.floor(n)).padStart(2, '0')
}
export function TitleBar({
  city,
  audio,
  onSound,
  muted,
}: {
  city: () => void
  audio: boolean
  onSound?: () => void
  muted: boolean
}) {
  const sound = muted
    ? 'Station sound unavailable'
    : audio
      ? 'Mute station sound'
      : 'Enable station sound'
  return (
    <header className="title-bar">
      <div className="film-brand">
        <img alt="" width="32" height="32" src="/mark.svg" />
        Plan C
      </div>
      <div className="film-station">
        <span>L</span>14 St / 6 Av <i /> <small>New York</small>
      </div>
      <div className="film-options">
        <button
          className="open-nyc"
          type="button"
          aria-label="Explore NYC"
          onPointerEnter={maps.prepare}
          onFocus={maps.prepare}
          onClick={city}
        >
          <Map size={16} />
          <span>Explore NYC</span>
        </button>
        {onSound && (
          <button
            type="button"
            className="film-sound"
            disabled={muted}
            onClick={onSound}
            aria-label={sound}
            title={sound}
            aria-pressed={audio}
          >
            {audio ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        )}
      </div>
    </header>
  )
}
export function OpeningDesk({
  playing,
  duration,
  time,
  side,
  step,
  auto,
  speed,
  play,
  seek,
  change,
  rate,
  hold,
  enter,
}: Controls) {
  const end = time >= duration
  const holdAtEnd = end && auto
  const title =
    side === -1
      ? 'The east exit stays blocked.'
      : time < 4.05
        ? 'One rider. Two schedules.'
        : time < 12.47
          ? 'One elevator makes the difference.'
          : time < 17.12
            ? 'A second lift is still needed.'
            : 'The rider reaches 14 St.'
  const caption =
    side === -1
      ? 'Moving EL610 opens the west route. The east route still needs EL609.'
      : time < 4.05
        ? 'Two platform elevators close on Jan 5. What if we move one job to Jan 6?'
        : time < 12.47
          ? 'Moving EL610 to Jan 6 lets the rider leave the platform on Jan 5.'
          : time < 17.12
            ? 'EL610 gets the rider upstairs. EL612 completes the trip to street level.'
            : 'One change keeps an exit open on both nights. Now try your own plan.'
  const other = side === 1 ? 'east' : 'west'
  return (
    <div className="opening-desk">
      <div className="opening-timing">
        <button
          type="button"
          className="film-play"
          aria-label={playing ? 'Pause ride' : end ? 'Replay ride' : 'Play ride'}
          onClick={play}
        >
          {playing ? (
            <Pause size={16} fill="currentColor" />
          ) : end ? (
            <RotateCcw size={17} />
          ) : (
            <Play size={16} fill="currentColor" />
          )}
        </button>
        <time>
          {clock(time)} <i>/</i> {clock(duration)}
        </time>
        <div className="scrub" style={{ '--pct': (100 * time) / duration + '%' } as CSSProperties}>
          <input
            type="range"
            value={time}
            step={0.05}
            min={0}
            max={duration}
            aria-label="Ride position"
            aria-valuetext={step + ' at ' + clock(time)}
            onChange={(e) => seek(+e.currentTarget.value)}
          />
          {[4.05, 8.46, 12.47, 17.12]
            .filter((t) => t < duration)
            .map((t) => (
              <i key={t} style={{ left: (100 * t) / duration + '%' }} />
            ))}
        </div>
        <button
          type="button"
          className="film-rate"
          aria-label={'Ride speed ' + speed + ' times'}
          onClick={rate}
        >
          {speed}×
        </button>
        {holdAtEnd ? (
          <button type="button" className="film-other" onClick={hold}>
            <CirclePause size={16} />
            Stay here
          </button>
        ) : (
          <button
            type="button"
            className="film-other"
            onClick={change}
            aria-label={'Try ' + other + ' exit'}
          >
            <ArrowLeftRight size={15} />
            <span>Try {other} exit</span>
          </button>
        )}
      </div>
      <div className="opening-story">
        <div key={title} className="opening-caption">
          <h1>{title}</h1>
          <p>{caption}</p>
        </div>
        <button
          type="button"
          className={'opening-enter' + (holdAtEnd ? ' about-to-open' : '')}
          onClick={enter}
        >
          {holdAtEnd ? (
            <>
              Opening dashboard <Check size={19} />
            </>
          ) : (
            <>
              Open dashboard <ArrowRight size={20} />
            </>
          )}
        </button>
      </div>
    </div>
  )
}
