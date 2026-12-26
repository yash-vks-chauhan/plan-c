import { release } from './release'
import { post, type Viewport } from './finish'
import * as T from 'three'
import { trainMotion, type Estimate } from '../../src/train'
import { Model, mix } from './model'
import { rider } from './people'
import { mezzanine, platform } from './station'
import { train } from './train'
import { street, sidewalkTrees } from './street'
import { grove } from './grove'
import { elevator, wayfinding } from './lifts'
import {
  ease,
  entranceZ,
  liftIds,
  positions,
  rise,
  sampleRide,
  type LiftId,
  type Projection,
  type Ride,
  type StationView,
} from '../../src/ride'

export type Frame = {
  view: StationView
  focus: number | null
  level: Projection
  zoom: number
  rotation: number
  tilt: number
  travel: Ride | null
  seconds: number | null
  follow: boolean
  reduced: boolean
  departure?: number | null
  eta?: Estimate | null
  wallTime?: number
  comparison?: { view: StationView; travel: Ride }
}
export type Mark = (id: LiftId, x: number, y: number, shown: boolean) => void
const vector = new T.Vector3()
const sun = (color: string, intensity: number, x: number, y: number, z: number) => {
  const v = new T.DirectionalLight(color, intensity)
  v.position.set(x, y, z)
  return v
}
const initial = { yaw: 0.297, pitch: 0.219, x: 0, y: 8.37, z: 0, span: 23.28, cut: 40 }
const slice = { whole: 0, street: 2, concourse: 1, platform: 0 }
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))
function frameCamera(f: Frame, aspect: number, time: number) {
  const wide = f.level === 'whole',
    floor = slice[f.level]
  const sway = f.reduced || f.rotation !== 0 ? 0 : Math.sin(time * 0.195) * 0.025
  let yaw = f.rotation + (wide ? 0.297 : 0.247) + sway,
    pitch = (wide ? 0.219 : 0.298) + f.tilt
  let x = 0,
    y = wide ? 8.42 : floor * rise + (floor === 2 ? 2.054 : 1.457),
    z = 0
  let cut = wide || floor === 2 ? 40 : (floor + 1) * rise - 0.92
  let span = wide ? Math.max(23.32, 34.18 / aspect) : Math.max(10.35, 32.5 / aspect)
  if (f.travel && f.seconds !== null && f.follow) {
    const ride = f.travel,
      t = Math.min(f.seconds, ride.duration)
    const pt = sampleRide(ride, t)
    const pan = ease(t, 0, 3.2) - ease(t, 6.1, 10.7) + ease(t, 10.8, 13.35) - ease(t, 14.5, 18)
    // Leave the rider on the near third and the chosen elevator on
    // the far third, even in a narrow split. Then tighten on the rider.
    const establish = 1 - ease(t, 1.56, 4.47)
    yaw = f.rotation + ride.side * (0.51 * pan - 0.29 + 0.145 * establish)
    pitch = 0.182 + f.tilt + 0.054 * Math.cos(t * 0.48)
    x = pt.x + ride.side * (0.48 * (1 - ease(t, 6, 8.1)) + 2.015 * establish)
    y = pt.y + 1.29
    z = pt.z - 0.54
    span = Math.max(5.368, (8.311 + 0.608 * establish) / aspect) + 0.851 * Math.cos(t * 0.477)
    cut = pt.y + 4.45
  }
  return {
    yaw: clamp(yaw, -1.24, 1.24),
    pitch: clamp(pitch, 0.055, 0.753),
    x,
    y,
    z,
    span: span / f.zoom,
    cut,
  }
}
export type StationRenderer = ReturnType<typeof buildStation>
export function buildStation(canvas: HTMLCanvasElement, ctx: WebGL2RenderingContext, mark: Mark) {
  const engine = new T.WebGLRenderer({ canvas, context: ctx, antialias: true, alpha: true })
  engine.outputColorSpace = T.SRGBColorSpace
  engine.setClearColor(0x061120, 0)
  engine.autoClear = true
  const scene = new T.Scene()
  const finish = post(engine)
  engine.info.autoReset = false
  const camera = new T.OrthographicCamera(-16, 16, 12, -12, 0.1, 155)
  const ray = new T.Raycaster()
  const sky = new T.HemisphereLight('#c5ddff', '#8697d9', 1.185)
  scene.add(
    sky,
    sun('#ffe2b6', 2.55, -10, 17, 11),
    sun('#a1d3ff', 1.24, 16, 7, -5),
    sun('#719fee', 1.28, -6, 6, -17)
  )
  const skyCut = new T.Plane(new T.Vector3(0, -1, 0), 40)
  engine.clippingPlanes = [
    new T.Plane(new T.Vector3(1, 0, 0), 15.44),
    new T.Plane(new T.Vector3(-1, 0, 0), 15.44),
    skyCut,
  ]
  const kit = new Model(),
    station = kit.root
  const deck = station.at(0, 0, 0)
  const middle = station.at(0, rise, 0)
  const streetLevel = station.at(0, 2 * rise, 0)
  platform(deck)
  const frontRail = mezzanine(middle)
  const rail = train(deck),
    traffic = street(streetLevel)
  const car = liftIds.map((id) => elevator(station, id))
  const way = wayfinding(station)
  const person = rider(station)
  const trees = grove('leaf', sidewalkTrees.length, true)
  trees.plant(
    sidewalkTrees.map((x, i) => ({
      x,
      y: rise * 2 + 0.052,
      z: 1.112,
      seed: 41 * i + 3,
      h: 4.27 + 0.36 * Math.sin(x),
      r: 1.398,
    }))
  )
  scene.add(trees.mesh)
  kit.mount(scene)
  const box = liftIds.map((id) => {
    const { x, floor } = positions[id]
    return {
      id,
      shape: new T.Box3(
        new T.Vector3(x - 1.22, floor * rise, entranceZ - 1.15),
        new T.Vector3(x + 1.22, (floor + 1) * rise + 2.5, entranceZ + 1.22)
      ),
    }
  })
  let width = 1,
    height = 1,
    density = 1,
    first = true,
    canPick = false
  const primary = { ...initial },
    alternate = { ...initial }
  type Shot = typeof primary
  let frozen: { left: Shot; right: Shot } | null = null
  function resize(w: number, h: number, ratio: number) {
    width = Math.max(1, w)
    height = Math.max(1, h)
    density = ratio
    engine.setDrawingBufferSize(width, height, density)
  }
  function hit(x: number, y: number) {
    if (!canPick) return null
    ray.setFromCamera({ x: x * 2 - 1, y: 1 - y * 2 } as T.Vector2, camera)
    let at = Infinity,
      id: LiftId | null = null
    for (const a of box) {
      if (!ray.ray.intersectBox(a.shape, vector) || vector.y > skyCut.constant) continue
      const d = vector.distanceTo(ray.ray.origin)
      if (d < at) {
        id = a.id
        at = d
      }
    }
    return id
  }
  function pass(
    f: Frame,
    time: number,
    delta: number,
    instant: boolean,
    rect: Viewport,
    last: typeof primary,
    wipe?: { pose: Shot; clip: Viewport; centerX: number; centerY: number }
  ) {
    const aspect = rect.w / rect.h
    const target = wipe?.pose ?? frameCamera(f, aspect, time)
    const weight =
      first || f.reduced || instant
        ? 1
        : 1 - Math.exp(-Math.min(0.2, delta) * (f.follow && f.travel ? 9.8 : 8.3))
    let unsettled = false
    for (const key of Object.keys(last) as (keyof typeof last)[]) {
      last[key] = mix(last[key], target[key], weight)
      if (Math.abs(target[key] - last[key]) > 0.00075) unsettled = true
    }
    const { x, y, z, yaw, pitch, span, cut } = last
    skyCut.constant = cut
    camera.top = span / 2
    camera.bottom = -span / 2
    camera.left = (-span * aspect) / 2
    camera.right = (span * aspect) / 2
    if (wipe) {
      const ox = (0.5 - wipe.centerX) * span * aspect,
        oy = (0.5 - wipe.centerY) * span
      camera.left += ox
      camera.right += ox
      camera.top += oy
      camera.bottom += oy
    }
    camera.position.set(
      x + 61 * Math.sin(yaw) * Math.cos(pitch),
      y + 61 * Math.sin(pitch),
      z + 61 * Math.cos(yaw) * Math.cos(pitch)
    )
    camera.lookAt(x, y, z)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    const ride = f.travel
    const sec = f.seconds
    const sceneTime = sec ?? time
    trees.breeze(f.reduced ? 0 : sceneTime, 0.47, 0.19)
    rail(trainMotion(time, sec, f.eta, f.wallTime ?? Date.now()))
    traffic(sceneTime)
    way(f.view, sceneTime, ride)
    for (const lift of car) lift(f.view, sceneTime, ride, sec, f.focus)
    person.p.visible = ride !== null && sec !== null
    if (ride && sec !== null) {
      const pose = sampleRide(ride, sec)
      person.pose(pose)
    }
    for (const id of liftIds) {
      const { floor, x } = positions[id]
      let y = rise * floor + 3.368
      if (f.level === 'street') y = 2 * rise + 1.184
      if (f.level === 'concourse') y = rise + (floor === 0 ? 1.667 : 2.547)
      if (f.level === 'platform') y = 2.391
      vector.set(x, y, 2.24).project(camera)
      const show =
        !(f.follow && f.travel) &&
        !(f.level === 'street' && floor === 0) &&
        !(f.level === 'platform' && floor === 1) &&
        y < cut
      mark(id, (vector.x + 1) * width * 0.5, (1 - vector.y) * height * 0.5, show)
    }
    frontRail.visible = !(f.travel && f.follow)
    kit.write()
    finish.render(scene, camera, rect, wipe?.clip)
    return unsettled
  }
  function draw(f: Frame, time: number, delta: number, instant = false) {
    engine.info.reset()
    canPick = !f.comparison && !(f.travel && f.follow)
    let pending = false
    const full = { left: 0, bottom: 0, w: width, h: height }
    if (f.comparison && f.travel && f.seconds != null) {
      // Reuse one model, one GPU context, and the same postprocessing targets.
      // Both views sample the exact same playhead, even when it is scrubbed.
      const stack = width <= height * 1.13
      const a = { ...full },
        b = { ...full }
      if (stack) {
        a.h = b.h = Math.ceil(height / 2)
        a.bottom = height - a.h
      } else {
        a.w = b.w = Math.ceil(width / 2)
        b.left = width - b.w
      }
      canvas.dataset.split = stack ? 'stack' : 'row'
      // A blocked route stops its rider and follow camera. Both views
      // still share the train departure, pedestrian and lighting clocks.
      const left = { ...f, ...f.comparison }
      const right = f
      if (f.departure != null && !f.reduced) {
        // A continuous handoff. Both passes use one full-size postprocess
        // target while scissoring, so the moving seam never reallocates it.
        frozen ??= { left: { ...alternate }, right: { ...primary } }
        const t = Math.min(1, Math.max(0, (performance.now() - f.departure) / 1040))
        const open = ease(t, 0, 0.57)
        const turn = ease(t, 0.12, 1)
        const part = Math.round((stack ? height : width) * 0.5 * (1 - open))
        if (part > 0) {
          if (stack) {
            a.h = part
            a.bottom = height - part
          } else a.w = part
          pass(left, time, delta, true, full, alternate, {
            pose: { ...frozen.left, span: frozen.left.span * (stack ? 2 : 1) },
            clip: a,
            centerX: stack ? 0.5 : 0.25 - open * 0.31,
            centerY: stack ? 0.75 + open * 0.31 : 0.5,
          })
        }
        if (stack) b.h = height - part
        else {
          b.left = part
          b.w = width - part
        }
        const from = frozen.right
        const to = frameCamera(
          { ...right, travel: null, seconds: null, rotation: 0, tilt: 0, zoom: 1 },
          width / height,
          time
        )
        const pose = { ...to }
        for (const key of Object.keys(to) as (keyof Shot)[]) pose[key] = mix(from[key], to[key], turn)
        pose.span = mix(from.span * (stack ? 2 : 1), to.span, turn)
        pose.yaw += 0.16 * Math.sin(Math.PI * turn)
        pose.pitch += 0.065 * Math.sin(Math.PI * turn)
        pose.cut = mix(from.cut, to.cut, ease(t, 0.31, 0.95))
        pass(right, time, delta, true, full, primary, {
          pose,
          clip: b,
          centerX: stack ? 0.5 : 0.75 - 0.25 * open,
          centerY: stack ? 0.25 + 0.25 * open : 0.5,
        })
        pending = t < 1
      } else {
        frozen = null
        pending = pass(left, time, delta, instant, a, alternate)
        pending = pass(right, time, delta, instant, b, primary) || pending
      }
    } else {
      frozen = null
      if (canvas.dataset.split) delete canvas.dataset.split
      pending = pass(f, time, delta, instant, full, primary)
    }
    first = false
    return pending
  }
  function dispose() {
    trees.dispose()
    finish.dispose()
    kit.dispose()
    scene.clear()
    release(engine)
  }
  return {
    resize,
    hit,
    draw,
    dispose,
    stats: () => ({
      calls: engine.info.render.calls,
      triangles: engine.info.render.triangles,
      geometries: engine.info.memory.geometries,
      materials: engine.info.programs?.length,
      density,
    }),
  }
}
