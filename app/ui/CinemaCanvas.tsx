import { useEffect, useLayoutEffect, useRef, type RefObject, type PointerEvent } from 'react'
import { clamp } from '../../src/corridor'
import { decodeDistricts, type Atlas } from '../../src/district'
import {
  direct,
  dolly,
  fly,
  flying,
  look,
  turn,
  chapters,
  tourSeconds,
  midpointTime,
  subject,
  windowShot,
  type Flight,
} from '../../src/director'
import type { LightMode, Viewpoint } from '../../src/places'
import type { Trial } from '../../src/livonia'
import type { CitySound } from '../scene/city-sound'
import type { buildCinema } from '../scene/cinema'

export type Engine = 'pending' | 'webgl' | 'stills'
export type RigControls = {
  hold: (key: string, down: boolean) => void
  start: () => void
  reset: () => void
  rewind: () => void
  seek: (seconds: number) => void
  zoom: (amount: number) => void
}
type Props = {
  index: number
  angle: number
  aboard: boolean
  audio: CitySound | null
  leaveCar: () => void
  test?: Trial
  light: LightMode
  playing: boolean
  touring: boolean
  reduced: boolean
  onFrame: (clock: number, elapsed: number, altitude: number) => void
  onMode: (mode: Engine) => void
  onFly: (manual: boolean) => void
  onAdvance: () => void
  controls: RefObject<RigControls | null>
}
const moveKeys = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyQ',
  'KeyE',
  'ShiftLeft',
  'ShiftRight',
  'ArrowUp',
  'ArrowDown',
])
type Point = { x: number; y: number }
const distance = ([a, b]: Point[]) => Math.hypot(a.x - b.x, a.y - b.y)
const center = (points: Point[]) =>
  points.length === 1
    ? points[0]
    : {
        x: (points[0].x + points[1].x) * 0.5,
        y: (points[0].y + points[1].y) * 0.5,
      }
