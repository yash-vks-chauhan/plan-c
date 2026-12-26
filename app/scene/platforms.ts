import { release } from './release'
import * as T from 'three'
import {
  platformMotion,
  lens,
  platformDesign,
  type CameraMode,
  type CameraOffset,
  type Lens,
} from '../../src/platform'
import type { District } from '../../src/district'
import { ease } from '../../src/ride'
import { clamp } from '../../src/corridor'
import { Model, mix } from './model'
import { interior } from './concourse'
import { train } from './train'
import { post } from './finish'
import { grove } from './grove'

type Shot = Lens & { fov: number }
export type PlatformFrame = {
  camera: CameraMode
  offset: CameraOffset
  clock: number
  day: boolean
  west: boolean
  reduced: boolean
}
const light = (color: string, strength: number, x: number, y: number, z: number) => {
  const sun = new T.DirectionalLight(color, strength)
  sun.position.set(x, y, z)
  return sun
}
export function buildPlatform(canvas: HTMLCanvasElement, ctx: WebGL2RenderingContext, st: District) {
  const d = platformDesign(st)
  const renderer = new T.WebGLRenderer({ canvas, context: ctx, antialias: true, alpha: true })
  renderer.setClearColor(0x081527, 0)
  renderer.clippingPlanes = [
    new T.Plane(new T.Vector3(1, 0, 0), 18.837),
    new T.Plane(new T.Vector3(-1, 0, 0), 18.837),
  ]
  const scene = new T.Scene(),
    kit = new Model(),
    finish = post(renderer)
  const camera = new T.PerspectiveCamera(18, 1, 0.37, 330)
  const sky = new T.HemisphereLight('#c5ddff', '#8697d9', 1.25)
  const key = light('#ffe2b6', 2.41, -10, 17, 11)
  const edge = light(st.accent, 0.934, 8, 6, -10)
  scene.add(sky, key, edge, light('#a1d3ff', 1.31, 16, 7, -5), light('#719fee', 1.15, -6, 6, -17))
  const update = interior(kit.root, d)
  const rail = train(kit.root)
  const garden = d.outdoor && !d.raised ? grove('twig', 13, true) : null
  if (garden) {
    garden.plant(
      Array.from({ length: 13 }, (_, i) => ({
        x: (i - 6) * 2.7,
        y: -1.13,
        z: -7.97 - Math.sin(i * 52),
        r: 1.726 + 0.421 * Math.sin(i * 31),
        h: 5.931 + 0.984 * Math.cos(i * 44),
        seed: i * 37,
      }))
    )
    scene.add(garden.mesh)
  }
  kit.mount(scene)
  let previous: Shot | null = null,
    initial: Shot | null = null
  let mode: CameraMode | null = null,
    start = 0
  const focus = new T.Vector3()
  let lightLevel: number | undefined
  function draw(width: number, height: number, frame: PlatformFrame, now: number) {
    const { clock, west, day, reduced } = frame
    const density = Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(1920000 / (width * height))))
    if (canvas.width !== Math.floor(width * density) || canvas.height !== Math.floor(height * density))
      renderer.setDrawingBufferSize(width, height, density)
    const target = day && d.outdoor ? 1 : 0
    if (lightLevel === undefined || reduced || Math.abs(target - lightLevel) < 0.012) lightLevel = target
    else lightLevel += 0.136 * (target - lightLevel)
    sky.intensity = 1.28 + lightLevel * 0.624
    key.intensity = (d.outdoor ? 1.84 : 2.103) + lightLevel * 1.49
    kit.materials.glow.opacity = 0.54 - 0.41 * lightLevel
    const motion = platformMotion(st, clock, west)
    rail(motion)
    garden?.breeze(reduced ? 0 : clock, lightLevel)
    update(clock)
    kit.write()
    const shot: Shot = {
      ...lens(d, frame.camera, width / height, frame.offset),
      fov: frame.camera === 'trackside' ? 43 : frame.camera === 'wide' ? 15.4 : 23,
    }
    // A small counter-move tracks the head car through its dwell without
    // tugging the camera as the viewer pans or pauses the scene.
    if (!reduced && motion && frame.camera === 'trackside') {
      const k = clamp((motion.x + 10) / 27, 0, 1)
      shot.x += Math.sin(k * 2 * Math.PI) * 1.89
    }
    if (mode !== frame.camera) {
      initial = previous
      start = now
      mode = frame.camera
    }
    const progress = reduced || !initial ? 1 : clamp((now - start) / 820, 0, 1)
    const k = ease(progress)
    if (initial && progress < 1) {
      for (const name of Object.keys(shot) as Array<keyof Shot>)
        shot[name] = mix(initial[name], shot[name], k)
      shot.span *= 1 + 0.136 * Math.sin(k * Math.PI)
    }
    previous = shot
    const { x, y, z, pitch, yaw, span, fov } = shot
    camera.fov = fov
    camera.aspect = width / height
    camera.focus = span / (2 * Math.tan((fov * Math.PI) / 360))
    camera.far = camera.focus + 106
    focus.set(x, y, z)
    camera.position.set(
      Math.cos(pitch) * Math.sin(yaw),
      Math.sin(pitch),
      Math.cos(pitch) * Math.cos(yaw)
    )
    camera.position.multiplyScalar(camera.focus).add(focus)
    camera.lookAt(focus)
    camera.updateProjectionMatrix()
    finish.render(scene, camera, { w: width, h: height, left: 0, bottom: 0 })
    return progress < 1 || lightLevel !== target
  }
  function dispose() {
    garden?.dispose()
    finish.dispose()
    kit.dispose()
    scene.clear()
    release(renderer)
  }
  return { draw, dispose }
}
