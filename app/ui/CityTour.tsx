import { useEffect, useEffectEvent, useRef, useState, type ReactNode, type RefObject } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Pause,
  Play,
  Film,
  PanelsTopLeft,
  Grid2x2,
  Map,
  Sun,
  Moon,
  Sunset,
  CloudMoon,
  Expand,
  Shrink,
  Plane,
  Radio,
  TrainFront,
  Focus,
  Info,
  X,
  Camera,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  RotateCcw,
  Plus,
  Minus,
  EyeOff,
  Eye,
  Compass,
  Check,
  SkipForward,
  LogOut,
  VolumeX,
  Volume2,
} from 'lucide-react'
import { lights, type LightMode, type Place, type Landmark } from '../../src/places'
import {
  tourLink,
  locate,
  chapters,
  viewpoints,
  trainSection,
  framePath,
  tourSeconds,
  subject,
  nextTrain,
} from '../../src/director'
import { trialOptions, accessTest, livoniaEvidence, type Trial } from '../../src/livonia'
import { sceneTime, clockLabel, serviceLabel } from '../../src/service'
import { citySound, type CitySound } from '../scene/city-sound'
import { CinemaCanvas, type RigControls, type Engine } from './CinemaCanvas'

const tones = { Sunset, Daylight: Sun, 'After dark': Moon, 'Blue hour': CloudMoon }
const pad = (n: number) => String(n).padStart(2, '0')
const moments: Record<Landmark, { line: string; body: string }> = {
  livonia: {
    line: 'L · 3',
    body: 'The 3 crosses above the L. Which elevator could cut off both platforms?',
  },
  'times-square': {
    line: '7',
    body: 'Two elevators named each other as backups. Both were listed out for 85 minutes.',
  },
  'union-square': { line: 'L', body: 'Check which elevators serve this 14th Street transfer.' },
  queens: { line: '7', body: 'The 7 meets the G here. Follow the G connection to the L at Lorimer St.' },
  'empire-state': {
    line: 'L',
    body: 'Follow Sixth Avenue south to the elevator challenge at 14th Street.',
  },
  'brooklyn-bridge': {
    line: 'N · Q',
    body: 'Look across to the Manhattan Bridge for the subway crossing.',
  },
  williamsburg: {
    line: 'J · M · Z',
    body: 'Subway trains use the center tracks. The L crosses the river in a tunnel farther north.',
  },
  chrysler: { line: '7', body: 'Continue west along 42nd Street to the Times Square outage.' },
  flatiron: { line: 'L', body: 'Follow Broadway south to Union Square and the 14th Street transfer.' },
  'gantry-plaza': { line: '7', body: 'Head inland to the elevated tracks at Court Square.' },
  'one-world': {
    line: '',
    body: 'See the other side of a transfer. Compare two plans for the same rider.',
  },
  liberty: {
    line: '',
    body: 'Return from the harbor to see how the L connects Manhattan and Brooklyn.',
  },
}
function action(p: Place, access: boolean) {
  if (p.id === 'livonia' && !access) return { href: '#city/livonia/access', label: 'Test the elevators' }
  if (p.id === 'chrysler') return { href: '#city/times-square', label: 'See Times Square' }
  if (p.id === 'gantry-plaza') return { href: '#city/queens/train', label: 'Follow the 7' }
  if (p.id === 'brooklyn-bridge') return { href: '#city/williamsburg/train', label: 'Follow the J' }
  if (p.id === 'one-world') return { href: '#ride', label: 'Compare rides' }
  if (p.id === 'empire-state') return { href: '#now/L02/platform', label: 'Enter 6 Av' }
  return { href: '#' + p.route, label: p.action }
}
function Sheet({
  label,
  onClose,
  children,
  wide = false,
}: {
  label: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = box.current!
    el.showModal()
    return () => {
      el.close()
    }
  }, [])
  return (
    <dialog
      className={'nyc-sheet' + (wide ? ' is-index' : '')}
      ref={box}
      aria-labelledby="sheet-title"
      onClick={(e) => {
        if (e.target === box.current) onClose()
      }}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="nyc-sheet-body">
        <header>
          <h2 id="sheet-title">{label}</h2>
          <button type="button" onClick={onClose} aria-label="Close panel">
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
function Pad({ control }: { control: RefObject<RigControls | null> }) {
  const items = [
    ['KeyQ', 'Down', ChevronDown],
    ['KeyW', 'Forward', ArrowUp],
    ['KeyE', 'Up', ChevronRight],
    ['KeyA', 'Left', ArrowLeft],
    ['KeyS', 'Back', ArrowDown],
    ['KeyD', 'Right', ArrowRight],
  ] as const
  return (
    <div className="flight-pad">
      <div className="flight-keys">
        {items.map(([code, label, Icon]) => (
          <button
            key={code}
            aria-label={label}
            title={label}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              control.current?.hold(code, true)
            }}
            onPointerCancel={() => control.current?.hold(code, false)}
            onPointerUp={() => control.current?.hold(code, false)}
            onLostPointerCapture={() => control.current?.hold(code, false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                control.current?.hold(code, true)
              }
            }}
            onKeyUp={() => control.current?.hold(code, false)}
            onBlur={() => control.current?.hold(code, false)}
          >
            {code === 'KeyE' ? 'Up' : code === 'KeyQ' ? 'Down' : <Icon size={17} />}
          </button>
        ))}
      </div>
      <div className="flight-zoom">
        <button aria-label="Zoom in" onClick={() => control.current?.zoom(-0.11)}>
          <Plus size={16} />
        </button>
        <button aria-label="Zoom out" onClick={() => control.current?.zoom(0.11)}>
          <Minus size={16} />
        </button>
      </div>
    </div>
  )
}
function InfoPanel({ place, close }: { place: Place; close: () => void }) {
  return (
    <Sheet label={place.name} onClose={close}>
      <div className="nyc-notes">
        <div>
          <h3>{place.street}</h3>
          <p>{place.detail}</p>
        </div>
        <div>
          <h3>About this simulation</h3>
          <p>
            Train motion uses a sample of the MTA weekday timetable between 8 and 9 a.m. in New York.
            Each location starts at a different moment. Speeds between stops, short dwells, streets,
            buildings, platforms and weather are illustrated.
          </p>
          {trainSection(place.id) && (
            <p>
              The Train camera follows one direction. Next train jumps to another trip as it enters view.
              Ride along shows the same trip from inside a car. Drag to look through the windows. The
              camera returns outside when the train leaves this stretch. Repeat hour goes back to the
              first trip in the sample.
            </p>
          )}
          <p>
            Check{' '}
            <a href="https://www.mta.info/elevator-escalator-status" target="_blank" rel="noreferrer">
              MTA service status <ArrowUpRight size={13} />
            </a>{' '}
            before travel. For recent stop reports and elevator listings, use{' '}
            <a href="#now">Live station</a>.
          </p>
        </div>
        {place.id === 'livonia' && (
          <div>
            <h3>Why one lift affects both platforms</h3>
            <p>
              The inventory identifies EL771 as the street lift. It serves one platform and the
              passageway above the tracks. EL772 connects the other platform to that passageway.
            </p>
            <p>
              The MTA case study and equipment records disagree about platform directions. This test
              shows only the dependency. It assumes all other links are clear and gives no travel
              directions or current lift status.
            </p>
            <div className="nyc-references">
              {livoniaEvidence.map((s) => (
                <a key={s.href} href={s.href} target="_blank" rel="noreferrer">
                  {s.label} <ArrowUpRight size={13} />
                </a>
              ))}
            </div>
          </div>
        )}
        <div>
          <h3>Explore the city</h3>
          <p>
            Drag to look around and pinch or scroll to zoom. Move with W A S D, rise with E, descend with
            Q and hold Shift to move faster.
          </p>
          <p>
            Use ← and → to change locations, Space to play or pause, Home to restore the shot, and H to
            hide or show controls.
          </p>
        </div>
        <div className="nyc-references">
          <a href={place.source} target="_blank" rel="noreferrer">
            Location reference <ArrowUpRight size={15} />
          </a>
          <a href="#evidence">
            Project evidence <ArrowRight size={15} />
          </a>
        </div>
      </div>
    </Sheet>
  )
}

