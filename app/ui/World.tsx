import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { Check, X, Minus, Zap } from 'lucide-react'
import type { Frame, StationRenderer } from '../scene/render'
import { liftIds, type LiftId } from '../../src/ride'
import type { Room } from '../scene/sound'
import { label } from '../../src/engine'

export type Camera = { rotation: number; tilt: number; zoom: number }
export const origin = { rotation: 0, tilt: 0, zoom: 1 }
export function scaled(value: number) {
  return Math.max(0.8, Math.min(2.45, value))
}

type Props = {
  frame: Frame
  camera: (next: Camera) => void
  ready: (ok: boolean) => void
  ambient: boolean
  playing: boolean
  sound: Room | null
  choose: (id: LiftId) => void
  hot: (id: number | null) => void
  breaking: boolean
  faults: number[]
}
const keep = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
function tiltBy(f: Camera, x: number, y: number) {
  return { ...f, rotation: keep(f.rotation - x, -1.45, 0.96), tilt: keep(f.tilt + y, -0.16, 0.457) }
}
export function World(props: Props) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const pins = useRef<Partial<Record<LiftId, HTMLButtonElement>>>({})
  const opts = useRef(props)
  const invalid = useRef<((handoff: boolean) => void) | null>(null)
  useLayoutEffect(() => {
    const handoff = opts.current.frame.departure != null && props.frame.departure == null
    opts.current = props
    invalid.current?.(handoff)
  })
  useEffect(() => {
    const host = root.current!,
      el = canvas.current!
    let disposed = false,
      visible = true,
      dirty = true,
      lastFrame = 0,
      player: StationRenderer | undefined
    let request = 0,
      clock = 1.625,
      w = 1,
      h = 1,
      scale = 1,
      wallTime = Date.now()
    let pending = false,
      tooSlow = 0,
      needsSize = true
    const raf = () => {
      if (!request && !disposed && visible && !document.hidden && player)
        request = requestAnimationFrame(draw)
    }
    function draw(ms: number, instant = false) {
      request = 0
      if (!player || disposed || !visible || document.hidden) return
      const p = opts.current
      const modal = !!document.querySelector('dialog[open]:not(:has(.immersive-stage))')
      const moving = p.ambient && p.frame.seconds == null && !modal
      const elapsed = lastFrame ? (ms - lastFrame) * 0.001 : 1 / 60
      if (!dirty && !pending && !moving) return
      if (!dirty && elapsed < 0.031 && moving) {
        raf()
        return
      }
      if (moving && lastFrame) clock += Math.max(0, Math.min(0.15, elapsed))
      if (moving && lastFrame && elapsed > 0.063 && elapsed < 0.5) tooSlow++
      else tooSlow = Math.max(0, tooSlow - 1)
      if (tooSlow > 16 && scale > 0.875) {
        tooSlow = 0
        scale = Math.max(0.875, scale * 0.8)
        needsSize = true
      }
      try {
        // Resizing clears the WebGL drawing buffer. Keep it in the same
        // animation frame as the redraw, including when animation is off.
        if (needsSize) {
          if (el.clientWidth < 8 || el.clientHeight < 8) return
          if (el.clientWidth !== w || el.clientHeight !== h) size()
          player.resize(w, h, scale)
          needsSize = false
        }
        if (moving || !lastFrame) wallTime = Date.now()
        pending = player.draw({ ...p.frame, wallTime }, clock, Math.max(0.001, elapsed), instant)
        if ((moving || p.playing) && !modal) p.sound?.update(p.frame, clock, wallTime)
        else p.sound?.pause()
        dirty = false
        if (!lastFrame) {
          opts.current.ready(true)
          host.dataset.draws = String(player.stats().calls)
        }
        lastFrame = ms
        if (moving || pending) raf()
      } catch {
        opts.current.ready(false)
      }
    }
    const change = () => {
      dirty = true
      raf()
    }
    // The intro moves from a screen-wide canvas to a narrower model.
    // Match the new projection before paint, even when a phone changes aspect.
    invalid.current = (handoff) => {
      if (!handoff || !player) return change()
      size()
      cancelAnimationFrame(request)
      dirty = true
      clock = 14
      draw(performance.now(), true)
    }
    const size = () => {
      if (!player || disposed) return
      const width = Math.max(1, el.clientWidth),
        height = Math.max(1, el.clientHeight)
      // A hidden panel or a full-page print can temporarily have zero width.
      if (width < 8 || height < 8) return
      if (width === w && height === h && !needsSize) return
      const rect = el.getBoundingClientRect()
      visible =
        rect.bottom > 0 &&
        rect.top < window.innerHeight &&
        rect.left < window.innerWidth &&
        rect.right > 0
      w = width
      h = height
      scale = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(1900000 / (w * h))))
      needsSize = true
      change()
    }
    const pin = (id: LiftId, x: number, y: number, on: boolean) => {
      const a = pins.current[id]
      if (!a) return
      const small = w < 540
      const above = id >= 611
      const shift = (small ? 26 : 52) * (id % 2 ? -1 : 1)
      const pad = small ? 26 : 39
      const x1 = keep(x + shift, pad + 3, w - pad - 3)
      const y1 = keep(y + (above ? -0.018 : 0.012) * h, 16, h - 17)
      const inView = x >= -4 && x <= w + 4 && y > 0 && y < h
      a.hidden = !on || !inView
      if (a.hidden) return
      a.style.transform =
        'translate3d(' + x1.toFixed(2) + 'px,' + y1.toFixed(2) + 'px,0) translate(-50%,-50%)'
      a.style.setProperty('--tail', Math.max(0, Math.abs(x1 - x) - pad) + 'px')
    }
    const onLost = (e: Event) => {
      e.preventDefault()
      if (!disposed) opts.current.ready(false)
    }
    el.addEventListener('webglcontextlost', onLost)
    const sizeWatcher = new ResizeObserver(size)
    const visibility = new IntersectionObserver((entries) => {
      visible = !!entries.at(-1)?.isIntersecting
      if (visible) change()
      else opts.current.sound?.pause()
    })
    function wake() {
      if (document.hidden) opts.current.sound?.pause()
      change()
    }
    visibility.observe(host)
    document.addEventListener('visibilitychange', wake)
    const modals = new MutationObserver(change)
    modals.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] })
    const pointers = new Map<number, { x: number; y: number }>()
    let start: Camera = origin,
      sx = 0,
      sy = 0,
      drag = false,
      distance = 0
    const gap = () => {
      const [a, b] = Array.from(pointers.values())
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const hit = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      return player?.hit((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height) ?? null
    }
    function cancel() {
      pointers.clear()
      host.removeAttribute('data-drag')
      opts.current.hot(null)
    }
    function down(e: PointerEvent) {
      if (e.button !== 0 || !player || opts.current.frame.departure != null) return
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      start = opts.current.frame
      sx = e.clientX
      sy = e.clientY
      if (pointers.size === 1) drag = false
      else {
        drag = true
        distance = Math.max(1, gap())
      }
      el.setPointerCapture(e.pointerId)
    }
    const up = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return
      if (!drag && Math.hypot(sx - e.clientX, sy - e.clientY) < 6) {
        const id = hit(e)
        if (id != null) opts.current.choose(id)
      }
      pointers.delete(e.pointerId)
      if (!pointers.size) cancel()
      else {
        const other = pointers.values().next().value!
        sx = other.x
        sy = other.y
        start = opts.current.frame
      }
    }
    const move = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) {
        if (e.pointerType === 'mouse') {
          const id = hit(e)
          el.style.cursor = id ? 'pointer' : 'grab'
          if (opts.current.frame.focus !== id) opts.current.hot(id)
        }
        return
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const dx = e.clientX - sx,
        dy = e.clientY - sy
      if (!drag && Math.hypot(dx, dy) < 5) return
      drag = true
      host.dataset.drag = 'true'
      opts.current.hot(null)
      if (pointers.size === 2) {
        opts.current.camera({ ...start, zoom: scaled((start.zoom * gap()) / distance) })
      } else
        opts.current.camera(tiltBy(start, dx / Math.max(200, w * 0.48), dy / Math.max(230, h * 0.9)))
    }
    const leave = () => {
      if (!pointers.size) opts.current.hot(null)
    }
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const f = opts.current.frame
      opts.current.camera({ ...f, zoom: scaled(f.zoom * Math.exp(-e.deltaY * 0.008)) })
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('pointercancel', cancel)
    el.addEventListener('wheel', wheel, { passive: false })
    sizeWatcher.observe(el)
    void (async () => {
      try {
        const kit = await import('../scene/render')
        if (disposed) return
        const ctx = el.getContext('webgl2', {
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        })
        if (!ctx) {
          opts.current.ready(false)
          return
        }
        player = kit.buildStation(el, ctx, pin)
        size()
      } catch {
        if (!disposed) opts.current.ready(false)
      }
    })()
    return () => {
      disposed = true
      invalid.current = null
      cancelAnimationFrame(request)
      el.removeEventListener('webglcontextlost', onLost)
      sizeWatcher.disconnect()
      visibility.disconnect()
      document.removeEventListener('visibilitychange', wake)
      modals.disconnect()
      opts.current.sound?.pause()
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
      el.removeEventListener('pointercancel', cancel)
      el.removeEventListener('wheel', wheel)
      player?.dispose()
      // Dispose GPU resources explicitly. Forcing context loss on unmount
      // also dispatches a spurious error in WebKit.
      if (player) el.width = el.height = 1
    }
  }, [])
  function keys(e: KeyboardEvent) {
    const k = e.key,
      f = props.frame
    if (!['+', '=', '-', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home'].includes(k)) return
    e.preventDefault()
    if (k === 'Home') props.camera(origin)
    else if (k.startsWith('Arrow'))
      props.camera(
        tiltBy(
          f,
          k === 'ArrowLeft' ? -0.14 : k === 'ArrowRight' ? 0.14 : 0,
          k === 'ArrowUp' ? 0.09 : k === 'ArrowDown' ? -0.09 : 0
        )
      )
    else props.camera({ ...f, zoom: scaled(f.zoom * (k === '-' ? 0.86 : 1.16)) })
  }
  return (
    <div className="world" ref={root}>
      <canvas
        ref={canvas}
        tabIndex={0}
        onKeyDown={keys}
        aria-label="3D station. Drag or use arrow keys to orbit. Plus and minus zoom. Home resets the camera."
      />
      {liftIds.map((id) => {
        const down = props.frame.view.down.includes(id)
        const fault = props.faults.includes(id)
        const Icon = props.frame.view.unknown ? Minus : fault ? Zap : down ? X : Check
        return (
          <button
            key={id}
            ref={(e) => {
              if (e) pins.current[id] = e
            }}
            type="button"
            className={
              'pin ' +
              (id % 2 ? 'east' : 'west') +
              (down ? ' off' : '') +
              (props.frame.view.unknown ? ' unknown' : '') +
              (props.frame.focus === id ? ' hot' : '')
            }
            onClick={() => props.choose(id)}
            onMouseEnter={() => props.hot(id)}
            onMouseLeave={() => props.hot(null)}
            onFocus={() => props.hot(id)}
            onBlur={() => props.hot(null)}
            aria-label={(props.breaking ? (fault ? 'Restore ' : 'Fail ') : 'Inspect ') + label(id)}
          >
            <Icon size={13} strokeWidth={3} />
            {label(id)}
          </button>
        )
      })}
    </div>
  )
}
