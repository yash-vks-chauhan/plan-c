import * as T from 'three'
import { Architecture } from './architecture'
import type { CityUniforms } from './blocks'
import { bridges, waterfront } from './bridges'
import { skyline } from './skyline'
import { railway } from './railway'
import { broadway } from './broadway'
import { statue } from './liberty'
import { Model, iron, light, rail, brass, type Rig } from './model'
import { unionSquare } from './square'
import { times, union, livonia, meters, type Location } from '../../src/places'
import { livoniaAccess } from './livonia'
import type { Aboard } from '../../src/window'
import { junction } from './junction'
import type { Atlas } from '../../src/district'
import type { Trial } from '../../src/livonia'

function boat(root: Rig, n: number) {
  const ferry = root.at(0, 0, 0, 0, true)
  ferry.box(0, 0.492, 0, 28.09, 1.8, 8.3, iron)
  ferry.box(0, 1.76, 0, 26.44, 1.41, 8.111, rail)
  ferry.box(-0.98, 3.51, 0, 22.315, 2.65, 7.66, '#f4ebd8')
  ferry.box(-0.712, 4.19, 0, 21.892, 1.113, 7.771, '#315579')
  ferry.box(-0.312, 4.915, 0, 22.9, 0.47, 8.19, '#d6e0e3')
  ferry.box(6.066, 5.891, 0, 6.715, 1.578, 6.726, '#435266')
  ferry.box(6.292, 6.816, 0, 7.563, 0.354, 7.666, rail)
  ferry.pole(6.682, 8.136, 0, 0.277, 3.11, steelColor)
  ferry.bean(6.681, 9.81, 0, 0.481, 0.48, 0.481, '#ff7555', 'flat')
  for (const s of [-1, 1]) {
    ferry.box(0, 1.758, s * 4.172, 27.22, 0.621, 0.193, brass)
    for (let i = -5; i <= 4; i++)
      ferry.box(i * 1.96, 4.124, s * 3.937, 1.549, 0.726, 0.128, light, 'flat')
    ferry.box(9.524, 6.041, 1.08 * s, 0.25, 0.716, 1.994, coolLight, 'flat')
    ferry.piece('quad', -31, -0.218, s * 7.98, 56, 5, 1, '#c0f1ff', 'mist', -Math.PI / 2, 0, s * 0.204)
    ferry.piece('quad', -37, -0.21, s * 4.41, 71, 4, 1, '#93c6cc', 'mist', -Math.PI / 2, 0, s * 0.141)
  }
  const segments = [
    [
      [-74.0196, 40.6947],
      [-73.991, 40.70612],
    ],
    [
      [-73.9892, 40.707],
      [-73.9743, 40.7156],
    ],
    [
      [-73.9692, 40.7194],
      [-73.9682, 40.7466],
    ],
    [
      [-73.9627, 40.75],
      [-73.9716, 40.7292],
    ],
    [
      [-74.0285, 40.6912],
      [-74.0446, 40.6858],
    ],
    [
      [-74.0274, 40.7088],
      [-74.0249, 40.7324],
    ],
  ]
  const [[lon, lat], [lon2, lat2]] = segments[n]
  const a = meters(lon, lat),
    b = meters(lon2, lat2)
  const length = Math.hypot(b.x - a.x, b.z - a.z)
  ferry.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
  return (t: number) => {
    const u = ((t * (7.52 + n * 0.35)) / length + [0.766, 0.31, 0.883, 0.205, 0.545, 0.344][n]) % 1
    ferry.position.set(
      a.x + (b.x - a.x) * u,
      -0.511 + Math.sin(t * 1.66 + n) * 0.096,
      a.z + (b.z - a.z) * u
    )
    ferry.rotation.z = Math.sin(t * 1.53 + 6 * n) * 0.012
  }
}
const steelColor = '#6d8599',
  coolLight = '#b2e4fc'
export function metropolis(uniforms: CityUniforms, atlas: Atlas, shore: Location[]) {
  const group = new T.Group()
  group.scale.setScalar(0.002)
  const model = new Model(),
    kit = new Architecture()
  skyline(model.root, kit)
  bridges(model.root)
  const lady = statue(model.root, kit, atlas, shore)
  waterfront(model.root)
  const towers = kit.build(uniforms)
  let square: ReturnType<typeof broadway> | undefined
  let park: ReturnType<typeof unionSquare> | undefined
  let access: ReturnType<typeof livoniaAccess> | undefined
  let yard: ReturnType<typeof junction> | undefined
  const trains = railway(uniforms)
  const boats = Array.from({ length: 6 }, (_, i) => boat(model.root, i))
  group.add(towers.mesh, lady.mesh, trains.group)
  model.mount(group)
  const sun = new T.DirectionalLight('#ffe6bd', 1.83)
  const sky = new T.HemisphereLight('#c2daff', '#8a7d94', 1.51)
  function update(t: number, ambientLights = true, place = '', test?: Trial, aboard?: Aboard) {
    const {
      sun: { value: day },
      dusk: { value: dusk },
      compass,
    } = uniforms
    model.materials.glow.opacity = 0.55 - day * 0.401
    if (ambientLights) {
      sun.position.copy(compass.value).multiplyScalar(17)
      sun.color.setRGB(1, 0.88 - 0.36 * dusk, 0.75 - 0.46 * dusk)
      sun.intensity = 0.871 + day * 1.38 + dusk * 1.117
      sky.intensity = 1.21 + 0.87 * day
    }
    trains.update(t, place, aboard)
    const { x, y: z } = uniforms.focus.value
    const inView = Math.hypot(x - livonia.x, z - livonia.z) < 1328
    if (inView && !access) {
      access = livoniaAccess()
      group.add(access.group)
    }
    if (inView && !yard) {
      yard = junction(atlas)
      group.add(yard.group)
    }
    if (yard) {
      yard.group.visible = inView
      if (inView) yard.update(day)
    }
    if (access) {
      access.group.visible = inView
      if (inView) access.update(t, test)
    }
    if (!square && Math.hypot(x - times.x, z - times.z) < 1250) {
      square = broadway(uniforms)
      group.add(square.group)
    }
    if (!park && Math.hypot(x - union.x, z - union.z) < 540) {
      park = unionSquare(uniforms)
      group.add(park.group)
    }
    square?.update(t)
    park?.update(t)
    for (const sail of boats) sail(t)
    model.write()
  }
  return {
    group,
    sun,
    sky,
    update,
    sources: trains.sources,
    dispose() {
      model.dispose()
      towers.dispose()
      lady.dispose()
      square?.dispose()
      park?.dispose()
      trains.dispose()
      access?.dispose()
      yard?.dispose()
      group.clear()
    },
  }
}
