import * as T from 'three'
import { express } from './express'
import type { TravelFrame } from '../../src/journey'
import { buildCinema } from './cinema'
import { clamp, type View, type extent } from '../../src/corridor'
import type { Atlas } from '../../src/district'

type Frame = ReturnType<typeof extent>
export type StreetEye = { x: number; z: number; yaw: number; pitch: number; height: number }
type Conditions = {
  sun: number
  clock: number
  eye?: StreetEye
  location?: string
  delta?: number
  reduced?: boolean
}
export function buildCity(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  buffer: ArrayBuffer,
  atlas: Atlas
) {
  const world = buildCinema(canvas, gl, buffer, atlas, true)
  const { u: uniforms, renderer, scene, terrain, env, district } = world
  renderer.setClearColor(0x081320, 0)
  const ocean = new T.Mesh(
    new T.PlaneGeometry(162, 162),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
      varying vec2 offset;
      void main(){
        offset=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 offset;
      uniform float sun;
      uniform float clock;
      uniform float street;
      void main(){
        vec2 q=offset+vec2(3.,6.);
        float n=sin(q.y*76.+.6*sin(q.x*15.-clock*.44)+sin(59.*q.y+clock*.81));
        float ripple=pow(abs(n),6.)*smoothstep(.05,1.,sin(12.1*q.x+19.*q.y+clock*.58));
        vec3 sea=mix(vec3(.037,.153,.239),vec3(.21,.526,.663),sun);
        vec3 c=sea+vec3(.105,.163,.164)*ripple*(.44+sun*.3);
        gl_FragColor=vec4(mix(c,mix(vec3(.12,.21,.31),vec3(.7,.8,.85),sun),street*.86),1.);
      }`,
    })
  )
  ocean.rotation.x = -Math.PI / 2
  ocean.position.y = -0.042
  scene.add(ocean)
  const camera = new T.OrthographicCamera(-20, 20, 20, -20, 0.06, 230)
  scene.add(terrain.glow)
  let train: ReturnType<typeof express> | undefined
  function draw(
    width: number,
    height: number,
    frame: Frame,
    view: View,
    film?: TravelFrame,
    conditions: Conditions = { sun: 0, clock: 0 }
  ) {
    const { eye, clock, sun, location = '', delta = 0, reduced = false } = conditions
    if (eye) {
      ocean.visible = false
      const x = eye.x * 500,
        z = eye.z * 500,
        d = 47 * Math.cos(eye.pitch)
      return world.draw(
        width,
        height,
        {
          eye: { x, z, y: eye.height },
          target: {
            x: x + d * Math.cos(eye.yaw),
            y: eye.height + 47 * Math.sin(eye.pitch),
            z: z + d * Math.sin(eye.yaw),
          },
          fov: width > height ? 66 : 76,
        },
        sun >= 0.5 ? 'Daylight' : 'After dark',
        clock,
        delta,
        reduced || uniforms.cinema.value === 0,
        location
      )
    }
    ocean.visible = true
    uniforms.cinema.value = 0
    uniforms.dusk.value = uniforms.wet.value = 0
    uniforms.skyColor.value.set(0.14 + 0.58 * sun, 0.225 + 0.57 * sun, 0.342 + 0.53 * sun)
    uniforms.compass.value.set(-0.711, 0.614, 0.416).normalize()
    env.sky.visible = env.river.visible = false
    const density = Math.min(2, devicePixelRatio, Math.max(1, Math.sqrt(2_100_000 / (width * height))))
    if (canvas.width !== Math.floor(width * density) || canvas.height !== Math.floor(height * density)) {
      renderer.setDrawingBufferSize(width, height, density)
    }
    terrain.bulbs.size = Math.min(3, 0.8 + frame.scale / 89)
    const x = frame.x,
      z = frame.z
    const near =
      clamp((frame.scale - 72) / 104, 0, 1) *
      clamp(124000 / frame.scale + (Math.hypot(width, height) * 331) / frame.scale, 530, 1120)
    uniforms.focus.value.set(x * 500, z * 500)
    uniforms.radius.value = near
    uniforms.street.value = 0
    uniforms.sun.value = sun
    uniforms.clock.value = clock
    uniforms.density.value = frame.scale
    terrain.bulbs.opacity = 0.86 * (1 - sun)
    terrain.glow.visible = sun < 1
    const pending = district?.update(x * 500, z * 500, near) ?? false
    world.animate(x * 500, z * 500, clock, location, frame.scale > 250)
    district.light(renderer, pending, world.structures)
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
    return pending
  }
  function dispose() {
    train?.dispose()
    ocean.geometry.dispose()
    ocean.material.dispose()
    world.dispose()
  }
  return { draw, dispose }
}
