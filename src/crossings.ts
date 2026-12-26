import { bb, mb, wb, qb, spanAngle, spanCenter, point } from './places'
import { along, type ScheduledTrain } from './service'

type Points = typeof bb
export type Crossing = 'williamsburg' | 'north' | 'south'
function span(p: Points, height: number, road: number, width: number, lanes: number[], reach = 0.978) {
  const angle = spanAngle(p)
  const span = Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z)
  return {
    p,
    center: spanCenter(p),
    span,
    width,
    height,
    road,
    lanes,
    angle,
    c: Math.cos(angle),
    s: Math.sin(angle),
    half: span * reach,
  }
}
// Road, structure, rail, train actors and camera share one deck frame.
// Dimensions are an illustration in metres. The offsets keep tower legs,
// lamps, rail vehicles and roadway traffic in distinct corridors.
export const decks = {
  brooklyn: span(bb, 81.06, 42.331, 26.19, [4.656, 8.003]),
  manhattan: span(mb, 98.2, 45.131, 37.864, [1.926, 5.096]),
  williamsburg: span(wb, 97.3, 43.37, 34.48, [6.078, 8.955, 11.871]),
  queensboro: span(qb, 100, 45.457, 25, [2.66, 6.112, 9.417], 0.5),
}
export type Deck = typeof decks.brooklyn
export const railOffset = 1.858
function line(section: Crossing, lateral: number) {
  const center = section === 'williamsburg'
  const deck = center ? decks.williamsburg : decks.manhattan
  const offset = along(section, deck.center)
  return { deck, lateral, offset, factor: center ? -1 : 1, rail: deck.road + 0.273 }
}
export const railwaySpans = {
  williamsburg: line('williamsburg', 0),
  north: line('north', -10.603),
  south: line('south', 10.603),
}
export function bridgePose(key: Crossing, train: Pick<ScheduledTrain, 'sign'>, d: number) {
  const { deck, lateral, offset, factor, rail } = railwaySpans[key]
  const at = (d - offset) * factor,
    sign = train.sign * factor
  const v = lateral + sign * railOffset
  return {
    ...point(deck.center, at, rail, v, deck.angle),
    yaw: -deck.angle + (sign < 0 ? Math.PI : 0),
    roll: 0,
    hidden: Math.abs(at) > deck.half,
  }
}

// Mapped rail features include the horizontal projection of bridge tracks.
// Don't paint those projections on the water under the actual 3D spans.
const crossings = [decks.manhattan, decks.williamsburg]
export function overWater(x: number, z: number, u: number, v: number) {
  const px = (x + u) * 0.5,
    pz = (z + v) * 0.5
  return crossings.some(({ center, c, s, half }) => {
    const dx = px - center.x,
      dz = pz - center.z
    return (
      Math.abs(dx * c + dz * s) < half + 122 &&
      Math.abs(dz * c - dx * s) < 76 &&
      Math.abs((u - x) * c + (v - z) * s) > 0.91 * Math.hypot(u - x, v - z)
    )
  })
}
