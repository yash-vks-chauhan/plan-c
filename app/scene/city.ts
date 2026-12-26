import * as T from 'three'
import { express } from './express'
import type { TravelFrame } from '../../src/journey'
import { cityGeometry } from './terrain'
import { project, type View, type extent } from '../../src/corridor'
import { Model, type Rig } from './model'

type Frame = ReturnType<typeof extent>
// Small, illustrative spans help orient the river crossing. Their anchors
// are independent scenery, not additional stations or subway tracks.
function span(root: Rig, a: ReturnType<typeof project>, b: typeof a) {
  const length = Math.hypot(b.x - a.x, b.z - a.z)
  const g = root.at((a.x + b.x) / 2, 0, (a.z + b.z) / 2, -Math.atan2(b.z - a.z, b.x - a.x))
  g.box(0, 0.128, 0, length, 0.052, 0.061, '#657c92', 'flat')
  for (const s of [-1, 1]) {
    g.box(0.237 * length * s, 0.163, 0, 0.034, 0.386, 0.08, '#8fa6b5', 'flat')
    g.bean(0.237 * length * s, 0.371, 0, 0.042, 0.039, 0.043, '#ff9c68', 'flat')
  }
  for (const [x1, x2, h1, h2] of [
    [-0.5, -0.237, 0.13, 0.34],
    [-0.237, 0.237, 0.34, 0.34],
    [0.237, 0.5, 0.34, 0.13],
  ]) {
    const path = (n: number) => [
      length * (x1 + (x2 - x1) * n),
      h1 + (h2 - h1) * n - 4 * n * (1 - n) * (x1 === -0.237 ? 0.166 : 0.05),
      0,
    ]
    for (let k = 0; k < 10; k++) {
      const at = path(k / 10)
      g.between(at, path((k + 1) / 10), 0.011, '#9daed3', 'flat', 'box')
      if (k % 2) g.between(at, [at[0], 0.133, 0], 0.008, '#adc3db', 'flat', 'box')
    }
  }
}
export function buildCity(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, buffer: ArrayBuffer) {
  const terrain = cityGeometry(buffer)
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.setClearColor(0x081320, 0)
  const scene = new T.Scene()
  const kit = new Model()
  span(kit.root, project(-73.9993, 40.708), project(-73.9891, 40.6994))
  span(kit.root, project(-73.9964, 40.7139), project(-73.98485, 40.7004))
  span(kit.root, project(-73.9856, 40.7181), project(-73.9647, 40.7122))
  span(kit.root, project(-73.9615, 40.759), project(-73.9458, 40.7504))
  kit.mount(scene)
  const camera = new T.OrthographicCamera(-20, 20, 20, -20, 0.06, 230)
  scene.add(terrain.mesh, terrain.glow)
  let train: ReturnType<typeof express> | undefined
  function draw(width: number, height: number, frame: Frame, view: View, film?: TravelFrame) {
    const density = Math.min(2, devicePixelRatio, Math.max(1, Math.sqrt(2_100_000 / (width * height))))
    if (canvas.width !== Math.floor(width * density) || canvas.height !== Math.floor(height * density)) {
      renderer.setDrawingBufferSize(width, height, density)
    }
    terrain.bulbs.size = Math.min(3, 0.8 + frame.scale / 89)
    const x = frame.x,
      z = frame.z
    camera.left = -width / 2 / frame.scale
    camera.top = height / 2 / frame.scale
    camera.right = -camera.left
    camera.bottom = -camera.top
    camera.position.set(
      x + 64 * Math.sin(view.yaw) * Math.cos(view.pitch),
      64 * Math.sin(view.pitch),
      z + 64 * Math.cos(view.yaw) * Math.cos(view.pitch)
    )
    camera.lookAt(x, 0, z)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    if (film) {
      train ??= express()
      train.update(film)
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(train.scene, camera)
      renderer.autoClear = true
    }
  }
  function dispose() {
    train?.dispose()
    kit.dispose()
    scene.clear()
    terrain.dispose()
    renderer.dispose()
    canvas.width = canvas.height = 1
  }
  return { draw, dispose }
}
