import { buildCinema } from '../app/scene/cinema'
import { decodeDistricts } from '../src/district'
import { chapters, direct, framePath, angleCount, windowShot } from '../src/director'
import { trialOptions, type Trial } from '../src/livonia'
type Shot = { id: string; index: number; angle: number; path: string; test?: Trial; aboard?: boolean }
declare global {
  interface Window {
    initialize: () => Promise<Shot[]>
    capture: (shot: Shot) => Promise<string>
    teardown: () => void
  }
}
const canvas = document.querySelector('canvas')!
let world: ReturnType<typeof buildCinema>
window.initialize = async () => {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true })
  if (!gl) throw Error('WebGL 2 is required to build the gallery')
  const [city, streets] = await Promise.all(
    ['/city-v1.bin', '/districts-v3.bin'].map((url) => fetch(url).then((r) => r.arrayBuffer()))
  )
  world = buildCinema(canvas, gl, city, decodeDistricts(streets))
  return chapters.flatMap((p, index) =>
    Array.from({ length: angleCount(p) }, (_, angle) => {
      const tests = angle === 4 && p.id === 'livonia' ? trialOptions : [undefined]
      const frames: Shot[] = tests.map((test) => ({
        id: p.id,
        index,
        angle,
        path: framePath(p, angle, test),
        test,
      }))
      if (angle === 3)
        frames.push({ id: p.id, index, angle, aboard: true, path: framePath(p, angle, undefined, true) })
      return frames
    }).flat()
  )
}
window.capture = async ({ index, angle, test, aboard }) => {
  const place = chapters[index]
  const street = place.id === 'queens' && angle === 4
  const clock = street
    ? 3.972
    : aboard
      ? place.id === 'livonia'
        ? 9.946
        : place.id === 'queens'
          ? 26.572
          : place.id === 'williamsburg'
            ? 14.99
            : 8.26
      : place.id === 'union-square'
        ? 3.42
        : place.id === 'times-square'
          ? 4.72
          : 5.728
  const shot = aboard
    ? windowShot(place, clock, innerWidth / innerHeight)
    : direct(place, angle, 0, clock, innerWidth / innerHeight, true)
  if (!shot) throw Error('Missing train at ' + place.id + ' ' + clock)
  let pending = true
  for (let i = 0; pending && i < 60; i++) {
    await new Promise(requestAnimationFrame)
    pending = world.draw(
      innerWidth,
      innerHeight,
      shot,
      street ? 'Sunset' : place.light,
      clock,
      0.016,
      true,
      place.id,
      1,
      test
    )
  }
  if (pending) throw Error('Scene did not settle: ' + place.id)
  return canvas.toDataURL('image/webp', angle === 0 ? 0.865 : 0.787)
}
window.teardown = () => world.dispose()
