import { release } from './release'
import * as T from 'three'
import { clamp } from '../../src/corridor'
import type { Atlas } from '../../src/district'
import { liberty, type LightMode, type Viewpoint } from '../../src/places'
import { cityUniforms, neighborhood } from './blocks'
import { cityGeometry } from './terrain'
import { metropolis } from './metropolis'
import { environment, presets } from './atmosphere'
import { filmPrint } from './grade'
import { avenues } from './avenues'
import { vehicles } from './traffic'
import type { Trial } from '../../src/livonia'

export function buildCinema(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  bytes: ArrayBuffer,
  atlas: Atlas,
  cartography = false
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: cartography,
    antialias: cartography,
  })
  const u = cityUniforms()
  u.cinema.value = 1
  const scene = new T.Scene()
  const view = new T.PerspectiveCamera(55, 1, 0.001, 99)
  const reflection = new T.PerspectiveCamera()
  const env = environment(u)
  const district = neighborhood(atlas, u, true)
  const traffic = vehicles(atlas, u)
  const terrain = cityGeometry(bytes, u)
  const model = metropolis(u, atlas, terrain.shore)
  const grade = filmPrint(renderer, u)
  const mirror = new T.WebGLRenderTarget(1, 1, { minFilter: T.LinearFilter, magFilter: T.LinearFilter })
  let streets: ReturnType<typeof avenues> | undefined
  const structures = new T.Scene()
  structures.add(model.group)
  scene.add(
    terrain.mesh,
    env.sky,
    env.river,
    district.group,
    traffic.group,
    structures,
    model.sun,
    model.sky
  )
  let first = true
  let lastPlace = ''
  const target = new T.Vector3(),
    compass = new T.Vector3(),
    sky = new T.Vector3()
  function animate(
    x: number,
    z: number,
    clock: number,
    place: string,
    includeStreets: boolean,
    test?: Trial,
    camera?: T.PerspectiveCamera,
    aboard?: Viewpoint['aboard']
  ) {
    traffic.move(x, z, clock, camera)
    if (includeStreets) {
      if (!streets) {
        streets = avenues(atlas, u.spill.value, u.openings.value)
        structures.add(streets.group)
      }
      streets.group.visible = true
      streets.move(x, z, clock, u.sun.value)
      for (const node of streets.group.children) if (node instanceof T.Light) node.intensity = 0
    } else if (streets) streets.group.visible = false
    model.update(clock, true, place, test, aboard)
  }
  function draw(
    width: number,
    height: number,
    shot: Viewpoint,
    light: LightMode,
    clock: number,
    delta: number,
    fast: boolean,
    place: string,
    quality = 1,
    test?: Trial
  ) {
    const { eye } = shot
    u.cinema.value = 1
    env.sky.visible = env.river.visible = true
    terrain.glow.visible = false
    const density = clamp(
      Math.min(devicePixelRatio, Math.sqrt(2040000 / (width * height))) * quality,
      0.64,
      1.83
    )
    const w = Math.floor(width * density),
      h = Math.floor(height * density)
    if (canvas.width !== w || canvas.height !== h) renderer.setDrawingBufferSize(w, h, 1)
    view.near = shot.aboard ? 0.00019 : clamp(eye.y * 0.000064, 0.00069, 0.125)
    view.aspect = w / h
    view.fov = shot.fov
    view.position.set(eye.x * 0.002, eye.y * 0.002, eye.z * 0.002)
    target.set(shot.target.x * 0.002, shot.target.y * 0.002, shot.target.z * 0.002)
    view.lookAt(target)
    view.updateProjectionMatrix()
    view.updateMatrixWorld()
    const close = eye.y < 52
    const anchor = close ? 0 : clamp((eye.y - 52) / 152, 0, 0.47)
    const x = eye.x * (1 - anchor) + shot.target.x * anchor
    const z = eye.z * (1 - anchor) + shot.target.z * anchor
    const harbor = Math.hypot(x - liberty.x, z - liberty.z) < 420
    // Retain the opposite island in the harbor, where the sparse water
    // tiles make the longer view inexpensive.
    const radius = harbor
      ? 1950
      : Math.round((close ? 545 : clamp(610 + eye.y * 1.131, 638, 1038)) / 65) * 65
    u.focus.value.set(x, z)
    u.radius.value = radius
    u.street.value = close ? 1 : 0
    u.density.value = close ? 1231 : eye.y < 212 ? 192 : 124
    u.clock.value = clock
    const preset = presets[light]
    const t = first || fast ? 1 : 1 - Math.exp(-delta * 4.12)
    u.sun.value += (preset.day - u.sun.value) * t
    u.dusk.value += (preset.gold - u.dusk.value) * t
    u.wet.value += (preset.wet - u.wet.value) * t
    // The art direction is independent from live weather and time.
    const azimuth =
      place === 'livonia'
        ? 0.171
        : place === 'empire-state'
          ? 1.953
          : place === 'brooklyn-bridge'
            ? -1.442
            : place === 'one-world'
              ? 1.004
              : place === 'liberty'
                ? -0.832
                : -1.411
    compass.set(Math.sin(azimuth), preset.bearing, Math.cos(azimuth)).normalize()
    u.compass.value.lerp(compass, t).normalize()
    u.skyColor.value.lerp(sky.set(...(preset.sky as [number, number, number])), t)
    u.visibility.value =
      clamp(1134 + eye.y * 8.61, 1185, 3984) +
      (place === 'gantry-plaza' || place === 'liberty' ? 1257 : 0)
    let pending = district.update(x, z, radius)
    if (first || lastPlace !== place) {
      for (let j = 0; j < 3 && pending; j++) pending = district.update(x, z, radius)
      lastPlace = place
    }
    animate(x, z, clock, place, eye.y < 73, test, view, shot.aboard)
    if (eye.y < 212) district.light(renderer, pending, structures)
    // Mirror the camera across the water plane. Draw a reduced reflection
    // before the visible city and omit road surfaces in that pass.
    const reflectionScale = width > 700 ? 0.432 : 0.515
    mirror.setSize(
      Math.max(1, Math.floor(w * reflectionScale)),
      Math.max(1, Math.floor(h * reflectionScale))
    )
    reflection.copy(view)
    reflection.position.y = -view.position.y - 0.004
    reflection.lookAt(target.x, -target.y - 0.004, target.z)
    reflection.updateMatrixWorld()
    u.mirror.value = 1
    u.reflection.value = null
    traffic.pool.visible = false
    env.river.visible = false
    district.grounds.visible = false
    env.sky.position.copy(reflection.position)
    renderer.setRenderTarget(mirror)
    renderer.render(scene, reflection)
    renderer.setRenderTarget(null)
    u.reflection.value = mirror.texture
    u.mirror.value = 0
    district.grounds.visible = true
    traffic.pool.visible = traffic.pool.count > 0
    env.river.visible = true
    env.sky.position.copy(view.position)
    grade.draw(scene, view, w, h)
    first = false
    return (
      pending ||
      Math.abs(u.sun.value - preset.day) > 0.002 ||
      Math.abs(u.dusk.value - preset.gold) > 0.002
    )
  }
  function dispose() {
    scene.clear()
    env.dispose()
    terrain.dispose()
    district.dispose()
    streets?.dispose()
    traffic.dispose()
    model.dispose()
    grade.dispose()
    mirror.dispose()
    release(renderer)
  }
  return {
    draw,
    dispose,
    renderer,
    scene,
    u,
    terrain,
    district,
    env,
    animate,
    structures,
    sources: model.sources,
  }
}
