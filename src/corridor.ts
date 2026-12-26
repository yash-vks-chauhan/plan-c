import route from '../data/corridor.json'
import type { Vehicle } from './arrivals'

// Metres relative to an origin near the corridor. The model displays one
// world unit per 500m. All station pick targets use the same projection.
export const project = (lon: number, lat: number) => ({
  x: ((lon - route.origin[0]) * route.scale[0]) / 500,
  z: ((lat - route.origin[1]) * route.scale[1]) / 500,
})
export const stops = route.stops.map((s) => ({ ...s, ...project(s.lon, s.lat) }))
export const line = route.line.map(([lon, lat]) => project(lon, lat))
export const stopIndex = (stop: string) => stops.findIndex((s) => s.id === stop.slice(0, 3))
export const direction = (stop: string) => (stop.endsWith('N') ? '8 Av bound' : 'Brooklyn bound')
export const where = (v: Vehicle) => {
  const name = stops[stopIndex(v.stop)]?.name ?? 'Unknown stop'
  return (
    {
      approaching: 'Arriving at ',
      stopped: 'Stopped at ',
      toward: 'Heading to ',
      reported: 'Stop reported · ',
    }[v.status] + name
  )
}
export function byStop(vehicles: Vehicle[]) {
  const groups = stops.map(() => [] as Vehicle[])
  for (const v of vehicles) groups[stopIndex(v.stop)]?.push(v)
  return groups
}
export type View = { yaw: number; pitch: number; zoom: number }
export const initialView: View = { yaw: -0.367, pitch: 0.864, zoom: 1 }
export type Point = { x: number; z: number }
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export type Location = ReturnType<typeof locate>
export function locate(p: Point, view: View) {
  const c = Math.cos(view.yaw),
    s = Math.sin(view.yaw)
  return { u: p.x * c - p.z * s, v: (p.x * s + p.z * c) * Math.sin(view.pitch) }
}
// Orthographic fit derived from the actual GTFS shape. The HTML station
// targets and the map share one transform. Optional tracking is only used
// in labeled prediction playback, never for reported vehicle positions.
export function extent(w: number, h: number, view: View, stop: number, tracking?: Point) {
  const pts = line.map((point) => locate(point, view))
  let lo = Infinity,
    hi = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (const { u, v } of pts) {
    lo = Math.min(lo, u)
    hi = Math.max(hi, u)
    top = Math.min(top, v)
    bottom = Math.max(bottom, v)
  }
  const anchor = locate(tracking ?? stops[stop], view)
  const fill = clamp(1 - 96 / w, 0.722, 0.839)
  const scale = tracking
    ? Math.min(w / 3.15, h / 1.65, 243) * (0.73 + view.zoom * 0.27)
    : Math.min((w * fill) / (hi - lo), (h * 0.685) / (bottom - top)) * view.zoom
  const t = tracking ? 1 : clamp(1.5 * (1 - 1 / view.zoom), 0, 1)
  const u = ((lo + hi) / 2) * (1 - t) + anchor.u * t
  const v = ((top + bottom) / 2) * (1 - t) + anchor.v * t
  const x = u * Math.cos(view.yaw) + (v * Math.sin(view.yaw)) / Math.sin(view.pitch)
  const z = -u * Math.sin(view.yaw) + (v * Math.cos(view.yaw)) / Math.sin(view.pitch)
  return viewport(w, h, view, { x, z, scale })
}

// A shared orthographic inverse keeps pan, cursor zoom, hit testing and
// screen-space station labels locked to the same geographic point.
export function viewport(w: number, h: number, view: View, center: Point & { scale: number }) {
  const { x, z, scale } = center
  const { u, v } = locate(center, view)
  const point = (a: Location) => ({ x: w / 2 + (a.u - u) * scale, y: h / 2 + (a.v - v) * scale })
  return {
    x,
    z,
    scale,
    pixels: line.map((p) => point(locate(p, view))),
    nodes: stops.map((p) => point(locate(p, view))),
    toScreen: (p: Point) => point(locate(p, view)),
    toWorld: (sx: number, sy: number) => {
      const ax = (sx - w * 0.5) / scale,
        az = (sy - h * 0.5) / (scale * Math.sin(view.pitch))
      return {
        x: x + ax * Math.cos(view.yaw) + az * Math.sin(view.yaw),
        z: z - ax * Math.sin(view.yaw) + az * Math.cos(view.yaw),
      }
    },
  }
}