export function CinemaCanvas(props: Props) {
  const el = useRef<HTMLCanvasElement>(null)
  const curtain = useRef<HTMLCanvasElement>(null)
  const config = useRef(props)
  const wake = useRef<() => void>(null)
  const rotate = useRef<(dx: number, dy: number, zoom: number) => void>(null)
  const fingers = useRef(new Map<number, Point>())
  const { controls } = props
  useLayoutEffect(() => {
    config.current = props
    wake.current?.()
  }, [props])
  useEffect(() => {
    const canvas = el.current!,
      fade = curtain.current!
    const controller = new AbortController()
    const { signal } = controller
    const held = new Set<string>()
    let renderer: ReturnType<typeof buildCinema> | null = null
    let atlas: Atlas
    let live = true,
      frame = 0,
      last = 0,
      stamp = -1000,
      ready = false
    let clock = 0,
      pan = 0,
      age = 0,
      cut = 0,
      lastIndex = -1,
      lastAngle = -1
    let inside = false,
      head = 0,
      tilt = 0,
      lens = 1
    let current: Viewpoint | undefined, manual: Flight | undefined
    let lastLight = config.current.light
    let tween: { from: Viewpoint; at: number; seconds: number } | undefined
    let restart = false,
      reset = false,
      playingTour = false,
      advance = false,
      quality = 1
    let destination: number | undefined
    let slow = 0,
      fast = 0
    let dissolve: Animation | undefined
    const queue = () => {
      if (!frame && renderer && live && !signal.aborted && !document.hidden)
        frame = requestAnimationFrame(draw)
    }
    const stop = (e?: Event) => {
      if (e) e.preventDefault()
      cancelAnimationFrame(frame)
      live = false
      config.current.audio?.pause()
      if (!signal.aborted) config.current.onMode('stills')
    }
    // Read the outgoing frame inside the same draw callback in which
    // Three renders it. No preserved drawing buffer on the live surface.
    const capture = (shot: Viewpoint, w: number, h: number) => {
      if (!renderer) return
      const a = chapters[lastIndex]
      renderer.draw(w, h, shot, lastLight, clock, 0, false, a.id, quality)
      dissolve?.cancel()
      fade.width = canvas.width
      fade.height = canvas.height
      const ctx = fade.getContext('2d')
      if (!ctx) return
      ctx.drawImage(canvas, 0, 0)
      fade.style.opacity = '1'
    }
    const reveal = () => {
      fade.style.opacity = '0'
      dissolve = fade.animate([{ opacity: 1 }, { opacity: 1, offset: 0.177 }, { opacity: 0 }], {
        duration: 1010,
        easing: 'cubic-bezier(.51,.02,.22,.97)',
      })
      dissolve.onfinish = () => {
        fade.width = fade.height = 1
      }
    }
    function draw(ms: number) {
      frame = 0
      if (!renderer || !live || signal.aborted || document.hidden) return
      const opts = config.current
      const { index, angle, playing, reduced, touring, light, aboard } = opts
      const place = chapters[index]
      const width = canvas.clientWidth,
        height = canvas.clientHeight
      if (width < 3 || height < 3) return
      const raw = last ? (ms - last) * 0.001 : 0,
        dt = clamp(raw, 0, 0.112)
      last = ms
      const next = lastIndex !== index,
        changed = lastAngle !== angle
      const switchCar = inside !== aboard
      const streetCut = !next && changed && place.id === 'queens' && (lastAngle === 4 || angle === 4)
      const meetTrain =
        (streetCut && angle === 4) ||
        (angle === 3 && (changed || (switchCar && aboard)) && !next && !subject(place, clock)?.train)
      const seek = destination !== undefined && !next && !changed
      const transition =
        (next || streetCut || meetTrain || seek || switchCar) && lastIndex !== -1 && !reduced
      if (!next && !changed && !manual && playing && raw > 0 && raw < 0.214) {
        if (raw > 0.05) {
          slow++
          fast = 0
        } else if (raw < 0.024) {
          fast++
          slow = Math.max(0, slow - 1)
        }
        if (slow > 19 && quality > 0.72) {
          quality = Math.max(0.71, quality - 0.145)
          slow = 0
        }
        if (fast > 241 && quality < 1) {
          quality = Math.min(1, quality + 0.095)
          fast = 0
        }
      }
      try {
        if (transition && current) capture(current, width, height)
        if (touring !== playingTour) {
          age = 0
          playingTour = touring
        }
        if (next || changed || restart || reset || seek || switchCar) {
          inside = aboard
          head = tilt = 0
          lens = 1
          if (seek) clock = destination!
          else if (next || restart || meetTrain) clock = 0
          destination = undefined
          if (next || restart || changed) pan = reduced ? midpointTime : 0
          if (next || restart) age = 0
          if (
            !next &&
            !streetCut &&
            !reduced &&
            !meetTrain &&
            !switchCar &&
            !inside &&
            current &&
            !restart &&
            !seek
          )
            tween = { from: current, at: 0, seconds: reset ? 1.32 : 1.914 }
          else tween = undefined
          lastIndex = index
          lastAngle = angle
          advance = reset = restart = false
          manual = undefined
          held.clear()
          stamp = -1e6
          opts.onFly(false)
        }
        if (ready && playing && !next && !meetTrain && !seek) {
          clock += dt
          if (!manual) pan += dt
          if (touring) age += dt
        }
        if (inside && held.size) {
          const n = (s: string) => Number(held.has(s))
          head = clamp(head + (n('KeyA') - n('KeyD')) * dt, -0.754, 0.754)
          tilt = clamp(tilt + (n('KeyW') + n('ArrowUp') - n('KeyS') - n('ArrowDown')) * dt, -0.51, 0.51)
        }
        if (manual && held.size) {
          const n = (s: string) => Number(held.has(s))
          const ahead = n('KeyW') + n('ArrowUp') - n('KeyS') - n('ArrowDown')
          const side = n('KeyD') - n('KeyA')
          const up = n('KeyE') - n('KeyQ')
          const speed = n('ShiftLeft') || n('ShiftRight') ? 2.8 : 1
          manual = fly(atlas, manual, ahead, side, up, dt * speed)
        }
        const cabin = inside ? windowShot(place, clock, width / height, head, tilt, lens) : null
        if (inside && !cabin) {
          // The train has passed the modeled stretch. Dissolve to the
          // exterior at the same timestamp and keep the timetable running.
          opts.leaveCar()
          return
        }
        let shot = cabin ?? (manual ? flying(manual) : direct(place, angle, pan, clock, width / height))
        if (tween && !manual) {
          tween.at += dt
          shot = dolly(tween.from, shot, Math.min(1, tween.at / tween.seconds))
          if (tween.at >= tween.seconds) tween = undefined
        }
        const pending = renderer.draw(
          width,
          height,
          shot,
          light,
          clock,
          dt,
          next || reduced,
          place.id,
          quality,
          opts.test
        )
        if (opts.audio) {
          if (playing) opts.audio.update(shot, place.id, clock, renderer.sources)
          else opts.audio.pause()
        }
        current = shot
        lastLight = light
        if (transition) reveal()
        if (!ready && (!pending || ++cut >= 9)) {
          ready = true
          opts.onMode('webgl')
        }
        if (ms - stamp >= 114 || !playing || next) {
          stamp = ms
          opts.onFrame(clock, age, shot.eye.y)
        }
        if (touring && age >= tourSeconds && !advance) {
          advance = true
          opts.onAdvance()
        }
        if (playing || pending || tween || held.size || !ready) queue()
        else last = 0
      } catch (error) {
        if (process.env.NODE_ENV !== 'production') console.warn('City renderer stopped', error)
        stop()
      }
    }
    const start = () => {
      if (!current || manual || !ready || inside) return
      manual = look(current)
      config.current.onFly(true)
      tween = undefined
      queue()
    }
    const zoom = (amount: number) => {
      if (inside) {
        lens = clamp(lens * Math.exp(amount), 0.59, 1.207)
        queue()
        return
      }
      start()
      if (!manual) return
      manual = { ...manual, fov: clamp(manual.fov * Math.exp(amount), 18, 88) }
      queue()
    }
    const hold = (key: string, down: boolean) => {
      if (!down) {
        held.delete(key)
        return
      }
      start()
      if (manual || inside) {
        held.add(key)
        queue()
      }
    }
    const home = () => {
      reset = true
      queue()
    }
    const rewind = () => {
      restart = true
      queue()
    }
    const seek = (seconds: number) => {
      destination = seconds
      queue()
    }
    controls.current = { start, zoom, hold, reset: home, rewind, seek }
    rotate.current = (dx, dy, k) => {
      if (inside) {
        const scale = 1.208 / Math.max(1, canvas.clientHeight)
        head = clamp(head + dx * scale, -0.754, 0.754)
        tilt = clamp(tilt + dy * scale, -0.51, 0.51)
        if (k) zoom(k)
        queue()
        return
      }
      start()
      if (!manual) return
      const scale = (manual.fov * Math.PI) / 180 / Math.max(1, canvas.clientHeight)
      manual = turn(manual, -dx * scale, dy * scale)
      if (k) zoom(k)
      queue()
    }
    wake.current = queue
    const clear = () => {
      held.clear()
      fingers.current.clear()
      last = 0
    }
    const visibility = () => {
      clear()
      if (document.hidden) config.current.audio?.pause()
      queue()
    }
    const keydown = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('dialog[open]')
      )
        return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (moveKeys.has(e.code)) {
        if (e.code.startsWith('Shift') && !manual) return
        e.preventDefault()
        hold(e.code, true)
      } else if (e.code === 'Home') {
        e.preventDefault()
        home()
      } else if (e.key === '+' || e.key === '-') {
        e.preventDefault()
        zoom(e.key === '+' ? -0.097 : 0.097)
      }
    }
    const keyup = (e: KeyboardEvent) => hold(e.code, false)
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.deltaY !== 0) zoom(clamp(e.deltaY * 0.00149, -0.19, 0.19))
    }
    const observer = new ResizeObserver(queue)
    observer.observe(canvas)
    window.addEventListener('keydown', keydown, { signal })
    window.addEventListener('keyup', keyup, { signal })
    window.addEventListener('blur', clear, { signal })
    document.addEventListener('visibilitychange', visibility, { signal })
    canvas.addEventListener('wheel', wheel, { passive: false, signal })
    canvas.addEventListener('webglcontextlost', stop, { signal })
    const read = async (file: string) => {
      const res = await fetch(file, { signal: AbortSignal.any([signal, AbortSignal.timeout(24000)]) })
      if (!res.ok) throw Error('Missing city geometry')
      return res.arrayBuffer()
    }
    void (async () => {
      try {
        const gl = canvas.getContext('webgl2', {
          antialias: false,
          alpha: false,
          powerPreference: 'high-performance',
        })
        if (!gl) {
          stop()
          return
        }
        const [code, bytes, geometry] = await Promise.all([
          import('../scene/cinema'),
          read('/city-v1.bin'),
          read('/districts-v3.bin'),
        ])
        if (signal.aborted || !live) return
        atlas = decodeDistricts(geometry)
        renderer = code.buildCinema(canvas, gl, bytes, atlas)
        queue()
      } catch (error) {
        if (!signal.aborted && process.env.NODE_ENV !== 'production')
          console.warn('City unavailable', error)
        stop()
      }
    })()
    return () => {
      live = false
      controller.abort()
      controls.current = null
      rotate.current = null
      wake.current = null
      observer.disconnect()
      dissolve?.cancel()
      cancelAnimationFrame(frame)
      config.current.audio?.pause()
      renderer?.dispose()
      clear()
    }
  }, [controls])
  const coords = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    fingers.current.set(e.pointerId, coords(e))
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.focus({ preventScroll: true })
  }
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const f = fingers.current
    if (!f.has(e.pointerId)) return
    const a = Array.from(f.values())
    f.set(e.pointerId, coords(e))
    const b = Array.from(f.values())
    const old = center(a),
      now = center(b)
    const k = f.size === 2 ? Math.log(Math.max(1, distance(a)) / Math.max(1, distance(b))) : 0
    if (k || old.x !== now.x || old.y !== now.y) rotate.current?.(now.x - old.x, now.y - old.y, k)
  }
  const up = (e: PointerEvent) => {
    fingers.current.delete(e.pointerId)
  }
  return (
    <>
      <canvas
        className="nyc-display"
        ref={el}
        tabIndex={0}
        aria-label={
          props.aboard
            ? 'Train interior. Drag to look or use W A S D. Scroll to zoom. Home recenters the view.'
            : '3D city. Drag to look, scroll to zoom, use W A S D to move and Q or E for altitude. Home resets the camera.'
        }
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
        onDoubleClick={() => controls.current?.reset()}
      />
      <canvas className="nyc-fade" aria-hidden="true" ref={curtain} />
    </>
  )
}
