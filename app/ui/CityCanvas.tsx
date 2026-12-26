import { useEffect, useLayoutEffect, useRef } from 'react'
import { decodeDistricts, type Atlas } from '../../src/district'
import type { Eye } from '../../src/explore'
import type { TravelFrame } from '../../src/journey'
import type { extent, View } from '../../src/corridor'
import type { buildCity } from '../scene/city'

type Props = {
  width: number
  height: number
  view: View
  frame: ReturnType<typeof extent>
  eye?: Eye
  film?: TravelFrame
  station?: string
  day: boolean
  animate: boolean
  ready: (mode: 'map' | 'webgl') => void
  loaded: (atlas: Atlas) => void
}
// One city per view, independent of the React clock used for live updates.
// Avoid GPU work when the map is off screen or the user pauses the city.
export function CityCanvas(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const options = useRef(props)
  const repaint = useRef<() => void>(null)
  useLayoutEffect(() => {
    options.current = props
    repaint.current?.()
  }, [props])
  const { ready, loaded } = props
  useEffect(() => {
    const el = canvas.current!
    const abort = new AbortController()
    let model: ReturnType<typeof buildCity> | undefined
    let raf = 0,
      visible = true,
      elapsed = 0,
      previous = 0,
      sun = options.current.day ? 1 : 0
    let location = options.current.station
    let first = true,
      dirty = true,
      alive = true
    const lost = (e?: Event) => {
      e?.preventDefault()
      alive = false
      cancelAnimationFrame(raf)
      if (!abort.signal.aborted) ready('map')
    }
    const wake = () => {
      if (!raf && visible && !document.hidden && model && alive && !abort.signal.aborted)
        raf = requestAnimationFrame(draw)
    }
    const changed = () => {
      dirty = true
      wake()
    }
    const draw = (ms: number) => {
      raf = 0
      if (!model || !visible || document.hidden || !alive || abort.signal.aborted) return
      const { width: w, height: h, frame, view, film, eye, day, animate } = options.current
      if (w <= 5 || h <= 5) return
      if (!dirty && ms - previous < (eye ? 15 : 30)) {
        wake()
        return
      }
      const delta = previous ? Math.min(0.09, (ms - previous) / 1000) : 0
      if (location !== options.current.station) {
        location = options.current.station
        elapsed = 0
      } else if (animate && !film) elapsed += delta
      previous = ms
      const dest = day ? 1 : 0
      sun =
        !animate || Math.abs(sun - dest) < 0.005 ? dest : sun + (dest - sun) * (1 - Math.exp(-delta * 6))
      dirty = false
      try {
        const pending = model.draw(w, h, frame, view, film, {
          sun,
          clock: elapsed,
          eye,
          location,
          delta,
          reduced: !animate,
        })
        if (first) {
          first = false
          ready('webgl')
        }
        if ((animate && !film) || pending || sun !== dest) wake()
      } catch {
        lost()
      }
    }
    repaint.current = changed
    const observer = new IntersectionObserver((entries) => {
      visible = !!entries.at(-1)?.isIntersecting
      if (visible) {
        previous = 0
        changed()
      }
    })
    const tab = () => {
      previous = 0
      changed()
    }
    observer.observe(el)
    document.addEventListener('visibilitychange', tab)
    el.addEventListener('webglcontextlost', lost)
    void (async () => {
      const bytes = async (url: string) => {
        const result = await fetch(url, {
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(12000)]),
        })
        if (!result.ok) throw Error('Map unavailable')
        return result.arrayBuffer()
      }
      const atlas = bytes('/districts-v3.bin')
        .then(decodeDistricts)
        .then((a) => {
          if (!abort.signal.aborted) loaded(a)
          return a
        })
        .catch(() => undefined)
      try {
        const gl = el.getContext('webgl2', { alpha: true, antialias: true })
        if (!gl) {
          await atlas
          lost()
          return
        }
        const [code, buffer, scene] = await Promise.all([
          import('../scene/city'),
          bytes('/city-v1.bin'),
          atlas,
        ])
        if (abort.signal.aborted) return
        if (!scene) throw Error('District geometry unavailable')
        model = code.buildCity(el, gl, buffer, scene)
        wake()
      } catch {
        lost()
      }
    })()
    return () => {
      abort.abort()
      alive = false
      observer.disconnect()
      repaint.current = null
      document.removeEventListener('visibilitychange', tab)
      el.removeEventListener('webglcontextlost', lost)
      cancelAnimationFrame(raf)
      model?.dispose()
    }
  }, [ready, loaded])
  return <canvas ref={canvas} aria-hidden="true" />
}
