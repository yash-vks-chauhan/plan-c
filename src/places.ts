import { clamp, project } from './corridor'

export type Location = { x: number; z: number }
export type Position = Location & { y: number }
export const meters = (lon: number, lat: number): Location => {
  const p = project(lon, lat)
  return { x: p.x * 500, z: p.z * 500 }
}
export const grid = 0.505
export function point(at: Location, x: number, y: number, z: number, yaw = 0): Position {
  return {
    x: at.x + x * Math.cos(yaw) - z * Math.sin(yaw),
    y,
    z: at.z + x * Math.sin(yaw) + z * Math.cos(yaw),
  }
}
export const empire = meters(-73.98568, 40.74843)
export const chrysler = meters(-73.97536, 40.75162)
export const vanderbilt = meters(-73.97853, 40.75293)
export const freedom = meters(-74.01336, 40.71294)
export const liberty = meters(-74.04455, 40.68925)
export const flatiron = meters(-73.98966, 40.74112)
export const times = meters(-73.98512, 40.75906)
export const union = { x: -3923, z: -4210 }
// Local street grid around the L at Livonia Avenue.
export const livoniaYaw = 1.37745
export const livonia = meters(-73.900571, 40.664038)
export const queens = meters(-73.945264, 40.747023)
export const gantry = meters(-73.95852, 40.74654)
export const bb = { a: meters(-73.998904, 40.707714), b: meters(-73.994854, 40.704534) }
export const mb = { a: meters(-73.9918, 40.70941), b: meters(-73.98973, 40.705) }
export const wb = { a: meters(-73.974752, 40.714436), b: meters(-73.969292, 40.712746) }
export const qb = { a: meters(-73.96277, 40.75958), b: meters(-73.95065, 40.75357) }
export const spanCenter = (p: typeof bb) => ({ x: (p.a.x + p.b.x) * 0.5, z: (p.a.z + p.b.z) * 0.5 })
export const spanAngle = (p: typeof bb) => Math.atan2(p.b.z - p.a.z, p.b.x - p.a.x)
export function customRoof(x: number, z: number, h: number) {
  const at = (p: Location, r: number) => (x - p.x) ** 2 + (z - p.z) ** 2 < r * r
  return (
    (h > 340 && at(empire, 65)) ||
    (h > 260 && at(chrysler, 39)) ||
    (h > 385 && at(freedom, 64)) ||
    (h > 380 && at(vanderbilt, 53)) ||
    (h >= 78 && at(flatiron, 24)) ||
    (at(liberty, 44) && h >= 22) ||
    (h <= 7 && at(point(times, 7, 0, -12, grid), 19))
  )
}
export const lights = ['Sunset', 'Blue hour', 'After dark', 'Daylight'] as const
export type LightMode = (typeof lights)[number]
export const places = [
  {
    id: 'empire-state',
    name: 'Empire State Building',
    area: 'Midtown',
    borough: 'Manhattan',
    at: empire,
    light: 'Sunset',
    street: 'West 34th Street',
    detail:
      'The tower lights up above the street grid. Follow Sixth Avenue south to the elevator challenge on 14th Street.',
    action: 'Open 6 Av',
    route: 'now/L02',
    source: 'https://www.esbnyc.com/about/architecture-design',
  },
  {
    id: 'times-square',
    name: 'Times Square',
    area: 'Theater District',
    borough: 'Manhattan',
    at: times,
    light: 'After dark',
    street: 'Broadway at West 47th Street',
    detail:
      'Two elevators at Times Sq–42 St pointed to each other as alternatives. Their outage reports overlapped for 85 minutes on October 25.',
    action: 'Replay the outage',
    route: 'replay/times-oct/scene',
    source: 'https://www.timessquarenyc.org/entertainment/tkts-times-square',
  },
  {
    id: 'brooklyn-bridge',
    name: 'Brooklyn Bridge',
    area: 'DUMBO',
    borough: 'Brooklyn',
    at: spanCenter(bb),
    light: 'Sunset',
    street: 'East River',
    detail:
      'The stone towers connect Lower Manhattan and Brooklyn. The L crosses the river farther north, between 1 Av and Bedford Av.',
    action: 'Visit Bedford Av',
    route: 'now/L08',
    source: 'https://s-media.nyc.gov/agencies/lpc/lp/0098.pdf',
  },
  {
    id: 'gantry-plaza',
    name: 'Gantry Plaza',
    area: 'Long Island City',
    borough: 'Queens',
    at: gantry,
    light: 'Blue hour',
    street: 'Queens waterfront',
    detail:
      'Look across the East River from the old freight gantries. The next stop on this tour is the silver crown on the Midtown skyline.',
    action: 'Explore the L',
    route: 'now',
    source: 'https://parks.ny.gov/visit/state-parks/gantry-plaza-state-park',
  },
  {
    id: 'chrysler',
    name: 'Chrysler Building',
    area: 'Midtown East',
    borough: 'Manhattan',
    at: chrysler,
    light: 'Blue hour',
    street: 'Lexington Avenue',
    detail:
      'The steel crown rises above East 42nd Street. Look west for the taller, stepped silhouette of One Vanderbilt by Grand Central.',
    action: 'See Union Square',
    route: 'now/L03',
    source:
      'https://www.nyc.gov/assets/lpc/downloads/pdf/presentation-materials/20200519/405-Lexington-Avenue.pdf',
  },
  {
    id: 'williamsburg',
    name: 'Williamsburg Bridge',
    area: 'Williamsburg',
    borough: 'Brooklyn',
    at: spanCenter(wb),
    light: 'Daylight',
    street: 'Williamsburg waterfront',
    detail:
      'The J, M and Z share the center tracks. The L crosses the East River in a tunnel to the north, stopping at Bedford Av in Brooklyn.',
    action: 'Enter Bedford Av',
    route: 'now/L08/platform',
    source: 'https://www.nyc.gov/html/dot/html/infrastructure/williamsburg-bridge.shtml',
  },
  {
    id: 'one-world',
    name: 'One World Trade Center',
    area: 'Lower Manhattan',
    borough: 'Manhattan',
    at: freedom,
    light: 'Sunset',
    street: 'West Street',
    detail:
      'Watch the glass faces narrow into a second, rotated square. The harbor and Statue of Liberty sit just beyond Lower Manhattan.',
    action: 'See the live line',
    route: 'now',
    source: 'https://wtc.com/work-place/1wtc/',
  },
  {
    id: 'liberty',
    name: 'Statue of Liberty',
    area: 'Liberty Island',
    borough: 'New York Harbor',
    at: liberty,
    light: 'Blue hour',
    street: 'New York Harbor',
    detail:
      'A harbor view back toward the skyline. Return to the L line to follow trains or visit a platform.',
    action: 'Explore the L',
    route: 'now',
    source: 'https://www.nps.gov/stli/learn/statue-of-liberty-facts.htm',
  },
  {
    id: 'flatiron',
    name: 'Flatiron Building',
    area: 'Flatiron District',
    borough: 'Manhattan',
    at: flatiron,
    light: 'Daylight',
    street: 'Fifth Avenue at Broadway',
    detail:
      'Broadway cuts across the Manhattan grid, leaving a narrow triangular block. Continue south to Union Square on 14th Street.',
    action: 'Visit Union Square',
    route: 'now/L03',
    source: 'https://www.nyc.gov/site/lpc/index.page',
  },
  {
    id: 'livonia',
    name: 'Livonia Avenue',
    area: 'Brownsville',
    borough: 'Brooklyn',
    at: livonia,
    light: 'Sunset',
    street: 'Van Sinderen Avenue',
    detail:
      'The 3 crosses above the L near Junius St. The L station has two elevators in the inventory. Check the latest listings before testing the alternatives.',
    action: 'Check Livonia Av',
    route: 'now/L26',
    source: 'https://www.mta.info/maps/subway-line-maps/l-line',
  },
  {
    id: 'queens',
    name: 'Court Square',
    area: 'Long Island City',
    borough: 'Queens',
    at: queens,
    light: 'Blue hour',
    street: 'Jackson Avenue',
    detail:
      'The 7 curves toward Court Square. Follow the G connection to Metropolitan Av and explore the L at Lorimer St.',
    action: 'Visit Lorimer St',
    route: 'now/L10',
    source: 'https://www.mta.info/maps/subway-line-maps/7-line',
  },
  {
    id: 'union-square',
    name: 'Union Square',
    area: '14th Street',
    borough: 'Manhattan',
    at: union,
    light: 'Daylight',
    street: 'Union Square Park',
    detail:
      'The park sits above a major transfer. Find the L entrances and three listed elevators before you select a platform.',
    action: 'Find the entrances',
    route: 'now/L03',
    source: 'https://www.mta.info/maps/subway-line-maps/l-line',
  },
] as const
export type Place = (typeof places)[number]
export type Landmark = Place['id']
export function placeIndex(hash: string) {
  const id = hash.split('/')[1]
  return Math.max(
    0,
    places.findIndex((p) => p.id === id)
  )
}
export type Viewpoint = {
  eye: Position
  target: Position
  fov: number
  aboard?: import('./window').Aboard
}
export const angles = ['Signature', 'Aerial', 'Up close'] as const
export type Angle = (typeof angles)[number]
const rad = (n: number) => (n * Math.PI) / 180
export function compose(origin: Position, target: Position, fov: number): Viewpoint {
  return { eye: origin, target, fov }
}
export function orbit(
  at: Location,
  bearing: number,
  distance: number,
  height: number,
  focus: number,
  fov: number
) {
  return compose(
    point(at, distance * Math.sin(rad(bearing)), height, distance * Math.cos(rad(bearing))),
    point(at, 0, focus, 0),
    fov
  )
}
export function adaptShot(shot: Viewpoint, aspect: number): Viewpoint {
  const { eye, target, fov } = shot
  const vertical =
    (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * clamp(Math.sqrt(1.25 / aspect), 1, 1.47)) * 180) /
    Math.PI
  const width = clamp(1 - aspect / 0.94, 0, 1)
  return {
    eye: {
      x: eye.x + (eye.x - target.x) * width * 0.175,
      y: eye.y,
      z: eye.z + (eye.z - target.z) * width * 0.175,
    },
    target,
    fov: Math.min(85, vertical),
  }
}
// Time is a real-valued path parameter. Every shot is a camera in the
// same city. Orbit paths use spherical coordinates to hold the skyline.
export function shoot(place: Place, angle: Angle, s: number): Viewpoint {
  const t = clamp(s, 0, 1),
    k = t * 2 - 1
  const aerial = angle === 'Aerial',
    close = angle === 'Up close'
  switch (place.id) {
    case 'union-square': {
      const p = (x: number, y: number, z: number) => point(union, x, y, z, grid)
      if (aerial) return compose(p(-109 + 109 * t, 136 - 22 * t, 129), p(0, 8, -17), 55)
      if (close)
        return compose(
          p(1.491 + 0.46 * t, 1.743 + 2.638 * t, 47.94 - 3 * t),
          p(6.431, 5.292, 38.131),
          67
        )
      return compose(p(-1.244 + 2.281 * t, 2.017 + 0.413 * t, 79 - 32 * t), p(-0.82, 4.097, -18), 63)
    }
    case 'livonia':
    case 'queens': {
      const l = place.id === 'livonia',
        center = l ? livonia : queens
      const p = (x: number, y: number, z: number) => point(center, x, y, z, l ? livoniaYaw : 1.817)
      if (aerial) return compose(p(129 - 89 * t, 108 - 13 * t, 84 + 58 * t), p(1, 8, 0), 56)
      if (close)
        return l
          ? compose(p(-123 + 16 * t, 13.142 + 1.83 * t, 0.64 + 1.84 * t), p(-38, 12.47, -2.14), 49)
          : compose(p(-71 + 15 * t, 15.461 + 1.47 * t, 1.08), p(18, 13.355, 2.03), 51)
      if (l) return compose(p(-113 + 21 * t, 22.14 - 4 * t, 22 - 10 * t), p(-32 - 16 * t, 12.771, 0), 44)
      return compose(p(97 - 37 * t, 35 - 11 * t, 31 - 10 * t), p(-15, 16, 0), 54)
    }
    case 'empire-state':
      if (aerial) return orbit(empire, 165 + 91 * t, 702, 687 - 132 * t, 164, 41)
      if (close) return orbit(empire, 265 + 66 * t, 168, 357 - 80 * t, 345, 47)
      return orbit(empire, 259 + 45 * t, 587 - 42 * t, 288 + 74 * t, 277, 47)
    case 'chrysler':
      if (aerial) return orbit(chrysler, 4 + 102 * t, 556, 535, 189, 44)
      if (close) return orbit(chrysler, 148 - 50 * t, 109, 272 + 38 * t, 260, 52)
      return orbit(chrysler, 102 + 37 * t, 396 + 11 * t, 254 - 34 * t, 212, 47)
    case 'one-world':
      if (aerial) return orbit(freedom, 175 + 53 * t, 817, 607 + 85 * t, 215, 46)
      if (close) return orbit(freedom, -136 + 63 * t, 279, 342 + 99 * t, 365, 49)
      return orbit(freedom, -114 + 54 * t, 776, 268 + 78 * t, 314, 51)
    case 'flatiron':
      if (aerial) return orbit(flatiron, 134 + 79 * t, 243, 291 - 52 * t, 49, 47)
      if (close) return orbit(flatiron, 156 + 19 * t, 73, 46 + 13 * t, 63, 58)
      return orbit(flatiron, 167 - 27 * t, 132 + 21 * t, 68 + 46 * t, 43, 53)
    case 'times-square': {
      const p = (x: number, y: number, z: number) => point(times, x, y, z, grid)
      if (aerial) return compose(p(16 + 5 * t, 136 - 62 * t, 24 - 72 * t), p(19, 14, 99), 68)
      if (close) return compose(p(15 + 5 * t, 2.33 + 1.47 * t, 38 + 17 * t), p(6, 13, -19), 66)
      return compose(
        p(9 + 6 * t, 7.93 - 4.773 * t, -13.46 + 38 * t),
        p(17 + 6 * t, 25.4 - 6 * t, 72 + 18 * t),
        71
      )
    }
    case 'gantry-plaza': {
      if (aerial) return orbit(gantry, 52 + 58 * t, 476, 231 - 57 * t, 66, 56)
      if (close)
        return compose(point(gantry, -138, 8 + 12 * t, 81 - 118 * t), point(gantry, 2, 14, 2), 47)
      return compose(
        point(gantry, 36 - 17 * t, 29 + 8 * t, 55 - 62 * t),
        point(gantry, -84, 23, 14 * k),
        64
      )
    }
    case 'brooklyn-bridge':
    case 'williamsburg': {
      const brooklyn = place.id === 'brooklyn-bridge'
      const span = brooklyn ? bb : wb,
        c = spanCenter(span),
        a = spanAngle(span)
      const p = (x: number, y: number, z: number) => point(c, x, y, z, a)
      if (aerial) return compose(p(388 - 334 * t, 334 - 115 * t, 554), p(-54, 33, -9), 54)
      if (close && !brooklyn)
        return compose(p(116 - 48 * t, 51.79 + 4 * t, 13.39 + 2 * t), p(-71, 45.5, 1), 54)
      if (close) return compose(p(158 - 244 * t, 54 + 9 * t, 9.4 - 8 * t), p(-218, 56, 0), 62)
      return compose(
        p(169 - 174 * t, 16 + 75 * t, brooklyn ? 322 + 74 * t : 308 + 93 * t),
        p(103 - 137 * t, 51, 0),
        61
      )
    }
    case 'liberty':
      if (aerial) return orbit(liberty, -55 + 39 * t, 282 - 51 * t, 136 - 57 * t, 35 + 4 * t, 37)
      if (close) return orbit(liberty, 13 + 52 * t, 89 - 24 * t, 51 + 35 * t, 71 + 5 * t, 43)
      return orbit(liberty, -37 + 27 * t, 157 - 12 * t, 34 + 24 * t, 52, 43)
  }
}