export function CityTour({ path }: { path: string }) {
  const [shot, setShot] = useState(() => locate(path))
  const { index, angle } = shot,
    place = chapters[index]
  const [test, setTest] = useState<Trial>('Open')
  const manhattanBridge = place.id === 'brooklyn-bridge' && angle === 3
  const street = place.id === 'queens' && angle === 4
  const access = place.id === 'livonia' && angle === 4
  const [tone, setTone] = useState<LightMode | null>(null)
  const [reduced, setReduced] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [tour, setTour] = useState(false)
  const [fly, setFly] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const [audio, setAudio] = useState<CitySound | null>(null)
  const [silent, setSilent] = useState(false)
  const currentAudio = useRef<CitySound | null>(null)
  const mute = () => {
    currentAudio.current?.close()
    currentAudio.current = null
    setAudio(null)
  }
  const sound = () => {
    if (currentAudio.current) return mute()
    try {
      const room = citySound()
      currentAudio.current = room
      setAudio(room)
      void room.resume().catch(() => {
        if (currentAudio.current !== room) return
        mute()
        setSilent(true)
      })
    } catch {
      setSilent(true)
    }
  }
  useEffect(
    () => () => {
      currentAudio.current?.close()
      currentAudio.current = null
    },
    []
  )
  const [full, setFull] = useState(false)
  const [mode, setMode] = useState<Engine>('pending')
  const [panel, setPanel] = useState<'locations' | 'light' | 'info' | null>(null)
  const [frame, setFrame] = useState({ clock: 0, meters: 0 })
  const progress = useRef<HTMLSpanElement>(null)
  const holder = useRef<HTMLElement>(null)
  const controls = useRef<RigControls | null>(null)
  const light = tone ?? (street ? 'Sunset' : place.light)
  const Icon = tones[light]
  const next = action(place, access)
  const annotation = moments[place.id]
  const live = mode === 'webgl',
    still = mode === 'stills'
  const rail = !!trainSection(place.id)
  const aboard = !!shot.aboard && angle === 3
  const key = place.id + '-' + angle + (aboard ? '-window' : '')
  const elapsed = frame.clock
  const following = live && angle === 3 && !fly
  const train = following ? subject(place, elapsed)?.train : null
  const passage = following ? nextTrain(place, elapsed) : null
  const play = () => {
    if (!live) return
    setPlaying((v) => !v)
  }
  const visit = (i: number, a = 0, advance = false) => {
    const index = (i + chapters.length) % chapters.length
    const slug = tourLink(index, a)
    if (location.hash !== slug) history.replaceState(history.state, '', slug)
    if (index !== shot.index) setTone(null)
    if (index !== shot.index || a !== 4) setTest('Open')
    if (!advance) setTour(false)
    if (index === shot.index && a === shot.angle && !aboard) {
      if ((a === 3 || street) && !fly) controls.current?.rewind()
      else controls.current?.reset()
    }
    setShot({ index, angle: a })
    setFly(false)
    setPanel(null)
  }
  const changeCar = (inside: boolean) => {
    history.replaceState(history.state, '', tourLink(index, 3, inside))
    setShot({ index, angle: 3, aboard: inside })
    setFly(false)
    setTour(false)
    setPanel(null)
    setTest('Open')
  }
  const follow = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      !next.href.startsWith('#city/') ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.shiftKey
    )
      return
    e.preventDefault()
    const dest = locate(next.href)
    visit(dest.index, dest.angle)
  }
  const cycle = () => {
    if (!tour) {
      if (fly) controls.current?.reset()
      if (angle) visit(index)
      setPlaying(true)
    }
    setTour(!tour)
  }
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await holder.current?.requestFullscreen()
    } catch {
      setQuiet(true)
    }
  }
  const keyboard = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || panel) return
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    if (e.code === 'Space') {
      if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) return
      e.preventDefault()
      play()
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      visit(index + (e.key === 'ArrowRight' ? 1 : -1))
    } else if (e.key === 'Escape') {
      if (quiet) setQuiet(false)
      else if (fly) controls.current?.reset()
      else if (aboard) changeCar(false)
    } else if (e.code === 'KeyH') setQuiet((v) => !v)
  })
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const motion = () => {
      setReduced(media.matches)
      setPlaying(!media.matches)
      if (media.matches) setTour(false)
    }
    const resized = () => setFull(!!document.fullscreenElement)
    const keydown = (e: KeyboardEvent) => keyboard(e)
    motion()
    media.addEventListener('change', motion)
    document.addEventListener('fullscreenchange', resized)
    window.addEventListener('keydown', keydown)
    return () => {
      media.removeEventListener('change', motion)
      document.removeEventListener('fullscreenchange', resized)
      window.removeEventListener('keydown', keydown)
    }
  }, [])
  function onFrame(clock: number, elapsed: number, height: number) {
    const current = Math.floor(sceneTime(place.id, clock)),
      meters = Math.round(height)
    setFrame((f) =>
      Math.floor(sceneTime(place.id, f.clock)) === current && f.meters === meters ? f : { clock, meters }
    )
    if (progress.current)
      progress.current.style.transform = 'scaleX(' + Math.min(1, elapsed / tourSeconds) + ')'
  }
  const onFly = (manual: boolean) => {
    setFly(manual)
    if (manual) setTour(false)
  }
  return (
    <section
      ref={holder}
      className={
        'nyc-tour' +
        (quiet ? ' nyc-quiet' : '') +
        (fly ? ' nyc-manual' : '') +
        (access ? ' nyc-testing' : '') +
        (aboard ? ' nyc-aboard' : '')
      }
      aria-label="Explore New York"
      data-city-engine={mode}
      data-place={place.id}
      data-angle={angle}
      data-aboard={aboard}
      data-light={light}
      data-motion={playing && !panel ? 'playing' : 'paused'}
    >
      {!live && (
        <img key={key} className="nyc-still" alt="" src={framePath(place, angle, test, aboard)} />
      )}
      {!still && (
        <CinemaCanvas
          index={index}
          angle={angle}
          audio={audio}
          aboard={aboard}
          leaveCar={() => changeCar(false)}
          test={access ? test : undefined}
          playing={playing && !panel}
          touring={tour}
          reduced={reduced}
          light={light}
          controls={controls}
          onMode={(m) => {
            setMode(m)
            if (m === 'stills') {
              mute()
              setPlaying(false)
              setTour(false)
              setFly(false)
            }
          }}
          onFly={onFly}
          onAdvance={() => visit(index + 1, 0, true)}
          onFrame={onFrame}
        />
      )}
      <div className="nyc-matte" aria-hidden="true" />
      <header className="nyc-top">
        <div className="nyc-signature">
          <a className="nyc-brand" href="#ride" aria-label="Plan C opening comparison">
            <img alt="" width="32" height="32" src="/mark.svg" />
            Plan C
          </a>
          <i />
          <span>New York</span>
        </div>
        <div className="nyc-actions">
          <a href="#now" className="nyc-chip" aria-label="Live station" title="Live station">
            <Radio size={16} />
            <span>Live station</span>
          </a>
          {live && (
            <button
              className="nyc-chip nyc-audio"
              disabled={silent}
              onClick={sound}
              aria-pressed={!!audio}
              title={
                silent
                  ? 'City sound unavailable'
                  : audio
                    ? 'Mute city sound'
                    : 'Enable sound during playback'
              }
              aria-label={
                silent ? 'City sound unavailable' : audio ? 'Mute city sound' : 'Enable city sound'
              }
            >
              {audio ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
          )}
          <a href="#challenge" className="nyc-chip nyc-exit">
            <PanelsTopLeft size={16} />
            Dashboard
          </a>
        </div>
      </header>
      <aside className="nyc-left" aria-label="Playback information">
        <div className="nyc-stamp">
          <span className="nyc-tag">
            <i />
            {still
              ? 'Still views'
              : mode === 'pending'
                ? 'Preparing 3D'
                : tour
                  ? 'City tour'
                  : 'Simulation'}
          </span>
          {live && rail && !fly && (
            <time title="Timetable time">{clockLabel(sceneTime(place.id, frame.clock))} ET</time>
          )}
          {fly && <time>{frame.meters} m</time>}
          <button
            className="nyc-info"
            type="button"
            onClick={() => setPanel('info')}
            aria-label="About this city simulation"
            title="About this city simulation"
          >
            <Info size={14} />
          </button>
        </div>
        {following && (
          <div className="nyc-watch">
            {train && (
              <span className="nyc-track">
                {serviceLabel(train)}
                <span>To {train.run.headsign}</span>
              </span>
            )}
            {passage && (
              <button
                type="button"
                className="nyc-next-train"
                title={
                  'Jump to the ' +
                  passage.run.route +
                  ' toward ' +
                  passage.run.headsign +
                  ' in the weekday simulation'
                }
                onClick={() => {
                  setTour(false)
                  controls.current?.seek(passage.clock)
                }}
              >
                <SkipForward size={14} />
                {passage.wrap ? 'Repeat hour' : 'Next train'}
                <span>
                  {passage.run.route} · {clockLabel(passage.time)}
                </span>
              </button>
            )}
          </div>
        )}
      </aside>
      <div className="nyc-tools">
        {live && (
          <>
            <button
              className="nyc-chip tone"
              title="Lighting"
              aria-label={'Lighting · ' + light}
              onClick={() => setPanel('light')}
            >
              <Icon size={17} />
              <span>{light}</span>
              <ChevronDown size={14} />
            </button>
            {aboard ? (
              <button
                className="nyc-chip manual"
                aria-label="Center view"
                onClick={() => controls.current?.reset()}
              >
                <Focus size={16} />
                <span>Center view</span>
              </button>
            ) : (
              <button
                className={'nyc-chip manual' + (fly ? ' return' : '')}
                aria-pressed={fly}
                onClick={() => (fly ? controls.current?.reset() : controls.current?.start())}
                aria-label={fly ? 'Reset camera' : 'Free camera'}
              >
                {fly ? (
                  <>
                    <Focus size={16} />
                    <span>Reset camera</span>
                  </>
                ) : (
                  <>
                    <Plane size={16} />
                    <span>Free camera</span>
                  </>
                )}
              </button>
            )}
          </>
        )}
        <button
          className="nyc-chip hide"
          aria-label="Hide controls"
          title="Hide controls (H)"
          onClick={() => setQuiet(true)}
        >
          <EyeOff size={16} />
        </button>
        <button
          className="nyc-chip nyc-full"
          aria-label={full ? 'Leave full screen' : 'Full screen'}
          title="Full screen"
          onClick={fullscreen}
        >
          {full ? <Shrink size={16} /> : <Expand size={16} />}
        </button>
      </div>
      {fly && <Pad control={controls} />}
      <div className="nyc-footer">
        <div className="nyc-feature">
          <div className="nyc-title" key={place.id} aria-live="polite" aria-atomic="true">
            <div className="nyc-area">
              {annotation.line && (
                <span>
                  <TrainFront size={15} />
                  {annotation.line}
                </span>
              )}
              {access ? 'Livonia Avenue' : aboard ? 'On board' : place.area} <i />{' '}
              {access ? 'What if' : place.borough}
            </div>
            <h1>{access ? 'Street to platform' : manhattanBridge ? 'Manhattan Bridge' : place.name}</h1>
            {access ? (
              <div className="nyc-access">
                <div role="group" aria-label="Simulate an elevator closure">
                  {trialOptions.map((item) => (
                    <button
                      type="button"
                      key={item}
                      aria-pressed={test === item}
                      onClick={() => setTest(item)}
                    >
                      {item === 'Open' ? 'Both open' : 'Close ' + item}
                    </button>
                  ))}
                </div>
                <p role="status">{accessTest(test).outcome}</p>
              </div>
            ) : (
              <p>
                {manhattanBridge
                  ? 'N and Q trains cross the East River on the south side of the Manhattan Bridge.'
                  : street
                    ? 'Watch the 7 cross overhead, then ride along as it pulls into Court Square.'
                    : annotation.body}
              </p>
            )}
            <div className="nyc-links">
              <a href={next.href} className="nyc-target" onClick={follow}>
                {next.label} <ArrowRight size={15} />
              </a>
              {rail && !access && !fly && (
                <button type="button" className="nyc-car" onClick={() => changeCar(!aboard)}>
                  {aboard ? (
                    <>
                      <LogOut size={15} />
                      Exit car
                    </>
                  ) : (
                    <>
                      <TrainFront size={15} />
                      {still ? 'Inside car' : 'Ride along'}
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
          {!fly ? (
            <div className="nyc-shot" role="group" aria-label="Camera angles">
              <Camera size={16} aria-hidden />
              {viewpoints(place).map((view, i) => (
                <button
                  key={view}
                  type="button"
                  aria-pressed={angle === i}
                  title={
                    i === 3 && angle === 3
                      ? 'Restart train camera'
                      : street && i === 4
                        ? 'Replay street crossing'
                        : undefined
                  }
                  onClick={() => visit(index, i)}
                >
                  {view}
                </button>
              ))}
            </div>
          ) : (
            <div className="fly-note">
              <Compass size={17} />
              Drag to look · W A S D to move · Q / E for height
            </div>
          )}
        </div>
        <div className="nyc-controls">
          <div className="nyc-episode">
            {live && (
              <>
                <button
                  type="button"
                  className="nyc-play"
                  onClick={play}
                  aria-label={playing ? 'Pause simulation' : 'Play simulation'}
                  title="Play or pause (Space)"
                >
                  {playing ? (
                    <Pause size={17} fill="currentColor" />
                  ) : (
                    <Play size={16} fill="currentColor" />
                  )}
                </button>
                <button
                  type="button"
                  className="nyc-restart"
                  aria-label="Restart scene"
                  title="Restart scene"
                  onClick={() => controls.current?.rewind()}
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  type="button"
                  className={'nyc-film' + (tour ? ' active' : '')}
                  aria-pressed={tour}
                  onClick={cycle}
                >
                  <Film size={16} />
                  {tour ? 'End tour' : 'Play tour'}
                </button>
              </>
            )}
            {still && <span className="nyc-album">3D unavailable · Scene gallery</span>}
          </div>
          <div className="nyc-position">
            <button
              type="button"
              onClick={() => visit(index - 1)}
              aria-label="Previous location"
              title="Previous location (←)"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="nyc-count">
              {pad(index + 1)} <span>/ {pad(chapters.length)}</span>
            </div>
            <button
              type="button"
              onClick={() => visit(index + 1)}
              aria-label="Next location"
              title="Next location (→)"
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="nyc-select">
            <button type="button" onClick={() => setPanel('locations')} aria-label="All locations">
              <Grid2x2 size={16} />
              <span>Locations</span>
            </button>
          </div>
        </div>
        {tour && (
          <div className="nyc-progress" aria-hidden="true">
            <span ref={progress} />
          </div>
        )}
      </div>
      {quiet && (
        <button
          className="nyc-chip nyc-show"
          aria-label="Show controls"
          onClick={() => setQuiet(false)}
          title="Show controls (H)"
        >
          <Eye size={17} />
        </button>
      )}
      {panel === 'info' && <InfoPanel place={place} close={() => setPanel(null)} />}
      {panel === 'light' && (
        <Sheet label="Lighting" onClose={() => setPanel(null)}>
          <div className="nyc-light-options">
            {lights.map((t) => {
              const I = tones[t]
              return (
                <button
                  type="button"
                  key={t}
                  aria-pressed={light === t}
                  onClick={() => {
                    setTone(t)
                    setPanel(null)
                  }}
                >
                  <i data-tone={t}>
                    <I size={23} />
                  </i>
                  <span>{t}</span>
                  {t === light && <Check size={17} />}
                </button>
              )
            })}
          </div>
          <p className="nyc-caption">
            Choose a look for this scene. Lighting is independent of the train timetable.
          </p>
        </Sheet>
      )}
      {panel === 'locations' && (
        <Sheet wide label="New York" onClose={() => setPanel(null)}>
          <div className="nyc-sheet-line">
            <a href="#now">
              <Map size={16} />
              All 24 L stations <ArrowRight size={14} />
            </a>
            <button onClick={() => setPanel('info')}>
              How it works <Info size={14} />
            </button>
          </div>
          <div className="nyc-index">
            {chapters.map((a, i) => (
              <button
                key={a.id}
                type="button"
                aria-current={i === index ? 'location' : undefined}
                onClick={() => visit(i)}
              >
                <img src={framePath(a)} alt="" loading="eager" decoding="async" />
                <span>
                  <small>
                    {pad(i + 1)} &nbsp; {a.borough}
                  </small>
                  {a.name}
                </span>
                {trainSection(a.id) && (
                  <i>
                    <TrainFront size={15} />
                  </i>
                )}
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </section>
  )
}
